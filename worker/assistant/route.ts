/**
 * /api/v1/assistant/route — Clef decision router
 *
 * POST { message: string, context?: Record<string, unknown> }
 * -> { route, confidence, scores, needsAuth, raw }
 *
 * Uses @cf/cloudflare/clef-flash as a decision model: it returns
 * probabilities for each routing path. Your app then dispatches to
 * the FAQ answerer, a tool/agent, or a human escalation queue.
 *
 * This is a ROUTER only — it never generates free-form text and never
 * calls tools itself. Final answers/actions happen downstream, behind
 * your existing approval + payment gates.
 */

export interface RouteRequest {
  message: string;
  context?: Record<string, unknown>;
}

export interface RouteDecision {
  route: "faq" | "tool" | "escalate";
  confidence: number;
  scores: Record<"faq" | "tool" | "escalate", number>;
  needsAuth: boolean;
  raw: Record<string, unknown>;
}

const ROUTES = ["faq", "tool", "escalate"] as const;
type RouteName = (typeof ROUTES)[number];

const CRITERIA: Record<RouteName, string> = {
  faq:
    "Answer directly from product docs, onboarding, pricing, or mission content. No workspace state needed.",
  tool:
    "Perform an action in the studio: run/inspect a funnel, dispatch a task to an agent or MCP tool, summarize room state.",
  escalate:
    "Requires a human — billing dispute, sales/lead, security concern, or anything the model is not confident about.",
};

/** Minimum confidence to accept the top route; below this we escalate. */
const CONFIDENCE_FLOOR = 0.5;

export async function handleAssistantRoute(
  request: Request,
  env: { AI: Ai },
): Promise<Response> {
  let body: RouteRequest;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { message, context } = body;
  if (!message || typeof message !== "string") {
    return json({ error: "Missing 'message' field" }, 400);
  }

  // Build the decision state Clef reasons over. Keep it compact —
  // decision models want signal, not essays.
  const state = context
    ? `${message}\n\n[workspace context] ${JSON.stringify(context)}`
    : message;

  let result: Record<string, unknown>;
  try {
    result = (await env.AI.run("@cf/cloudflare/clef-flash", {
      model: "clef-flash",
      state,
      questions: {
        route: {
          type: "choice",
          instructions:
            "Which assistant path should handle this user message?",
          criteria: CRITERIA,
        },
        needs_auth: {
          type: "noul",
          instructions:
            "Does answering or acting on this require the user to be signed in?",
        },
      },
    })) as Record<string, unknown>;
  } catch (err) {
    return json(
      { error: "Clef inference failed", detail: String(err) },
      502,
    );
  }

  // Clef returns: answers.route.choice + answers.route.criteria_scores,
  // answers.needs_auth.noul (0..1). Shape is stable per the System One API.
  const answers = (result.answers ?? {}) as Record<string, any>;
  const routeAnswer = answers.route ?? {};
  const scores = (routeAnswer.criteria_scores ?? {}) as Record<RouteName, number>;

  // Normalize scores into a clean map.
  const normScores = ROUTES.reduce(
    (acc, r) => {
      acc[r] = Number(scores[r] ?? 0);
      return acc;
    },
    {} as Record<RouteName, number>,
  );

  // Top route by score, with a confidence floor.
  let topRoute: RouteName = "faq";
  let topScore = -1;
  for (const r of ROUTES) {
    if (normScores[r] > topScore) {
      topScore = normScores[r];
      topRoute = r;
    }
  }

  const confidence = Number(routeAnswer.confidence ?? topScore);
  const needsAuth = Number(answers.needs_auth?.noul ?? 0) > 0.5;

  // If the model isn't confident enough, don't guess — escalate.
  if (confidence < CONFIDENCE_FLOOR) {
    topRoute = "escalate";
  }

  const decision: RouteDecision = {
    route: topRoute,
    confidence,
    scores: normScores,
    needsAuth,
    raw: result,
  };

  return json(decision);
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
