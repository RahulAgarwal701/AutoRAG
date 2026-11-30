"use client";

import { Fragment, type ReactNode } from "react";

import type { Citation } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/**
 * A small, dependency-free Markdown renderer for model answers. It builds React
 * elements directly (no HTML injection), tolerates half-finished Markdown while a
 * response is streaming, and turns [n] markers into interactive citation chips.
 */

type CitationProps = {
  citations?: Citation[];
  activeCitation?: number | null;
  onCitationClick?: (index: number) => void;
  onCitationHover?: (index: number | null) => void;
};

export function citationNumber(citation: Citation, position: number): number {
  return typeof citation.index === "number" ? citation.index : position + 1;
}

const INLINE_PATTERN =
  /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*|__[^_\n]+?__)|(\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\))|(\[(\d+(?:\s*,\s*\d+)*)\])|((?<![\w*])\*[^*\s][^*\n]*?\*(?!\*)|(?<![\w_])_[^_\s][^_\n]*?_(?![\w_]))/;

function CitationChip({ number, citations, activeCitation, onCitationClick, onCitationHover }: { number: number } & CitationProps) {
  const position = citations?.findIndex((citation, index) => citationNumber(citation, index) === number) ?? -1;
  const citation = position >= 0 ? citations?.[position] : undefined;
  const title = citation ? `${citation.document}${citation.page ? ` · page ${citation.page}` : ""}` : `Source ${number}`;
  return (
    <button
      type="button"
      title={title}
      onClick={() => onCitationClick?.(number)}
      onMouseEnter={() => onCitationHover?.(number)}
      onMouseLeave={() => onCitationHover?.(null)}
      className={cn(
        "mx-0.5 inline-grid h-[18px] min-w-[18px] translate-y-[-1px] place-items-center rounded-md px-1 align-middle text-[10px] font-bold leading-none transition",
        activeCitation === number
          ? "bg-primary text-primary-foreground"
          : "bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground",
      )}
    >
      {number}
    </button>
  );
}

function renderInline(text: string, props: CitationProps, keyPrefix = "i"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let rest = text;
  let counter = 0;
  while (rest.length) {
    const match = INLINE_PATTERN.exec(rest);
    if (!match || match.index === undefined) {
      nodes.push(rest);
      break;
    }
    if (match.index > 0) nodes.push(rest.slice(0, match.index));
    const key = `${keyPrefix}-${counter++}`;
    const [whole] = match;
    if (match[1]) {
      nodes.push(<code key={key} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">{whole.slice(1, -1)}</code>);
    } else if (match[2]) {
      nodes.push(<strong key={key} className="font-semibold text-foreground">{renderInline(whole.slice(2, -2), props, key)}</strong>);
    } else if (match[3]) {
      nodes.push(
        <a key={key} href={match[5]} target="_blank" rel="noreferrer noopener" className="font-medium text-primary underline underline-offset-2 hover:opacity-80">
          {renderInline(match[4], props, key)}
        </a>,
      );
    } else if (match[6]) {
      const numbers = match[7].split(",").map((value) => Number(value.trim()));
      nodes.push(<Fragment key={key}>{numbers.map((number) => <CitationChip key={`${key}-${number}`} number={number} {...props} />)}</Fragment>);
    } else if (match[8]) {
      nodes.push(<em key={key}>{renderInline(whole.slice(1, -1), props, key)}</em>);
    }
    rest = rest.slice(match.index + whole.length);
  }
  return nodes;
}

function withLineBreaks(text: string, props: CitationProps, keyPrefix: string): ReactNode[] {
  return text.split("\n").flatMap((line, index, lines) => {
    const parts = renderInline(line, props, `${keyPrefix}-${index}`);
    return index < lines.length - 1 ? [...parts, <br key={`${keyPrefix}-br-${index}`} />] : parts;
  });
}

type ListItem = { text: string; children: ListBlock | null };
type ListBlock = { ordered: boolean; start: number; items: ListItem[] };

const LIST_ITEM = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;

function parseList(lines: string[], start: number): { block: ListBlock; next: number } {
  const first = LIST_ITEM.exec(lines[start]);
  const baseIndent = first ? first[1].length : 0;
  const ordered = first ? /\d/.test(first[2]) : false;
  const block: ListBlock = { ordered, start: ordered && first ? parseInt(first[2], 10) : 1, items: [] };
  let index = start;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      const upcoming = lines[index + 1];
      const upcomingMatch = upcoming ? LIST_ITEM.exec(upcoming) : null;
      if (upcomingMatch && upcomingMatch[1].length >= baseIndent) { index += 1; continue; }
      break;
    }
    const match = LIST_ITEM.exec(line);
    if (match) {
      const indent = match[1].length;
      if (indent < baseIndent) break;
      if (indent > baseIndent && block.items.length) {
        const nested = parseList(lines, index);
        block.items[block.items.length - 1].children = nested.block;
        index = nested.next;
        continue;
      }
      block.items.push({ text: match[3], children: null });
      index += 1;
      continue;
    }
    const continuation = /^\s{2,}\S/.test(line) && block.items.length;
    if (!continuation) break;
    block.items[block.items.length - 1].text += `\n${line.trim()}`;
    index += 1;
  }
  return { block, next: index };
}

function ListView({ block, props, keyPrefix }: { block: ListBlock; props: CitationProps; keyPrefix: string }) {
  const Tag = block.ordered ? "ol" : "ul";
  return (
    <Tag start={block.ordered ? block.start : undefined} className={cn("my-3 space-y-1.5 pl-6", block.ordered ? "list-decimal" : "list-disc", "marker:text-muted-foreground")}>
      {block.items.map((item, index) => (
        <li key={`${keyPrefix}-${index}`} className="pl-1 leading-7">
          {withLineBreaks(item.text, props, `${keyPrefix}-${index}`)}
          {item.children && <ListView block={item.children} props={props} keyPrefix={`${keyPrefix}-${index}-n`} />}
        </li>
      ))}
    </Tag>
  );
}

function splitRow(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

export function Markdown({ content, className, ...props }: { content: string; className?: string } & CitationProps) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  const isBlockStart = (line: string, next?: string) =>
    /^```/.test(line) ||
    /^#{1,6}\s/.test(line) ||
    /^>\s?/.test(line) ||
    LIST_ITEM.test(line) ||
    /^(-{3,}|\*{3,}|_{3,})\s*$/.test(line) ||
    (line.includes("|") && !!next && /^\s*\|?\s*:?-{2,}/.test(next));

  while (index < lines.length) {
    const line = lines[index];
    const blockKey = `b${key++}`;

    if (!line.trim()) { index += 1; continue; }

    const fence = /^```\s*([\w+-]*)/.exec(line);
    if (fence) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^```/.test(lines[index])) code.push(lines[index++]);
      index += 1;
      blocks.push(
        <div key={blockKey} className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-[#0d1117]">
          {fence[1] && <div className="border-b border-white/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">{fence[1]}</div>}
          <pre className="scrollbar-thin overflow-x-auto p-3 text-[13px] leading-6 text-slate-100"><code>{code.join("\n")}</code></pre>
        </div>,
      );
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const size = level <= 2 ? "text-lg" : level === 3 ? "text-base" : "text-sm";
      blocks.push(<p key={blockKey} role="heading" aria-level={level} className={cn("mb-2 mt-5 font-semibold text-foreground first:mt-0", size)}>{renderInline(heading[2], props, blockKey)}</p>);
      index += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push(<hr key={blockKey} className="my-4 border-border" />);
      index += 1;
      continue;
    }

    if (line.includes("|") && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) {
      const header = splitRow(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) rows.push(splitRow(lines[index++]));
      blocks.push(
        <div key={blockKey} className="my-3 overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60"><tr>{header.map((cell, cellIndex) => <th key={cellIndex} className="px-3 py-2 font-semibold">{renderInline(cell, props, `${blockKey}-h${cellIndex}`)}</th>)}</tr></thead>
            <tbody className="divide-y">{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-2 align-top">{renderInline(cell, props, `${blockKey}-${rowIndex}-${cellIndex}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) quote.push(lines[index++].replace(/^>\s?/, ""));
      blocks.push(<blockquote key={blockKey} className="my-3 border-l-4 border-primary/40 pl-4 italic text-muted-foreground">{withLineBreaks(quote.join("\n"), props, blockKey)}</blockquote>);
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const { block, next } = parseList(lines, index);
      blocks.push(<ListView key={blockKey} block={block} props={props} keyPrefix={blockKey} />);
      index = next;
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !(paragraph.length && isBlockStart(lines[index], lines[index + 1]))) {
      paragraph.push(lines[index++]);
    }
    blocks.push(<p key={blockKey} className="my-3 leading-7 first:mt-0 last:mb-0">{withLineBreaks(paragraph.join("\n"), props, blockKey)}</p>);
  }

  return <div className={cn("break-words text-[15px] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className)}>{blocks}</div>;
}
