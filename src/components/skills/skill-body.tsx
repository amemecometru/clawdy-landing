/**
 * Minimal markdown renderer for skill bodies.
 *
 * Deliberately small and dependency-free: headings, paragraphs, lists, code
 * fences, blockquotes, tables, rules, and inline code / bold / links. Output is
 * React nodes, never raw HTML, and links are limited to http(s) so a skill file
 * can't smuggle in a javascript: URL.
 *
 * Typography follows the Editorial half of the design brief: a measured 68ch
 * reading column at body-reading size, mono only where the machine speaks.
 */

import * as React from "react";

function safeHref(href: string): string | null {
  return /^https?:\/\//i.test(href) ? href : null;
}

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

export function inline(text: string, keyPrefix = "i"): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const match of text.matchAll(INLINE)) {
    const token = match[0];
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${keyPrefix}-${n++}`;
    if (token.startsWith("`")) {
      out.push(
        <code key={key} className="rounded-sm border border-loam bg-pitch px-1.5 py-0.5 font-mono text-[0.85em] text-seam">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**")) {
      out.push(
        <strong key={key} className="font-semibold text-porcelain">
          {token.slice(2, -2)}
        </strong>
      );
    } else {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      const href = m ? safeHref(m[2]) : null;
      out.push(
        href ? (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-ember underline underline-offset-2 transition-colors duration-150 hover:text-lamp"
          >
            {m![1]}
          </a>
        ) : (
          token
        )
      );
    }
    last = at + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
}

export function SkillBody({ markdown }: { markdown: string }) {
  const lines = markdown.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.match(/^(\s*)```(\w*)/);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
      i++;
      blocks.push(
        <pre
          key={key++}
          className="my-5 max-w-full overflow-x-auto rounded-lg border border-loam bg-pitch p-4 font-mono text-[12px] leading-relaxed text-seam/90"
        >
          <code>{code.join("\n")}</code>
        </pre>
      );
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const cls =
        level === 1
          ? "mt-10 mb-4 text-[28px] font-semibold leading-[1.15] tracking-[-0.01em] text-porcelain"
          : level === 2
            ? "mt-8 mb-3 text-[20px] font-semibold leading-tight text-porcelain"
            : "mt-6 mb-2 text-[16px] font-semibold leading-snug text-porcelain";
      const Tag = `h${level}` as unknown as keyof React.JSX.IntrinsicElements;
      blocks.push(
        <Tag key={key++} className={cls}>
          {inline(heading[2], `h${key}`)}
        </Tag>
      );
      i++;
      continue;
    }

    if (/^---+\s*$/.test(line)) {
      blocks.push(<hr key={key++} className="my-8 border-loam" />);
      i++;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(
        <blockquote key={key++} className="my-5 max-w-[68ch] border-l-2 border-shell/50 pl-4 text-[15px] italic text-smoke">
          {quote.map((q, n) => (
            <p key={n} className="my-1">
              {inline(q, `q${key}-${n}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Table: a header row followed by a |---| separator row.
    if (line.includes("|") && /^\s*\|?[\s:-]+\|[\s:|-]*$/.test(lines[i + 1] ?? "")) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      blocks.push(
        <div key={key++} className="my-5 overflow-x-auto rounded-lg border border-loam">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-loam bg-pitch">
                {head.map((h, n) => (
                  <th key={n} className="px-3 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-smoke">
                    {inline(h, `th${n}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r} className="border-b border-loam last:border-0">
                  {row.map((cell, n) => (
                    <td key={n} className="px-3 py-2 align-top text-porcelain/80">
                      {inline(cell, `td${r}-${n}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List
          key={key++}
          className={`my-4 max-w-[68ch] space-y-1.5 pl-5 text-[15px] leading-[1.75] text-porcelain/85 ${ordered ? "list-decimal" : "list-disc"}`}
        >
          {items.map((item, n) => (
            <li key={n}>{inline(item, `li${key}-${n}`)}</li>
          ))}
        </List>
      );
      continue;
    }

    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|```|\s*>|\s*([-*]|\d+\.)\s|---+\s*$)/.test(lines[i])
    ) {
      para.push(lines[i++]);
    }
    blocks.push(
      <p key={key++} className="my-4 max-w-[68ch] text-[16px] leading-[1.75] text-porcelain/85">
        {inline(para.join(" "), `p${key}`)}
      </p>
    );
  }

  return <div className="skill-body">{blocks}</div>;
}
