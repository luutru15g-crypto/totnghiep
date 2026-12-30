import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import 'katex/contrib/mhchem';
import {
  repairCorruptedLatex,
  normalizeMhchemBody,
  replaceBalancedCommand,
  formatPlainChemistryHtml,
  isPlainChemicalFormula,
  normalizeBareChemistryInLatex,
} from '../utils/chemistryFormatter';

interface MathRendererProps {
  content: string;
  className?: string;
  inline?: boolean;
}

const SAFE_HTML_TAGS = new Set([
  'u', '/u', 'b', '/b', 'i', '/i', 'strong', '/strong', 'em', '/em',
  'sub', '/sub', 'sup', '/sup', 'br', 'br/', 'br /',
]);

function escapeHtmlPreservingSafeTags(input: string): string {
  // Replace `<...>` tags: keep minimal safe inline formatting tags (e.g. <u>ed</u> in English),
  // escape everything else (e.g. <table>, <tr>, <td> in Tin học HTML questions or x < 5 in Toán).
  return input
    .replace(/&/g, '&amp;')
    .replace(/<(\/?[a-zA-Z]+(?:\s*\/)?)\s*>/g, (_, tagName: string) => {
      const normalized = tagName.toLowerCase().trim();
      if (SAFE_HTML_TAGS.has(normalized)) {
        return `<${normalized}>`;
      }
      return `&lt;${tagName}&gt;`;
    })
    .replace(/<(?!(?:\/?(?:u|b|i|strong|em|sub|sup|br)(?:\s*\/)?>))/g, '&lt;')
    .replace(/(?<!<\/?(?:u|b|i|strong|em|sub|sup|br)(?:\s*\/)?)>/g, '&gt;');
}

function renderLatexSafely(tex: string, displayMode: boolean): string {
  const repaired = repairCorruptedLatex(tex.trim());
  // Normalize \ce{...} bodies inside math blocks so arrows, states & conditions render cleanly
  const withNormalizedCe = replaceBalancedCommand(
    repaired,
    'ce',
    (inner) => `\\ce{${normalizeMhchemBody(inner)}}`
  );
  // Also auto-wrap bare chemical formulas mistakenly written inside $...$ without \ce{...}
  const normalized = normalizeBareChemistryInLatex(withNormalizedCe);
  try {
    return katex.renderToString(normalized, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return displayMode ? `$$${tex}$$` : `$${tex}$`;
  }
}

function isLikelyCurrencyDollar(inner: string): boolean {
  const trimmed = inner.trim();
  return /^\d[\d.,]*\s+[a-zA-ZÀ-ỹ]/.test(trimmed) && !/[\\^_{}=+\-*/<>]/.test(trimmed);
}

/**
 * Render Markdown GFM tables (such as IR absorption bands or standard enthalpy tables
 * in official MoET Chemistry exams) into clean bordered HTML tables.
 * Preserves already-stashed KaTeX/code placeholders inside cells.
 */
function renderMarkdownTables(text: string, stash: (html: string) => string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let i = 0;

  const isTableRow = (line: string) => {
    const t = line.trim();
    return t.startsWith('|') && t.endsWith('|') && t.length > 2;
  };
  const isSeparatorRow = (line: string) => {
    const t = line.trim();
    if (!isTableRow(t)) return false;
    const cells = t.slice(1, -1).split('|');
    return cells.length > 0 && cells.every((c) => /^\s*:?-{2,}:?\s*$/.test(c));
  };
  const parseCells = (line: string) =>
    line
      .trim()
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());

  const formatCell = (cell: string) => {
    const escaped = escapeHtmlPreservingSafeTags(cell);
    return formatPlainChemistryHtml(escaped);
  };

  while (i < lines.length) {
    if (i + 1 < lines.length && isTableRow(lines[i]) && isSeparatorRow(lines[i + 1])) {
      const headers = parseCells(lines[i]);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && isTableRow(lines[j])) {
        rows.push(parseCells(lines[j]));
        j++;
      }

      const theadHtml = headers
        .map((h) => `<th class="chem-th">${formatCell(h)}</th>`)
        .join('');
      const tbodyHtml = rows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, cIdx) => `<td class="chem-td">${formatCell(row[cIdx] ?? '')}</td>`)
              .join('')}</tr>`
        )
        .join('');

      out.push(
        stash(
          `<div class="chem-table-wrap"><table class="chem-table"><thead><tr>${theadHtml}</tr></thead><tbody>${tbodyHtml}</tbody></table></div>`
        )
      );
      i = j;
      continue;
    }

    out.push(lines[i]);
    i++;
  }

  return out.join('\n');
}

export function renderMathAndChemistryToHtml(raw: string): string {
  if (!raw) return '';

  // Strip any leading "Tình huống dẫn dắt:" label
  let result = raw.replace(/^(?:TÌNH HUỐNG DẪN DẮT|Tình huống dẫn dắt|Ngữ cảnh)[:\s]*\n*/i, '');

  const placeholders: string[] = [];
  const stash = (html: string): string => {
    const token = `\uE000PH${placeholders.length}\uE001`;
    placeholders.push(html);
    return token;
  };

  // 1. Protect fenced code blocks ```...```
  result = result.replace(/```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)```/g, (_, code: string) => {
    const escaped = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return stash(
      `<pre class="bg-slate-900 text-emerald-400 p-3.5 rounded-xl font-mono text-xs sm:text-sm my-3 overflow-x-auto leading-relaxed border border-slate-800 shadow-inner"><code>${escaped}</code></pre>`
    );
  });

  // 2. Protect inline code `...` (except strict multi-element chemistry formulas like `C2H5OH`)
  result = result.replace(/`([^`\n]+)`/g, (_, code: string) => {
    const trimmed = code.trim();
    if (trimmed && isPlainChemicalFormula(trimmed, true)) {
      const escapedChem = trimmed
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return stash(formatPlainChemistryHtml(escapedChem));
    }
    const escaped = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return stash(
      `<code class="bg-slate-100 text-indigo-700 font-mono text-xs sm:text-[13px] px-1.5 py-0.5 rounded-md border border-slate-200 font-bold">${escaped}</code>`
    );
  });

  // 3. Repair JSON-corrupted or double-escaped LaTeX control sequences
  result = repairCorruptedLatex(result);

  // 4. Display math: $$ ... $$ and \[ ... \]
  result = result.replace(/\$\$([\s\S]*?)\$\$/g, (_, tex: string) => {
    return stash(renderLatexSafely(tex, true));
  });
  result = result.replace(/\\\[([\s\S]*?)\\\]/g, (_, tex: string) => {
    return stash(renderLatexSafely(tex, true));
  });

  // 5. Inline math: $ ... $ and \( ... \)
  result = result.replace(/\$([^\$\n]+?)\$/g, (full, tex: string) => {
    if (isLikelyCurrencyDollar(tex)) return full;
    return stash(renderLatexSafely(tex, false));
  });
  result = result.replace(/\\\(([\s\S]*?)\\\)/g, (_, tex: string) => {
    return stash(renderLatexSafely(tex, false));
  });

  // 6. Bare \ce{...} and \pu{...} outside $...$ delimiters (balanced-brace aware)
  result = replaceBalancedCommand(result, 'ce', (inner) => {
    return stash(renderLatexSafely(`\\ce{${normalizeMhchemBody(inner)}}`, false));
  });
  result = replaceBalancedCommand(result, 'pu', (inner) => {
    return stash(renderLatexSafely(`\\pu{${inner.trim()}}`, false));
  });

  // 7. Bare LaTeX thermodynamic / arrow / fraction expressions if delimiters were omitted
  result = result.replace(/\\Delta_[fr]\s*H\^\\circ_\{?\d+\}?/g, (tex) =>
    stash(renderLatexSafely(tex, false))
  );
  result = result.replace(/\\(?:xrightarrow|xrightleftharpoons)(?:\[[^\]]*\])?\{[^}]+\}/g, (tex) =>
    stash(renderLatexSafely(tex, false))
  );
  result = result.replace(/\\d?frac\{[^{}]+\}\{[^{}]+\}/g, (tex) =>
    stash(renderLatexSafely(tex, false))
  );

  // 8. Markdown GFM tables (e.g. IR absorption bands, enthalpy of formation tables)
  result = renderMarkdownTables(result, stash);

  // 9. Escape remaining plain text (keeping minimal safe tags like <u> for English pronunciation),
  // then format unwrapped plain-text chemical equations, states, complexes, ions, arrows & units
  result = escapeHtmlPreservingSafeTags(result);
  result = formatPlainChemistryHtml(result);

  // 10. Convert newlines to <br /> outside stashed blocks
  result = result.replace(/\n/g, '<br />');

  // 11. Restore placeholders iteratively (handles KaTeX/arrows nested inside Markdown tables)
  let safety = 0;
  while (result.includes('\uE000PH') && safety < 5) {
    result = result.replace(/\uE000PH(\d+)\uE001/g, (_, idx: string) => placeholders[Number(idx)] ?? '');
    safety++;
  }

  return result;
}

export const MathRenderer: React.FC<MathRendererProps> = ({
  content,
  className = '',
  inline = false,
}) => {
  const html = useMemo(() => renderMathAndChemistryToHtml(content || ''), [content]);

  if (inline) {
    return (
      <span
        className={`math-content ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <div
      className={`math-content leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
