import React, { useMemo, useState } from "react";
import { Check, Copy, Download, ExternalLink, WrapText } from "lucide-react";

interface SafeMarkdownProps {
  content: string;
  className?: string;
}

const CODE_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "if",
  "else",
  "for",
  "while",
  "switch",
  "case",
  "break",
  "continue",
  "import",
  "export",
  "from",
  "default",
  "async",
  "await",
  "try",
  "catch",
  "finally",
  "throw",
  "new",
  "class",
  "extends",
  "interface",
  "type",
  "enum",
  "public",
  "private",
  "protected",
  "true",
  "false",
  "null",
  "undefined",
  "def",
  "elif",
  "pass",
  "lambda",
  "with",
  "as",
  "SELECT",
  "FROM",
  "WHERE",
  "INSERT",
  "UPDATE",
  "DELETE",
  "CREATE",
  "TABLE",
  "JOIN",
  "ORDER",
  "BY",
]);

function highlightCodeLine(line: string, lineIndex: number): React.ReactNode {
  const tokens: React.ReactNode[] = [];
  // Lightweight safe tokenizer: comments, strings, numbers, identifiers
  const regex =
    /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let cls = "";
    if (token.startsWith("//") || token.startsWith("#")) {
      cls = "text-slate-400 italic";
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) {
      cls = "text-emerald-300";
    } else if (/^\d/.test(token)) {
      cls = "text-amber-300";
    } else if (CODE_KEYWORDS.has(token)) {
      cls = "text-sky-300 font-medium";
    }

    if (cls) {
      tokens.push(
        <span key={`${lineIndex}-${partIdx++}`} className={cls}>
          {token}
        </span>
      );
    } else {
      tokens.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }

  return tokens.length > 0 ? tokens : "\n";
}

function getFileExtForLanguage(lang: string): string {
  const map: Record<string, string> = {
    ts: "ts",
    tsx: "tsx",
    typescript: "ts",
    js: "js",
    jsx: "jsx",
    javascript: "js",
    py: "py",
    python: "py",
    dart: "dart",
    html: "html",
    css: "css",
    json: "json",
    sql: "sql",
    bash: "sh",
    sh: "sh",
    shell: "sh",
    cpp: "cpp",
    c: "c",
    java: "java",
    go: "go",
    rust: "rs",
    rs: "rs",
    md: "md",
    yaml: "yml",
    yml: "yml",
  };
  return map[lang.toLowerCase()] || "txt";
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard denied silently
    }
  };

  const handleDownload = () => {
    try {
      const ext = getFileExtForLanguage(language || "");
      const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `genc-ai-kod.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore download failure
    }
  };

  const lines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);

  return (
    <div className="my-3.5 rounded-2xl overflow-hidden border border-white/10 bg-[#080E0C] text-[#E6F2EC] shadow-sm">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#111B18] border-b border-white/[0.08] text-[11.5px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-300 font-mono uppercase tracking-wider font-semibold text-[10.5px]">
            {language || "kod"}
          </span>
          <span className="text-[11px] text-[#7D968D] tabular-nums hidden sm:inline">
            {lines.length} satır
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setWrapLines((w) => !w)}
            aria-label="Satır kaydırmayı aç veya kapat"
            title={wrapLines ? "Satır kaydırmayı kapat" : "Satır kaydır"}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg transition-colors cursor-pointer text-[11.5px] font-medium ${
              wrapLines
                ? "bg-emerald-500/18 text-emerald-300"
                : "text-[#9AB2A9] hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <WrapText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kaydır</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            aria-label="Kodu dosya olarak indir"
            title="Dosya olarak indir"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[#9AB2A9] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer text-[11.5px] font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">İndir</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            aria-label="Kodu kopyala"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[#C7DBD3] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-[11.5px] font-semibold"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Kopyala</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto p-3.5 text-[13px] leading-[1.6] font-mono">
        <pre className={wrapLines ? "m-0 whitespace-pre-wrap break-words" : "m-0"}>
          <code>
            {lines.map((line, idx) => (
              <div key={idx} className="flex items-start gap-3.5 min-h-[1.35em]">
                <span
                  aria-hidden="true"
                  className="select-none text-right text-[#4B635A] text-[11.5px] tabular-nums w-6 shrink-0 pt-[1px]"
                >
                  {idx + 1}
                </span>
                <span className="flex-1 min-w-0">
                  {highlightCodeLine(line, idx)}
                </span>
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches: inline code, markdown link, bold, italic, strikethrough, bare https URL
  const inlineRegex =
    /(`[^`\n]+`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|~~([^~\n]+)~~|(https?:\/\/[^\s<>()]+))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const full = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (full.startsWith("`") && full.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-md bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-mono text-[0.87em] border border-[var(--lg-border)]"
        >
          {full.slice(1, -1)}
        </code>
      );
    } else if (match[2] && match[3] && isSafeExternalUrl(match[3])) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          title={`Harici bağlantı: ${match[3]}`}
          className="inline-flex items-center gap-0.5 text-[var(--md-sys-color-primary)] underline decoration-[var(--md-sys-color-primary)]/40 underline-offset-2 hover:decoration-[var(--md-sys-color-primary)] font-medium break-words"
        >
          <span>{match[2]}</span>
          <ExternalLink className="w-3 h-3 inline shrink-0 opacity-80" aria-hidden="true" />
        </a>
      );
    } else if (match[4]) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--md-sys-color-on-surface)]">
          {renderInline(match[4], `${key}-b`)}
        </strong>
      );
    } else if (match[5]) {
      nodes.push(
        <em key={key} className="italic">
          {renderInline(match[5], `${key}-i`)}
        </em>
      );
    } else if (match[6]) {
      nodes.push(
        <del key={key} className="line-through opacity-75">
          {match[6]}
        </del>
      );
    } else if (match[7] && isSafeExternalUrl(match[7])) {
      nodes.push(
        <a
          key={key}
          href={match[7]}
          target="_blank"
          rel="noopener noreferrer"
          title={`Harici bağlantı: ${match[7]}`}
          className="inline-flex items-center gap-0.5 text-[var(--md-sys-color-primary)] underline decoration-[var(--md-sys-color-primary)]/40 underline-offset-2 hover:decoration-[var(--md-sys-color-primary)] break-all"
        >
          <span>{match[7]}</span>
          <ExternalLink className="w-3 h-3 inline shrink-0 opacity-80" aria-hidden="true" />
        </a>
      );
    } else {
      nodes.push(full);
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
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
  const blocks: BlockNode[] = [];
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  const isTableSeparator = (line: string) =>
    /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);

  const splitTableRow = (line: string): string[] =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^\s*```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing fence
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\1\1+\s*$/.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Table
    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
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
      !/^\s*```/.test(lines[i]) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*([-*_])\1\1+\s*$/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: "paragraph", lines: paraLines });
  }

  return blocks;
}

export const SafeMarkdown = React.memo(function SafeMarkdown({ content, className }: SafeMarkdownProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content || ""), [content]);

  return (
    <div className={className}>
      {blocks.map((block, idx) => {
        const key = `md-${idx}`;
        switch (block.type) {
          case "code":
            return <CodeBlock key={key} language={block.language} code={block.code} />;

          case "heading": {
            const sizes = [
              "text-lg font-bold mt-4 mb-2",
              "text-base font-bold mt-4 mb-1.5",
              "text-[15px] font-semibold mt-3 mb-1.5",
              "text-sm font-semibold mt-2.5 mb-1",
            ];
            return (
              <div
                key={key}
                role="heading"
                aria-level={Math.min(6, block.level + 1)}
                className={`${sizes[block.level - 1] || sizes[2]} text-[var(--md-sys-color-on-surface)] tracking-tight`}
              >
                {renderInline(block.text, key)}
              </div>
            );
          }

          case "hr":
            return (
              <hr
                key={key}
                className="my-4 border-t border-[var(--lg-border)]"
              />
            );

          case "blockquote":
            return (
              <blockquote
                key={key}
                className="my-3.5 pl-4 pr-4 py-2.5 rounded-r-xl rounded-l-sm bg-[var(--md-sys-color-surface-container-low)] border-l-[3px] border-l-[var(--md-sys-color-primary)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] text-[14px] leading-relaxed"
              >
                {block.lines.map((l, li) => (
                  <p key={li} className={li > 0 ? "mt-1.5" : ""}>
                    {renderInline(l, `${key}-q-${li}`)}
                  </p>
                ))}
              </blockquote>
            );

          case "ul":
            return (
              <ul
                key={key}
                className="my-2.5 pl-5 space-y-1.5 list-disc marker:text-[var(--md-sys-color-primary)]"
              >
                {block.items.map((item, li) => (
                  <li key={li} className="leading-relaxed">
                    {renderInline(item, `${key}-ul-${li}`)}
                  </li>
                ))}
              </ul>
            );

          case "ol":
            return (
              <ol
                key={key}
                className="my-2.5 pl-5 space-y-1.5 list-decimal marker:text-[var(--md-sys-color-primary)] marker:font-semibold"
              >
                {block.items.map((item, li) => (
                  <li key={li} className="leading-relaxed">
                    {renderInline(item, `${key}-ol-${li}`)}
                  </li>
                ))}
              </ol>
            );

          case "table":
            return (
              <div
                key={key}
                className="my-3 overflow-x-auto rounded-xl border border-[var(--lg-border)]"
              >
                <table className="w-full text-left border-collapse text-[13.5px]">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)] border-b border-[var(--lg-border)]">
                      {block.headers.map((h, hi) => (
                        <th
                          key={hi}
                          className="px-3 py-2 font-semibold text-[var(--md-sys-color-on-surface)]"
                        >
                          {renderInline(h, `${key}-th-${hi}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, ri) => (
                      <tr
                        key={ri}
                        className="border-b last:border-b-0 border-[var(--lg-border)]/70"
                      >
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            className="px-3 py-2 text-[var(--md-sys-color-on-surface)]"
                          >
                            {renderInline(cell, `${key}-td-${ri}-${ci}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case "paragraph":
          default:
            return (
              <p key={key} className="my-2 first:mt-0 last:mb-0 leading-[1.7]">
                {block.lines.map((line, li) => (
                  <React.Fragment key={li}>
                    {li > 0 && <br />}
                    {renderInline(line, `${key}-p-${li}`)}
                  </React.Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
});
