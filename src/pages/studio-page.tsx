import * as React from "react";
import { StudioShell } from "@/components/studio/studio-shell";
import { OperationsPage } from "@/pages/studio/operations-page";
import { CapabilitiesPage } from "@/pages/studio/capabilities-page";
import { ActivityPage } from "@/pages/studio/activity-page";
import { ToolsBoard } from "@/pages/studio/tools-board";
import { MarketplacePage } from "@/pages/studio/marketplace-page";
import { SkillsPage } from "@/pages/studio/skills-page";
import { VaultPage } from "@/pages/studio/vault-page";

type Section = "operations" | "board" | "capabilities" | "activity" | "marketplace" | "skills" | "vault";

const NAV: Array<{ path: Section; label: string; icon: string; badge?: string }> = [
  { path: "operations", label: "Operations", icon: "◈", badge: "HITL" },
  { path: "board", label: "Tools Board", icon: "▦", badge: "NEW" },
  { path: "capabilities", label: "Capabilities", icon: "⚒" },
  { path: "activity", label: "Activity", icon: "⇄" },
  { path: "marketplace", label: "Marketplace", icon: "◇", badge: "BETA" },
  { path: "skills", label: "Skills", icon: "⁂" },
  { path: "vault", label: "API Vault", icon: "🔑" },
];

const REAL_PATH: Record<Section, string> = {
  operations: "/studio",
  board: "/studio/board",
  capabilities: "/studio/capabilities",
  activity: "/studio/activity",
  marketplace: "/studio/marketplace",
  skills: "/studio/skills",
  vault: "/studio/vault",
};

/** Map a URL to a section, keeping the old per-page paths working as aliases. */
function fromSearchPath(pathname: string): Section {
  if (pathname.startsWith("/studio/board")) return "board";
  if (pathname.startsWith("/studio/capabilities")) return "capabilities";
  if (pathname.startsWith("/studio/activity")) return "activity";
  if (pathname.startsWith("/studio/marketplace")) return "marketplace";
  if (pathname.startsWith("/studio/skills")) return "skills";
  if (pathname.startsWith("/studio/vault")) return "vault";
  // Aliases from the pre-consolidation nav.
  if (pathname.startsWith("/studio/queue")) return "operations";
  if (pathname.startsWith("/studio/models") || pathname.startsWith("/studio/tools")) return "capabilities";
  if (pathname.startsWith("/studio/telemetry") || pathname.startsWith("/studio/sandbox")) return "activity";
  return "operations";
}

function viewParam(): "operator" | "agent" | null {
  const m = /[?&]view=(operator|agent)/.exec(window.location.search);
  return m ? (m[1] as "operator" | "agent") : null;
}

/**
 * Central Station — the routed Studio workspace.
 *
 * Six real surfaces instead of ten half ones: Operations, Capabilities and
 * Activity each fold two former pages that read the same data.
 */
export default function StudioPage() {
  const [section, setSection] = React.useState<Section>(() => fromSearchPath(window.location.pathname));
  const [mode, setMode] = React.useState<"operator" | "agent">(() => viewParam() ?? "operator");

  React.useEffect(() => {
    const sync = () => {
      setSection(fromSearchPath(window.location.pathname));
      const v = viewParam();
      if (v) setMode(v);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const goto = (path: string) => {
    window.location.href = path + (mode === "agent" ? "?view=agent" : "");
  };

  // The Skills is a full-width surface with its own rail; the Studio
  // nav would be a second, redundant column there.
  if (section === "skills") return <SkillsPage />;

  return (
    <StudioShell
      nav={NAV.map((n) => ({ ...n, path: REAL_PATH[n.path] }))}
      activePath={REAL_PATH[section]}
      onNavigate={goto}
      className="bg-obsidian text-porcelain"
    >
      {section === "operations" && <OperationsPage mode={mode} onMode={setMode} />}
      {section === "board" && <ToolsBoard />}
      {section === "capabilities" && <CapabilitiesPage mode={mode} onMode={setMode} />}
      {section === "activity" && <ActivityPage mode={mode} onMode={setMode} />}
      {section === "marketplace" && <MarketplacePage mode={mode} onMode={setMode} />}
      {section === "vault" && <VaultPage mode={mode} onMode={setMode} onNavigate={goto} />}
    </StudioShell>
  );
}
