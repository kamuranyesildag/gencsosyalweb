import React, { useState, useMemo } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { toast } from "../ui/Toast";

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const CODE_KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while", "switch",
  "case", "break", "continue", "import", "export", "from", "default", "class", "extends",
  "interface", "type", "async", "await", "try", "catch", "finally", "throw", "new", "true",
  "false", "null", "undefined", "def", "elif", "lambda", "pass", "yield", "with", "as",
  "in", "not", "and", "or", "SELECT", "FROM", "WHERE", "INSERT", "UPDATE", "DELETE", "CREATE",
  "TABLE", "JOIN", "ORDER", "BY", "LIMIT", "public", "private", "protected", "static", "void",
  "int", "string", "boolean", "struct", "fn", "pub", "match", "mut", "impl",
]);

function highlightCodeLine(line: string, keyPrefix: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Safe tokenizer for comments, strings, numbers, and keywords (pure React spans, zero HTML injection)
  const regex = /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("//") || token.startsWith("#")) {
      tokens.push(
        <span key={`${keyPrefix}-${idx++}`} className="text-slate-400 dark:text-slate-500 italic">
          {token}
        </span>
      );
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) {
      tokens.push(
        <span key={`${keyPrefix}-${idx++}`} className="text-emerald-600 dark:text-emerald-400">
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      tokens.push(
        <span key={`${keyPrefix}-${idx++}`} className="text-amber-600 dark:text-amber-400">
          {token}
        </span>
      );
    } else if (CODE_KEYWORDS.has(token)) {
      tokens.push(
        <span key={`${keyPrefix}-${idx++}`} className="text-blue-600 dark:text-sky-400 font-semibold">
          {token}
        </span>
      );
    } else {
      tokens.push(token);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }
  return tokens;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Kod panoya kopyalandı.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Kopyalama başarısız oldu.");
    }
  };

  const lines = code.replace(/\n$/, "").split("\n");
  const cleanLang = (language || "metin").replace(/[^a-zA-Z0-9+#._-]/g, "").slice(0, 24) || "metin";

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--md-sys-color-outline-variant)] bg-slate-50 dark:bg-[#0d111a]">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--md-sys-color-outline-variant)] bg-slate-100/90 dark:bg-[#141a26]">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
          {cleanLang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Kodu kopyala"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Kopyalandı</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Kopyala</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto p-3.5">
        <pre className="text-[12.5px] sm:text-[13px] leading-[1.6] font-mono text-slate-800 dark:text-slate-100 m-0">
          <code>
            {lines.map((line, i) => (
              <div key={i} className="min-h-[1.2em]">
                {highlightCodeLine(line, `l${i}`)}
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}

function renderInline(text: string, keyBase: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches inline code, markdown links, bold, italic, strikethrough, bare https URLs
  const pattern =
    /(`[^`\n]+`)|(\[([^\]\n]+)\]\(([^)\s]+)\))|(\*\*([^*\n]+)\*\*)|(__([^_\n]+)__)|(\*([^*\n]+)\*)|(_([^_\n]+)_)|(~~([^~\n]+)~~)|(https?:\/\/[^\s<>"')]+)/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    if (match[1]) {
      // Inline code
      nodes.push(
        <code
          key={`${keyBase}-c-${k++}`}
          className="px-1.5 py-0.5 rounded-md text-[0.88em] font-mono bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]"
        >
          {match[1].slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      // Markdown link [label](url)
      const label = match[3];
      const href = match[4];
      if (isSafeHttpUrl(href)) {
        nodes.push(
          <a
            key={`${keyBase}-a-${k++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            title="Harici bağlantı (yeni sekmede açılır)"
            className="inline-flex items-center gap-0.5 font-medium text-[var(--md-sys-color-primary)] underline decoration-[var(--md-sys-color-primary)]/40 underline-offset-2 hover:decoration-[var(--md-sys-color-primary)] break-all"
          >
            <span>{label}</span>
            <ExternalLink className="w-3 h-3 shrink-0 inline" aria-hidden="true" />
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (match[5] || match[7]) {
      // Bold
      nodes.push(
        <strong key={`${keyBase}-b-${k++}`} className="font-semibold text-[var(--md-sys-color-on-surface)]">
          {match[6] || match[8]}
        </strong>
      );
    } else if (match[9] || match[11]) {
      // Italic
      nodes.push(
        <em key={`${keyBase}-i-${k++}`} className="italic">
          {match[10] || match[12]}
        </em>
      );
    } else if (match[13]) {
      // Strikethrough
      nodes.push(
        <del key={`${keyBase}-s-${k++}`} className="line-through opacity-75">
          {match[14]}
        </del>
      );
    } else if (match[15]) {
      // Bare URL
      const href = match[15];
      if (isSafeHttpUrl(href)) {
        nodes.push(
          <a
            key={`${keyBase}-u-${k++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            title="Harici bağlantı (yeni sekmede açılır)"
            className="inline-flex items-center gap-0.5 font-medium text-[var(--md-sys-color-primary)] underline decoration-[var(--md-sys-color-primary)]/40 underline-offset-2 hover:decoration-[var(--md-sys-color-primary)] break-all"
          >
            <span>{href}</span>
            <ExternalLink className="w-3 h-3 shrink-0 inline" aria-hidden="true" />
          </a>
        );
      } else {
        nodes.push(href);
      }
    }

    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

type BlockNode =
  | { type: "code"; language: string; code: string }
  | { type: "heading"; level: number; text: string }
  | { type: "hr" }
  | { type: "blockquote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; lines: string[] };

function parseMarkdownBlocks(raw: string): BlockNode[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9+#._-]*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) {
        i++;
      }
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(?:---+|\*\*\*+|___+)$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Markdown Table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());

      const headers = splitRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^(?:---+|\*\*\*+|___+)$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: "paragraph", lines: paraLines });
  }

  return blocks;
}

export const SafeMarkdown = React.memo(function SafeMarkdown({
  content,
}: {
  content: string;
}) {
  const blocks = useMemo(() => parseMarkdownBlocks(content || ""), [content]);

  return (
    <div className="space-y-2.5 text-[14.5px] sm:text-[15px] leading-[1.68] text-[var(--md-sys-color-on-surface)] break-words">
      {blocks.map((block, idx) => {
        if (block.type === "code") {
          return <CodeBlock key={idx} language={block.language} code={block.code} />;
        }
        if (block.type === "hr") {
          return (
            <hr
              key={idx}
              className="my-4 border-t border-[var(--md-sys-color-outline-variant)]"
            />
          );
        }
        if (block.type === "heading") {
          const classes =
            block.level === 1
              ? "text-lg sm:text-xl font-bold tracking-tight mt-4 mb-1.5"
              : block.level === 2
              ? "text-base sm:text-lg font-bold tracking-tight mt-3.5 mb-1"
              : "text-[15px] font-bold tracking-tight mt-3 mb-1";
          return (
            <div key={idx} role="heading" aria-level={block.level + 2} className={classes}>
              {renderInline(block.text, `h-${idx}`)}
            </div>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote
              key={idx}
              className="my-2.5 pl-3.5 py-1 border-l-[3px] border-[var(--md-sys-color-primary)]/60 bg-[var(--md-sys-color-surface-container)]/60 rounded-r-xl text-[var(--md-sys-color-on-surface-variant)] italic"
            >
              {block.lines.map((l, li) => (
                <p key={li} className="my-0.5">
                  {renderInline(l, `q-${idx}-${li}`)}
                </p>
              ))}
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1.5 my-2">
              {block.items.map((item, ii) => (
                <li key={ii} className="leading-[1.65]">
                  {renderInline(item, `ul-${idx}-${ii}`)}
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={idx} className="list-decimal pl-5 space-y-1.5 my-2">
              {block.items.map((item, ii) => (
                <li key={ii} className="leading-[1.65]">
                  {renderInline(item, `ol-${idx}-${ii}`)}
                </li>
              ))}
            </ol>
          );
        }
        if (block.type === "table") {
          return (
            <div
              key={idx}
              className="my-3 overflow-x-auto rounded-xl border border-[var(--md-sys-color-outline-variant)]"
            >
              <table className="w-full text-left border-collapse text-xs sm:text-[13.5px]">
                <thead className="bg-[var(--md-sys-color-surface-container)]">
                  <tr>
                    {block.headers.map((h, hi) => (
                      <th
                        key={hi}
                        className="px-3 py-2 font-semibold text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] whitespace-nowrap"
                      >
                        {renderInline(h, `th-${idx}-${hi}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                  {block.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-[var(--glass-tint-hover)]">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2 align-top">
                          {renderInline(cell, `td-${idx}-${ri}-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={idx} className="my-0 whitespace-pre-wrap">
            {block.lines.map((line, li) => (
              <React.Fragment key={li}>
                {li > 0 && <br />}
                {renderInline(line, `p-${idx}-${li}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
});
