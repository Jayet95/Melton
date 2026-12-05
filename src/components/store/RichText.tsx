import type { ReactNode } from "react";

/**
 * Renders admin-editable text: blocks separated by blank lines; "## " starts a heading,
 * lines starting with "- " become a list. No HTML is interpreted.
 */
export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const out: ReactNode[] = [];
  blocks.forEach((block, i) => {
    const lines = block.split("\n");
    let rest = lines;
    if (lines[0]?.startsWith("## ")) {
      out.push(<h2 key={`h${i}`}>{lines[0].slice(3)}</h2>);
      rest = lines.slice(1);
    }
    if (rest.length === 0) return;
    if (rest.every((l) => l.trim().startsWith("- "))) {
      out.push(
        <ul key={`u${i}`}>
          {rest.map((l, j) => (
            <li key={j}>{l.trim().slice(2)}</li>
          ))}
        </ul>,
      );
    } else {
      out.push(<p key={`p${i}`}>{rest.join(" ")}</p>);
    }
  });
  return <>{out}</>;
}
