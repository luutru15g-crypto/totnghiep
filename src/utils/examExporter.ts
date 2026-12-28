import { Exam } from '../types/exam';
import { generateExamMatrixAndSpecification, ExamMatrixData } from './examMatrixGenerator';
import { formatExamCreatedAt } from './dateFormatter';
import { cleanChemistryAndLatexForWord } from './chemistryFormatter';

export interface ExportOptions {
  includeAnswers?: boolean;
  includeExplanations?: boolean;
  includeMatrix?: boolean;
  includeSpecification?: boolean;
  schoolName?: string;
  examCode?: string;
}

// Convert LaTeX / mhchem / plain-text chemical equations to readable Unicode for Word (.docx)
function cleanLatexForWord(text: string): string {
  return cleanChemistryAndLatexForWord(text);
}

function cleanSubExplanationForExport(raw: string | undefined, isCorrect: boolean): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return isCorrect
      ? 'Nhận định này đúng theo nội dung kiến thức SGK Kết nối tri thức.'
      : 'Nhận định này sai; cần đối chiếu lại kiến thức SGK Kết nối tri thức (xem hướng dẫn chung).';
  }
  const cleaned = trimmed
    .replace(/^(?:AI tự động phân tích đề:\s*)?(?:Đúng|ĐÚNG|Sai|SAI)\s*[,:.\-–—]\s+/, '')
    .trim();
  return cleaned || trimmed;
}

function hasQuestionExplanation(q: Exam['questions'][number]): boolean {
  return Boolean(
    (q.explanation || '').trim() ||
      (q.type === 'true_false' && (q.subQuestions || []).length > 0)
  );
}

function escapeXml(unsafe: string): string {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(unsafe: string): string {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripOptionPrefix(opt: string): string {
  return String(opt || '').replace(/^\s*[A-D][.:\)/]\s*/i, '').trim();
}

function formatViScore(val: number, decimals: number = 1): string {
  return val.toFixed(decimals).replace('.', ',');
}

function formatViNumber(val: number): string {
  return val.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

/**
 * Splits text containing Markdown GFM tables into structured text/table blocks
 * so inline Chemistry/Physics data tables export as genuine bordered tables in both DOCX and PDF.
 */
type ContentBlock =
  | { type: 'text'; value: string }
  | { type: 'table'; headers: string[]; rows: string[][] };

function isMarkdownSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitMarkdownRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function parseMarkdownTableBlocks(raw: string): ContentBlock[] {
  const lines = String(raw || '').replace(/\r/g, '').split('\n');
  const blocks: ContentBlock[] = [];
  let textBuf: string[] = [];

  const flushText = () => {
    const joined = textBuf.join('\n').trim();
    if (joined) blocks.push({ type: 'text', value: joined });
    textBuf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const next = i + 1 < lines.length ? lines[i + 1] : '';
    if (line.includes('|') && isMarkdownSeparatorRow(next)) {
      flushText();
      const headers = splitMarkdownRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        const rowCells = splitMarkdownRow(lines[i]);
        while (rowCells.length < headers.length) rowCells.push('');
        rows.push(rowCells.slice(0, headers.length));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }
    textBuf.push(line);
    i++;
  }
  flushText();
  return blocks;
}

/**
 * Picks optimal MoET column count for MC options A/B/C/D:
 * - 4 columns (1 row) for very short options (e.g. "Ag.", "Hg.", "Al.", "Cu.")
 * - 2 columns (2 rows) for medium options
 * - 1 column (4 rows) for long options or options with line breaks/tables
 */
function chooseOptionColumns(options: string[]): 1 | 2 | 4 {
  if (!options || options.length === 0) return 1;
  const cleaned = options.map((opt) => cleanLatexForWord(stripOptionPrefix(opt)));
  if (cleaned.some((c) => c.includes('\n') || c.includes('|'))) return 1;
  const maxLen = Math.max(...cleaned.map((c) => c.length));
  const totalLen = cleaned.reduce((sum, c) => sum + c.length, 0);

  if (options.length === 4 && maxLen <= 14 && totalLen <= 44) return 4;
  if (options.length >= 2 && maxLen <= 34) return 2;
  return 1;
}

// ============================================================================
// MINIMAL CRC32 + ZIP BUILDER (STORE METHOD) FOR ZERO-DEPENDENCY .DOCX OUTPUT
// ============================================================================
function crc32(buf: Uint8Array): number {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ -1) >>> 0;
}

export function buildZipArchive(files: { name: string; content: string }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x21, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const cp of centralParts) centralSize += cp.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLength);
  let pos = 0;
  for (const p of localParts) {
    result.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    result.set(p, pos);
    pos += p.length;
  }
  result.set(eocd, pos);
  return result;
}

// ============================================================================
// OPENXML (.DOCX) HELPERS — MOET A4 PORTRAIT & LANDSCAPE TYPOGRAPHY
// ============================================================================
function wRun(
  text: string,
  opts: { bold?: boolean; italic?: boolean; size?: number; color?: string; underline?: boolean } = {}
): string {
  const sz = opts.size || 22; // 22 half-points = 11pt (crisp MoET density)
  const colorXml = opts.color ? `<w:color w:val="${opts.color}"/>` : '';
  const uXml = opts.underline ? '<w:u w:val="single"/>' : '';
  return `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${
    opts.bold ? '<w:b/>' : ''
  }${opts.italic ? '<w:i/>' : ''}${uXml}${colorXml}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(
    text
  )}</w:t></w:r>`;
}

function wField(fieldName: 'PAGE' | 'NUMPAGES', size: number = 19, color: string = '475569'): string {
  const rPr = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
  return `<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rPr}<w:instrText xml:space="preserve"> ${fieldName} </w:instrText></w:r><w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rPr}<w:t>1</w:t></w:r><w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`;
}

interface WParaOpts {
  align?: 'left' | 'center' | 'right' | 'both';
  before?: number;
  after?: number;
  line?: number;
  pageBreakBefore?: boolean;
  keepNext?: boolean;
  keepLines?: boolean;
  indentLeft?: number;
  hanging?: number;
  bottomBorder?: string;
}

function wPara(runsHtml: string, opts: WParaOpts = {}): string {
  const jc = opts.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const lineVal = opts.line ?? 268; // ~1.12x line spacing
  const spacing = `<w:spacing w:before="${opts.before ?? 40}" w:after="${opts.after ?? 40}" w:line="${lineVal}" w:lineRule="auto"/>`;
  const pb = opts.pageBreakBefore ? '<w:pageBreakBefore/>' : '';
  const kn = opts.keepNext ? '<w:keepNext/>' : '';
  const kl = opts.keepLines ? '<w:keepLines/>' : '';
  const ind =
    opts.indentLeft || opts.hanging
      ? `<w:ind${opts.indentLeft ? ` w:left="${opts.indentLeft}"` : ''}${opts.hanging ? ` w:hanging="${opts.hanging}"` : ''}/>`
      : '';
  const bdr = opts.bottomBorder
    ? `<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="${opts.bottomBorder}"/></w:pBdr>`
    : '';
  return `<w:p><w:pPr>${pb}${kn}${kl}${bdr}${ind}${jc}${spacing}</w:pPr>${runsHtml}</w:p>`;
}

function wCell(
  content: string,
  opts: {
    width?: number;
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
    italic?: boolean;
    bg?: string;
    colSpan?: number;
    vMerge?: 'restart' | 'continue';
    size?: number;
    color?: string;
    padTB?: number;
    padLR?: number;
  } = {}
): string {
  const align = opts.align || 'center';
  const size = opts.size || 18; // ~9pt for matrix/spec tables
  const widthXml = opts.width ? `<w:tcW w:w="${opts.width}" w:type="pct"/>` : '';
  const gridSpan = opts.colSpan && opts.colSpan > 1 ? `<w:gridSpan w:val="${opts.colSpan}"/>` : '';
  const vMergeXml = opts.vMerge
    ? opts.vMerge === 'restart'
      ? '<w:vMerge w:val="restart"/>'
      : '<w:vMerge/>'
    : '';
  const bgXml = opts.bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.bg}"/>` : '';
  const ptb = opts.padTB ?? 45;
  const plr = opts.padLR ?? 70;
  const tcMar = `<w:tcMar><w:top w:w="${ptb}" w:type="dxa"/><w:bottom w:w="${ptb}" w:type="dxa"/><w:left w:w="${plr}" w:type="dxa"/><w:right w:w="${plr}" w:type="dxa"/></w:tcMar>`;
  const tcPr = `<w:tcPr>${widthXml}${gridSpan}${vMergeXml}${bgXml}${tcMar}<w:vAlign w:val="center"/></w:tcPr>`;

  const p = wPara(wRun(cleanLatexForWord(content), { bold: opts.bold, italic: opts.italic, size, color: opts.color }), {
    align,
    before: 10,
    after: 10,
    line: 240,
  });
  return `<w:tc>${tcPr}${p}</w:tc>`;
}

function wRow(cellsXml: string, opts: { isHeader?: boolean; cantSplit?: boolean } = {}): string {
  const headerXml = opts.isHeader ? '<w:tblHeader/>' : '';
  const splitXml = opts.cantSplit !== false ? '<w:cantSplit/>' : '';
  return `<w:tr><w:trPr>${headerXml}${splitXml}</w:trPr>${cellsXml}</w:tr>`;
}

const NO_BORDER_XML = `
  <w:tblBorders>
    <w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>
    <w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>
    <w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>
    <w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>
    <w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>
    <w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/>
  </w:tblBorders>
`;

const TABLE_BORDER_XML = `
  <w:tblBorders>
    <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
    <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
    <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
    <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
    <w:insideH w:val="single" w:sz="4" w:space="0" w:color="64748B"/>
    <w:insideV w:val="single" w:sz="4" w:space="0" w:color="64748B"/>
  </w:tblBorders>
`;

const PORTRAIT_SECT_PR = `<w:sectPr>
  <w:footerReference w:type="default" r:id="rIdFooter1"/>
  <w:pgSz w:w="11906" w:h="16838"/>
  <w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="1134" w:header="450" w:footer="450" w:gutter="0"/>
</w:sectPr>`;

const LANDSCAPE_SECT_PR = `<w:sectPr>
  <w:footerReference w:type="default" r:id="rIdFooter1"/>
  <w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>
  <w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="400" w:footer="400" w:gutter="0"/>
</w:sectPr>`;

/**
 * Renders rich text containing optional Markdown tables as Word paragraphs + bordered tables.
 */
function buildDocxContentBlocks(
  rawText: string,
  opts: {
    prefixBold?: string;
    size?: number;
    italic?: boolean;
    align?: 'left' | 'both' | 'center';
    before?: number;
    after?: number;
    indentLeft?: number;
    keepNextFirst?: boolean;
    keepNextLast?: boolean;
  } = {}
): string[] {
  const blocks = parseMarkdownTableBlocks(rawText);
  const parts: string[] = [];
  const sz = opts.size ?? 22;

  if (blocks.length === 0 && opts.prefixBold) {
    parts.push(
      wPara(wRun(opts.prefixBold, { bold: true, size: sz }), {
        align: opts.align ?? 'left',
        before: opts.before ?? 80,
        after: opts.after ?? 30,
        keepNext: opts.keepNextFirst ?? opts.keepNextLast,
        keepLines: true,
        indentLeft: opts.indentLeft,
      })
    );
    return parts;
  }

  blocks.forEach((block, bi) => {
    const isFirst = bi === 0;
    const isLast = bi === blocks.length - 1;
    if (block.type === 'text') {
      const paragraphs = block.value.split('\n').filter((l) => l.trim().length > 0);
      paragraphs.forEach((line, li) => {
        const cleanedLine = cleanLatexForWord(line);
        const prefix = isFirst && li === 0 && opts.prefixBold ? wRun(opts.prefixBold, { bold: true, size: sz }) : '';
        parts.push(
          wPara(prefix + wRun(cleanedLine, { italic: opts.italic, size: sz }), {
            align: cleanedLine.length > 90 ? (opts.align ?? 'both') : 'left',
            before: isFirst && li === 0 ? (opts.before ?? 80) : 20,
            after: isLast && li === paragraphs.length - 1 ? (opts.after ?? 35) : 25,
            keepNext:
              (isFirst && li === 0 && opts.keepNextFirst) ||
              (isLast && li === paragraphs.length - 1 && opts.keepNextLast),
            keepLines: true,
            indentLeft: opts.indentLeft,
          })
        );
      });
    } else {
      const colW = Math.floor(5000 / Math.max(1, block.headers.length));
      const headerRow = wRow(
        block.headers.map((h, ci) =>
          wCell(h, { bold: true, bg: 'F1F5F9', width: colW, size: 19, align: ci === 0 ? 'left' : 'center', padTB: 45, padLR: 60 })
        ).join(''),
        { isHeader: true }
      );
      const dataRows = block.rows.map((row) =>
        wRow(
          row.map((cell, ci) =>
            wCell(cell, { width: colW, size: 19, align: ci === 0 ? 'left' : 'center', bold: ci === 0, padTB: 40, padLR: 60 })
          ).join('')
        )
      );
      parts.push(`
        <w:tbl>
          <w:tblPr>
            <w:tblW w:w="5000" w:type="pct"/>
            ${TABLE_BORDER_XML}
          </w:tblPr>
          ${headerRow}
          ${dataRows.join('\n')}
        </w:tbl>
      `);
      if (opts.keepNextLast) {
        parts.push(wPara('', { before: 10, after: 10, line: 120, keepNext: true }));
      } else {
        parts.push(wPara('', { before: 10, after: 20, line: 120 }));
      }
    }
  });

  return parts;
}

/**
 * Renders MC options (A/B/C/D) using MoET 4-column, 2-column, or 1-column auto layout.
 */
function buildDocxOptionsBlock(options: string[], keepWithPreviousStem: boolean): string {
  const cols = chooseOptionColumns(options);
  if (cols === 1) {
    return options
      .map((opt, oIdx) => {
        const letter = String.fromCharCode(65 + oIdx);
        const cleanOpt = cleanLatexForWord(stripOptionPrefix(opt));
        const isLast = oIdx === options.length - 1;
        return wPara(wRun(`${letter}. `, { bold: true, size: 22 }) + wRun(cleanOpt, { size: 22 }), {
          align: cleanOpt.length > 90 ? 'both' : 'left',
          before: 16,
          after: isLast ? 55 : 18,
          line: 256,
          indentLeft: 440,
          hanging: 240,
          keepNext: keepWithPreviousStem && !isLast,
          keepLines: true,
        });
      })
      .join('\n');
  }

  const colW = Math.floor(5000 / cols);
  const rowsXml: string[] = [];
  for (let i = 0; i < options.length; i += cols) {
    const cells: string[] = [];
    for (let c = 0; c < cols; c++) {
      const idx = i + c;
      if (idx < options.length) {
        const letter = String.fromCharCode(65 + idx);
        const cleanOpt = cleanLatexForWord(stripOptionPrefix(options[idx]));
        cells.push(`<w:tc>
          <w:tcPr>
            <w:tcW w:w="${colW}" w:type="pct"/>
            <w:tcMar><w:top w:w="22" w:type="dxa"/><w:bottom w:w="22" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tcMar>
            <w:vAlign w:val="top"/>
          </w:tcPr>
          ${wPara(wRun(`${letter}. `, { bold: true, size: 22 }) + wRun(cleanOpt, { size: 22 }), {
            align: 'left',
            before: 0,
            after: 0,
            line: 250,
            keepLines: true,
            keepNext: i + cols < options.length,
          })}
        </w:tc>`);
      } else {
        cells.push(`<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="pct"/></w:tcPr>${wPara('', { before: 0, after: 0 })}</w:tc>`);
      }
    }
    rowsXml.push(wRow(cells.join(''), { cantSplit: true }));
  }

  return `
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="5000" w:type="pct"/>
        ${NO_BORDER_XML}
      </w:tblPr>
      ${rowsXml.join('\n')}
    </w:tbl>
    ${wPara('', { before: 0, after: 30, line: 80 })}
  `;
}

function buildMatrixDocxTable(data: ExamMatrixData): string {
  const { rows, totalMC, totalTF, totalSA, summary, hasPart3 } = data;
  const trList: string[] = [];

  trList.push(
    wRow(
      `${wCell('TT', { bold: true, bg: 'E2E8F0', width: 220, vMerge: 'restart', size: 17 })}
       ${wCell('Chủ đề / Chương', { bold: true, bg: 'E2E8F0', width: 880, align: 'left', vMerge: 'restart', size: 17 })}
       ${wCell('Nội dung / đơn vị kiến thức', { bold: true, bg: 'E2E8F0', width: 1020, align: 'left', vMerge: 'restart', size: 17 })}
       ${wCell('Mức độ đánh giá', { bold: true, bg: 'CBD5E1', colSpan: hasPart3 ? 9 : 6, size: 17 })}
       ${wCell('Tổng số câu / ý', { bold: true, bg: 'DBEAFE', colSpan: 3, size: 17 })}
       ${wCell('Tỉ lệ %', { bold: true, bg: 'FEF3C7', width: 420, vMerge: 'restart', size: 17 })}`,
      { isHeader: true }
    )
  );

  trList.push(
    wRow(
      `${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('Nhiều lựa chọn (Phần I)', { bold: true, bg: 'F1F5F9', colSpan: 3, size: 16 })}
       ${wCell('Đúng - Sai (Phần II)', { bold: true, bg: 'F1F5F9', colSpan: 3, size: 16 })}
       ${hasPart3 ? wCell('Trả lời ngắn (Phần III)', { bold: true, bg: 'F1F5F9', colSpan: 3, size: 16 }) : ''}
       ${wCell('Biết', { bold: true, bg: 'DBEAFE', vMerge: 'restart', size: 16 })}
       ${wCell('Hiểu', { bold: true, bg: 'DBEAFE', vMerge: 'restart', size: 16 })}
       ${wCell('VD', { bold: true, bg: 'DBEAFE', vMerge: 'restart', size: 16 })}
       ${wCell('', { bg: 'FEF3C7', vMerge: 'continue' })}`,
      { isHeader: true }
    )
  );

  trList.push(
    wRow(
      `${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('Biết', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('Hiểu', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('VD', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('Biết', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('Hiểu', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('VD', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${
         hasPart3
           ? `${wCell('Biết', { bold: true, bg: 'F8FAFC', size: 16 })}
              ${wCell('Hiểu', { bold: true, bg: 'F8FAFC', size: 16 })}
              ${wCell('VD', { bold: true, bg: 'F8FAFC', size: 16 })}`
           : ''
       }
       ${wCell('', { bg: 'DBEAFE', vMerge: 'continue' })}
       ${wCell('', { bg: 'DBEAFE', vMerge: 'continue' })}
       ${wCell('', { bg: 'DBEAFE', vMerge: 'continue' })}
       ${wCell('', { bg: 'FEF3C7', vMerge: 'continue' })}`,
      { isHeader: true }
    )
  );

  rows.forEach((r) => {
    trList.push(
      wRow(
        `${wCell(String(r.stt), { bold: true, size: 16 })}
         ${wCell(r.chapterTitle, { align: 'left', bold: true, size: 16 })}
         ${wCell(r.knowledgeUnit, { align: 'left', size: 16 })}
         ${wCell(r.mcQuestions.know.join(', ') || '-', { size: 15 })}
         ${wCell(r.mcQuestions.understand.join(', ') || '-', { size: 15 })}
         ${wCell(r.mcQuestions.apply.join(', ') || '-', { size: 15 })}
         ${wCell(r.tfQuestions.know.join(', ') || '-', { size: 15 })}
         ${wCell(r.tfQuestions.understand.join(', ') || '-', { size: 15 })}
         ${wCell(r.tfQuestions.apply.join(', ') || '-', { size: 15 })}
         ${
           hasPart3
             ? `${wCell(r.saQuestions.know.join(', ') || '-', { size: 15 })}
                ${wCell(r.saQuestions.understand.join(', ') || '-', { size: 15 })}
                ${wCell(r.saQuestions.apply.join(', ') || '-', { size: 15 })}`
             : ''
         }
         ${wCell(String(r.totalKnow || '-'), { bold: true, bg: 'F8FAFC', size: 16 })}
         ${wCell(String(r.totalUnderstand || '-'), { bold: true, bg: 'F8FAFC', size: 16 })}
         ${wCell(String(r.totalApply || '-'), { bold: true, bg: 'F8FAFC', size: 16 })}
         ${wCell(`${Math.round((r.totalPoints / (summary.totalScore || 10)) * 100)}%`, { bold: true, bg: 'FFFBEB', size: 16 })}`
      )
    );
  });

  trList.push(
    wRow(
      `${wCell('Tổng số câu / ý hỏi', { bold: true, colSpan: 3, align: 'left', bg: 'E2E8F0', size: 16 })}
       ${wCell(String(totalMC.know), { bold: true, size: 16 })}
       ${wCell(String(totalMC.understand), { bold: true, size: 16 })}
       ${wCell(String(totalMC.apply), { bold: true, size: 16 })}
       ${wCell(String(totalTF.know), { bold: true, size: 16 })}
       ${wCell(String(totalTF.understand), { bold: true, size: 16 })}
       ${wCell(String(totalTF.apply), { bold: true, size: 16 })}
       ${
         hasPart3
           ? `${wCell(String(totalSA.know), { bold: true, size: 16 })}
              ${wCell(String(totalSA.understand), { bold: true, size: 16 })}
              ${wCell(String(totalSA.apply), { bold: true, size: 16 })}`
           : ''
       }
       ${wCell(String(summary.knowItems), { bold: true, bg: 'DBEAFE', size: 16 })}
       ${wCell(String(summary.understandItems), { bold: true, bg: 'DBEAFE', size: 16 })}
       ${wCell(String(summary.applyItems), { bold: true, bg: 'DBEAFE', size: 16 })}
       ${wCell('100%', { bold: true, bg: 'FEF3C7', size: 16 })}`
    )
  );

  trList.push(
    wRow(
      `${wCell('Tổng điểm từng phần', { bold: true, colSpan: 3, align: 'left', bg: 'F1F5F9', size: 16 })}
       ${wCell(`${formatViScore(totalMC.score, 2)} đ`, { bold: true, colSpan: 3, size: 16 })}
       ${wCell(`${formatViScore(totalTF.score, 2)} đ`, { bold: true, colSpan: 3, size: 16 })}
       ${hasPart3 ? wCell(`${formatViScore(totalSA.score, 2)} đ`, { bold: true, colSpan: 3, size: 16 }) : ''}
       ${wCell(`${formatViScore(summary.knowScore, 1)} đ`, { bold: true, bg: 'DBEAFE', size: 16 })}
       ${wCell(`${formatViScore(summary.understandScore, 1)} đ`, { bold: true, bg: 'DBEAFE', size: 16 })}
       ${wCell(`${formatViScore(summary.applyScore, 1)} đ`, { bold: true, bg: 'DBEAFE', size: 16 })}
       ${wCell(`${formatViScore(summary.totalScore, 1)} đ`, { bold: true, bg: 'FDE68A', size: 16 })}`
    )
  );

  trList.push(
    wRow(
      `${wCell('Tỉ lệ % theo mức độ', { bold: true, colSpan: 3, align: 'left', bg: 'E2E8F0', size: 16 })}
       ${wCell(`Biết: ${summary.knowPercent}%  |  Hiểu: ${summary.understandPercent}%  |  Vận dụng: ${summary.applyPercent}%`, { italic: true, colSpan: hasPart3 ? 9 : 6, align: 'left', size: 16 })}
       ${wCell(`${summary.knowPercent}%`, { bold: true, bg: 'BFDBFE', size: 16 })}
       ${wCell(`${summary.understandPercent}%`, { bold: true, bg: 'BFDBFE', size: 16 })}
       ${wCell(`${summary.applyPercent}%`, { bold: true, bg: 'BFDBFE', size: 16 })}
       ${wCell('100%', { bold: true, bg: 'FDE68A', size: 16 })}`
    )
  );

  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${TABLE_BORDER_XML}</w:tblPr>${trList.join('\n')}</w:tbl>`;
}

function buildSpecificationDocxTable(data: ExamMatrixData): string {
  const { rows, totalMC, totalTF, totalSA, summary, hasPart3 } = data;
  const trList: string[] = [];

  trList.push(
    wRow(
      `${wCell('TT', { bold: true, bg: 'E2E8F0', width: 200, vMerge: 'restart', size: 17 })}
       ${wCell('Chủ đề / Chương', { bold: true, bg: 'E2E8F0', width: 780, align: 'left', vMerge: 'restart', size: 17 })}
       ${wCell('Nội dung / đơn vị kiến thức', { bold: true, bg: 'E2E8F0', width: 900, align: 'left', vMerge: 'restart', size: 17 })}
       ${wCell('Yêu cầu cần đạt', { bold: true, bg: 'E2E8F0', width: 1750, align: 'left', vMerge: 'restart', size: 17 })}
       ${wCell('Số câu hỏi ở các mức độ nhận thức', { bold: true, bg: 'CBD5E1', colSpan: hasPart3 ? 9 : 6, size: 17 })}
       ${wCell('Tổng điểm', { bold: true, bg: 'FEF3C7', width: 420, vMerge: 'restart', size: 17 })}`,
      { isHeader: true }
    )
  );

  trList.push(
    wRow(
      `${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('Nhiều lựa chọn', { bold: true, bg: 'F1F5F9', colSpan: 3, size: 16 })}
       ${wCell('Đúng - Sai', { bold: true, bg: 'F1F5F9', colSpan: 3, size: 16 })}
       ${hasPart3 ? wCell('Trả lời ngắn', { bold: true, bg: 'F1F5F9', colSpan: 3, size: 16 }) : ''}
       ${wCell('', { bg: 'FEF3C7', vMerge: 'continue' })}`,
      { isHeader: true }
    )
  );

  trList.push(
    wRow(
      `${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('', { bg: 'E2E8F0', vMerge: 'continue' })}
       ${wCell('Biết', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('Hiểu', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('VD', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('Biết', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('Hiểu', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${wCell('VD', { bold: true, bg: 'F8FAFC', size: 16 })}
       ${
         hasPart3
           ? `${wCell('Biết', { bold: true, bg: 'F8FAFC', size: 16 })}
              ${wCell('Hiểu', { bold: true, bg: 'F8FAFC', size: 16 })}
              ${wCell('VD', { bold: true, bg: 'F8FAFC', size: 16 })}`
           : ''
       }
       ${wCell('', { bg: 'FEF3C7', vMerge: 'continue' })}`,
      { isHeader: true }
    )
  );

  rows.forEach((r) => {
    const reqParts: string[] = [];
    if (r.requirements.know.length > 0) reqParts.push('Nhận biết: ' + r.requirements.know.join(' '));
    if (r.requirements.understand.length > 0) reqParts.push('Thông hiểu: ' + r.requirements.understand.join(' '));
    if (r.requirements.apply.length > 0) reqParts.push('Vận dụng: ' + r.requirements.apply.join(' '));
    const reqText = reqParts.join(' | ');

    trList.push(
      wRow(
        `${wCell(String(r.stt), { bold: true, size: 16 })}
         ${wCell(r.chapterTitle, { align: 'left', bold: true, size: 16 })}
         ${wCell(r.knowledgeUnit, { align: 'left', size: 16 })}
         ${wCell(reqText, { align: 'left', size: 15 })}
         ${wCell(r.mcQuestions.know.join(', ') || '-', { size: 15 })}
         ${wCell(r.mcQuestions.understand.join(', ') || '-', { size: 15 })}
         ${wCell(r.mcQuestions.apply.join(', ') || '-', { size: 15 })}
         ${wCell(r.tfQuestions.know.join(', ') || '-', { size: 15 })}
         ${wCell(r.tfQuestions.understand.join(', ') || '-', { size: 15 })}
         ${wCell(r.tfQuestions.apply.join(', ') || '-', { size: 15 })}
         ${
           hasPart3
             ? `${wCell(r.saQuestions.know.join(', ') || '-', { size: 15 })}
                ${wCell(r.saQuestions.understand.join(', ') || '-', { size: 15 })}
                ${wCell(r.saQuestions.apply.join(', ') || '-', { size: 15 })}`
             : ''
         }
         ${wCell(`${formatViScore(r.totalPoints, 2)} đ`, { bold: true, bg: 'FFFBEB', size: 16 })}`
      )
    );
  });

  trList.push(
    wRow(
      `${wCell('TỔNG CỘNG SỐ CÂU HỎI VÀ Ý ĐÁNH GIÁ', { bold: true, colSpan: 4, align: 'left', bg: 'E2E8F0', size: 16 })}
       ${wCell(String(totalMC.know), { bold: true, size: 16 })}
       ${wCell(String(totalMC.understand), { bold: true, size: 16 })}
       ${wCell(String(totalMC.apply), { bold: true, size: 16 })}
       ${wCell(String(totalTF.know), { bold: true, size: 16 })}
       ${wCell(String(totalTF.understand), { bold: true, size: 16 })}
       ${wCell(String(totalTF.apply), { bold: true, size: 16 })}
       ${
         hasPart3
           ? `${wCell(String(totalSA.know), { bold: true, size: 16 })}
              ${wCell(String(totalSA.understand), { bold: true, size: 16 })}
              ${wCell(String(totalSA.apply), { bold: true, size: 16 })}`
           : ''
       }
       ${wCell(`${formatViScore(summary.totalScore, 1)} đ`, { bold: true, bg: 'FDE68A', size: 16 })}`
    )
  );

  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${TABLE_BORDER_XML}</w:tblPr>${trList.join('\n')}</w:tbl>`;
}

/**
 * Generates and downloads a well-formatted MoET-standard Microsoft Word (.docx) exam paper:
 * - Portrait A4 for Exam + Answer Key tables + Detailed Explanations
 * - Landscape A4 for Ma trận & Bản đặc tả (CV 7991)
 * - Smart 4/2/1-column MC option grids, inline bordered tables, keepNext/cantSplit, and auto page numbering footer.
 */
export async function exportExamToDocx(
  exam: Exam,
  subjectName: string = 'TIN HỌC',
  options: ExportOptions = {}
): Promise<void> {
  const {
    includeAnswers = true,
    includeExplanations = true,
    includeMatrix = true,
    includeSpecification = true,
    schoolName = 'ÔN TỐT NGHIỆP - THPT TỊNH BIÊN',
    examCode = exam.code || '201',
  } = options;

  const mcQuestions = (exam.questions || []).filter((q) => q.type === 'multiple_choice');
  const tfQuestions = (exam.questions || []).filter((q) => q.type === 'true_false');
  const saQuestions = (exam.questions || []).filter((q) => q.type === 'short_answer');

  const bodyParts: string[] = [];

  // 1. Official 2-column MoET Header
  bodyParts.push(`
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="5000" w:type="pct"/>
        ${NO_BORDER_XML}
      </w:tblPr>
      ${wRow(
        `<w:tc>
          <w:tcPr><w:tcW w:w="2300" w:type="pct"/><w:vAlign w:val="top"/></w:tcPr>
          ${wPara(wRun(schoolName.toUpperCase(), { bold: true, size: 21 }), { align: 'center', before: 10, after: 15, line: 230 })}
          ${wPara(wRun('ĐỀ THI CHÍNH THỨC', { bold: true, size: 22, underline: true }), { align: 'center', before: 10, after: 15, line: 230 })}
          ${wPara(wRun(`(Đề thi gồm ${(exam.questions || []).length} câu)`, { italic: true, size: 19 }), { align: 'center', before: 10, after: 20, line: 220 })}
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="2700" w:type="pct"/><w:vAlign w:val="top"/></w:tcPr>
          ${wPara(wRun('KÌ THI TỐT NGHIỆP TRUNG HỌC PHỔ THÔNG NĂM 2025', { bold: true, size: 21 }), { align: 'center', before: 10, after: 15, line: 230 })}
          ${wPara(wRun(`Môn thi: ${subjectName.toUpperCase()}`, { bold: true, size: 23 }), { align: 'center', before: 10, after: 15, line: 230 })}
          ${wPara(wRun(`Thời gian làm bài: ${exam.durationMinutes || 50} phút, không kể thời gian phát đề`, { italic: true, size: 19 }), { align: 'center', before: 10, after: 20, line: 220 })}
        </w:tc>`
      )}
    </w:tbl>
  `);

  // Exam title + created date
  if (exam.title && exam.title.trim()) {
    bodyParts.push(
      wPara(wRun(exam.title.trim().toUpperCase(), { bold: true, size: 24 }), {
        align: 'center',
        before: 70,
        after: 15,
        line: 250,
      })
    );
  }
  if (exam.createdAt) {
    const formattedCreatedAt = formatExamCreatedAt(exam.createdAt);
    if (formattedCreatedAt) {
      bodyParts.push(
        wPara(wRun(`(Ngày tạo đề: ${formattedCreatedAt})`, { italic: true, size: 18, color: '475569' }), {
          align: 'center',
          before: 0,
          after: 40,
          line: 220,
        })
      );
    }
  }

  // Candidate Info + Boxed Mã đề
  bodyParts.push(`
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="5000" w:type="pct"/>
        ${NO_BORDER_XML}
      </w:tblPr>
      ${wRow(
        `<w:tc>
          <w:tcPr><w:tcW w:w="3750" w:type="pct"/><w:vAlign w:val="center"/></w:tcPr>
          ${wPara(wRun('Họ, tên thí sinh: ', { bold: true, size: 22 }) + wRun('......................................................................', { size: 22 }), { before: 20, after: 25, line: 240 })}
          ${wPara(wRun('Số báo danh: ', { bold: true, size: 22 }) + wRun('............................................................................', { size: 22 }), { before: 10, after: 20, line: 240 })}
        </w:tc>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="1250" w:type="pct"/>
            <w:tcBorders>
              <w:top w:val="single" w:sz="10" w:space="0" w:color="0F172A"/>
              <w:left w:val="single" w:sz="10" w:space="0" w:color="0F172A"/>
              <w:bottom w:val="single" w:sz="10" w:space="0" w:color="0F172A"/>
              <w:right w:val="single" w:sz="10" w:space="0" w:color="0F172A"/>
            </w:tcBorders>
            <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
            <w:vAlign w:val="center"/>
          </w:tcPr>
          ${wPara(wRun(`Mã đề: ${examCode}`, { bold: true, size: 23 }), { align: 'center', before: 50, after: 50, line: 240 })}
        </w:tc>`
      )}
    </w:tbl>
  `);
  bodyParts.push(wPara('', { before: 20, after: 50, line: 100, bottomBorder: '0F172A' }));

  // Reading Passage if present
  if (exam.passage) {
    bodyParts.push(
      wPara(wRun('NGỮ LIỆU ĐỌC HIỂU:', { bold: true, size: 22 }), { before: 80, after: 30, keepNext: true }),
      ...buildDocxContentBlocks(exam.passage, { size: 21, italic: true, align: 'both', before: 20, after: 90, indentLeft: 200 })
    );
  }

  // --- PHẦN I: TRẮC NGHIỆM NHIỀU LỰA CHỌN ---
  if (mcQuestions.length > 0) {
    bodyParts.push(
      wPara(
        wRun(`PHẦN I. Thí sinh trả lời từ câu 1 đến câu ${mcQuestions.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`, {
          bold: true,
          size: 22,
        }),
        { before: 120, after: 20, keepNext: true, line: 256 }
      ),
      wPara(
        wRun(`(Mỗi câu trả lời đúng thí sinh được 0,25 điểm - Tổng ${formatViNumber(mcQuestions.length * 0.25)} điểm)`, {
          italic: true,
          size: 20,
          color: '334155',
        }),
        { before: 0, after: 60, keepNext: true, line: 230 }
      )
    );

    mcQuestions.forEach((q, idx) => {
      const hasOpts = q.options && q.options.length > 0;
      bodyParts.push(
        ...buildDocxContentBlocks(q.content, {
          prefixBold: `Câu ${idx + 1}. `,
          size: 22,
          align: 'both',
          before: 65,
          after: hasOpts ? 25 : 55,
          keepNextFirst: true,
          keepNextLast: Boolean(hasOpts),
        })
      );
      if (hasOpts) {
        bodyParts.push(buildDocxOptionsBlock(q.options!, true));
      }
    });
  }

  // --- PHẦN II: TRẮC NGHIỆM ĐÚNG / SAI ---
  if (tfQuestions.length > 0) {
    bodyParts.push(
      wPara(
        wRun(
          `PHẦN II. Thí sinh trả lời từ câu 1 đến câu ${tfQuestions.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`,
          { bold: true, size: 22 }
        ),
        { before: 160, after: 20, keepNext: true, line: 256 }
      ),
      wPara(
        wRun(
          `(01 ý: 0,10đ | 02 ý: 0,25đ | 03 ý: 0,50đ | 04 ý: 1,00đ - Tổng ${formatViNumber(tfQuestions.length * 1.0)} điểm)`,
          { italic: true, size: 20, color: '334155' }
        ),
        { before: 0, after: 60, keepNext: true, line: 230 }
      )
    );

    tfQuestions.forEach((q, idx) => {
      const hasSubs = q.subQuestions && q.subQuestions.length > 0;
      bodyParts.push(
        ...buildDocxContentBlocks(q.content, {
          prefixBold: `Câu ${idx + 1}. `,
          size: 22,
          align: 'both',
          before: 75,
          after: hasSubs ? 25 : 55,
          keepNextFirst: true,
          keepNextLast: Boolean(hasSubs),
        })
      );
      if (hasSubs) {
        q.subQuestions!.forEach((sq, sIdx) => {
          const isLast = sIdx === q.subQuestions!.length - 1;
          bodyParts.push(
            wPara(
              wRun(`${sq.label}) `, { bold: true, size: 22 }) + wRun(cleanLatexForWord(sq.content), { size: 22 }),
              {
                align: 'both',
                before: 18,
                after: isLast ? 55 : 20,
                line: 256,
                indentLeft: 440,
                hanging: 220,
                keepLines: true,
                keepNext: !isLast,
              }
            )
          );
        });
      }
    });
  }

  // --- PHẦN III: TRẢ LỜI NGẮN ---
  if (saQuestions.length > 0) {
    bodyParts.push(
      wPara(
        wRun(`PHẦN III. Thí sinh trả lời từ câu 1 đến câu ${saQuestions.length}. Điền kết quả vào ô tương ứng.`, {
          bold: true,
          size: 22,
        }),
        { before: 160, after: 20, keepNext: true, line: 256 }
      ),
      wPara(
        wRun(`(Mỗi câu trả lời đúng thí sinh được 0,50 điểm - Tổng ${formatViNumber(saQuestions.length * 0.5)} điểm)`, {
          italic: true,
          size: 20,
          color: '334155',
        }),
        { before: 0, after: 60, keepNext: true, line: 230 }
      )
    );
    saQuestions.forEach((q, idx) => {
      bodyParts.push(
        ...buildDocxContentBlocks(q.content, {
          prefixBold: `Câu ${idx + 1}. `,
          size: 22,
          align: 'both',
          before: 65,
          after: 40,
          keepNextFirst: true,
        })
      );
    });
  }

  // Exam End Footer
  bodyParts.push(
    wPara(wRun('———————— HẾT ————————', { bold: true, size: 22 }), {
      align: 'center',
      before: 180,
      after: 30,
      keepNext: true,
    }),
    wPara(
      wRun('Thí sinh không được sử dụng tài liệu. Giám thị không giải thích gì thêm.', {
        italic: true,
        size: 19,
        color: '334155',
      }),
      { align: 'center', before: 0, after: 100 }
    )
  );

  // --- BẢNG ĐÁP ÁN & HƯỚNG DẪN GIẢI CHI TIẾT (NEW PORTRAIT PAGE) ---
  if (includeAnswers) {
    bodyParts.push(
      wPara(wRun('BẢNG ĐÁP ÁN & HƯỚNG DẪN CHẤM', { bold: true, size: 25 }), {
        align: 'center',
        before: 80,
        after: 20,
        pageBreakBefore: true,
        keepNext: true,
      }),
      wPara(
        wRun(`(Môn: ${subjectName.toUpperCase()} — Mã đề: ${examCode} — Thang điểm: 10,0)`, {
          italic: true,
          size: 20,
          color: '334155',
        }),
        { align: 'center', before: 0, after: 120, keepNext: true }
      )
    );

    // Phần I bordered 10-column grid
    if (mcQuestions.length > 0) {
      bodyParts.push(
        wPara(wRun('PHẦN I. Trắc nghiệm nhiều phương án lựa chọn (0,25 điểm / câu)', { bold: true, size: 22 }), {
          before: 80,
          after: 50,
          keepNext: true,
        })
      );
      const perRow = 10;
      const colW = Math.floor(5000 / perRow);
      const gridRows: string[] = [];
      for (let start = 0; start < mcQuestions.length; start += perRow) {
        const qCells: string[] = [];
        const aCells: string[] = [];
        for (let i = 0; i < perRow; i++) {
          const idx = start + i;
          if (idx < mcQuestions.length) {
            const ans =
              typeof mcQuestions[idx].correctAnswer === 'number' &&
              mcQuestions[idx].correctAnswer >= 0 &&
              mcQuestions[idx].correctAnswer <= 3
                ? String.fromCharCode(65 + mcQuestions[idx].correctAnswer)
                : '-';
            qCells.push(wCell(String(idx + 1), { bold: true, bg: 'F1F5F9', width: colW, size: 19, padTB: 36, padLR: 30 }));
            aCells.push(wCell(ans, { bold: true, color: '1D4ED8', width: colW, size: 20, padTB: 40, padLR: 30 }));
          } else {
            qCells.push(wCell('', { bg: 'F8FAFC', width: colW, size: 19, padTB: 36, padLR: 30 }));
            aCells.push(wCell('', { width: colW, size: 19, padTB: 40, padLR: 30 }));
          }
        }
        gridRows.push(wRow(qCells.join('')), wRow(aCells.join('')));
      }
      bodyParts.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${TABLE_BORDER_XML}</w:tblPr>${gridRows.join('\n')}</w:tbl>`);
      bodyParts.push(wPara('', { before: 10, after: 50, line: 100 }));
    }

    // Phần II bordered table (Câu | a | b | c | d)
    if (tfQuestions.length > 0) {
      bodyParts.push(
        wPara(wRun('PHẦN II. Trắc nghiệm Đúng / Sai (1 ý: 0,1đ | 2 ý: 0,25đ | 3 ý: 0,5đ | 4 ý: 1,0đ)', { bold: true, size: 22 }), {
          before: 80,
          after: 50,
          keepNext: true,
        })
      );
      const tfRows: string[] = [
        wRow(
          `${wCell('Câu', { bold: true, bg: 'F1F5F9', width: 1000, size: 19 })}
           ${wCell('Ý a)', { bold: true, bg: 'F1F5F9', width: 1000, size: 19 })}
           ${wCell('Ý b)', { bold: true, bg: 'F1F5F9', width: 1000, size: 19 })}
           ${wCell('Ý c)', { bold: true, bg: 'F1F5F9', width: 1000, size: 19 })}
           ${wCell('Ý d)', { bold: true, bg: 'F1F5F9', width: 1000, size: 19 })}`,
          { isHeader: true }
        ),
      ];
      tfQuestions.forEach((q, idx) => {
        const subs = q.subQuestions || [];
        tfRows.push(
          wRow(
            `${wCell(`Câu ${idx + 1}`, { bold: true, width: 1000, size: 19 })}
             ${['a', 'b', 'c', 'd']
               .map((lbl, li) => {
                 const found = subs.find((s) => String(s.label).toLowerCase() === lbl) || subs[li];
                 const txt = found ? (found.isCorrect ? 'Đúng' : 'Sai') : '-';
                 const clr = found ? (found.isCorrect ? '047857' : 'B91C1C') : '64748B';
                 return wCell(txt, { bold: true, color: clr, width: 1000, size: 19 });
               })
               .join('')}`
          )
        );
      });
      bodyParts.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${TABLE_BORDER_XML}</w:tblPr>${tfRows.join('\n')}</w:tbl>`);
      bodyParts.push(wPara('', { before: 10, after: 50, line: 100 }));
    }

    // Phần III bordered grid
    if (saQuestions.length > 0) {
      bodyParts.push(
        wPara(wRun('PHẦN III. Câu hỏi trả lời ngắn (0,50 điểm / câu)', { bold: true, size: 22 }), {
          before: 80,
          after: 50,
          keepNext: true,
        })
      );
      const saCols = Math.min(6, saQuestions.length);
      const colW = Math.floor(5000 / saCols);
      const saRows: string[] = [];
      for (let start = 0; start < saQuestions.length; start += saCols) {
        const qCells: string[] = [];
        const aCells: string[] = [];
        for (let i = 0; i < saCols; i++) {
          const idx = start + i;
          if (idx < saQuestions.length) {
            qCells.push(wCell(`Câu ${idx + 1}`, { bold: true, bg: 'F1F5F9', width: colW, size: 19 }));
            aCells.push(wCell(String(saQuestions[idx].correctAnswer ?? '-'), { bold: true, color: '1D4ED8', width: colW, size: 19 }));
          } else {
            qCells.push(wCell('', { bg: 'F8FAFC', width: colW, size: 19 }));
            aCells.push(wCell('', { width: colW, size: 19 }));
          }
        }
        saRows.push(wRow(qCells.join('')), wRow(aCells.join('')));
      }
      bodyParts.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${TABLE_BORDER_XML}</w:tblPr>${saRows.join('\n')}</w:tbl>`);
      bodyParts.push(wPara('', { before: 10, after: 50, line: 100 }));
    }

    // Detailed explanations
    if (includeExplanations && (exam.questions || []).some((q) => hasQuestionExplanation(q))) {
      bodyParts.push(
        wPara(wRun('HƯỚNG DẪN GIẢI CHI TIẾT', { bold: true, size: 22 }), {
          before: 120,
          after: 50,
          keepNext: true,
          bottomBorder: '94A3B8',
        })
      );
      (exam.questions || []).forEach((q, idx) => {
        if (!hasQuestionExplanation(q)) return;
        const prefix = `Câu ${idx + 1}${q.topic ? ` (${q.topic})` : ''}: `;
        if ((q.explanation || '').trim()) {
          bodyParts.push(
            ...buildDocxContentBlocks(q.explanation!, {
              prefixBold: prefix,
              size: 20,
              align: 'both',
              before: 40,
              after: q.type === 'true_false' && (q.subQuestions || []).length > 0 ? 15 : 35,
            })
          );
        } else {
          bodyParts.push(
            wPara(wRun(`${prefix}Giải thích từng nhận định Đúng / Sai:`, { bold: true, size: 20 }), {
              align: 'left',
              before: 40,
              after: 15,
              keepNext: true,
            })
          );
        }
        if (q.type === 'true_false' && Array.isArray(q.subQuestions) && q.subQuestions.length > 0) {
          q.subQuestions.forEach((sq, sqIdx) => {
            const isTrue = Boolean(sq.isCorrect);
            const lbl = (sq.label || String.fromCharCode(97 + sqIdx)).toLowerCase();
            const reasonText = cleanSubExplanationForExport(sq.explanation, isTrue);
            const reasonLabel = isTrue ? 'Vì sao đúng' : 'Vì sao sai';
            bodyParts.push(
              ...buildDocxContentBlocks(reasonText, {
                prefixBold: `• Ý ${lbl}) ${isTrue ? 'ĐÚNG' : 'SAI'} — ${reasonLabel}: `,
                size: 19,
                align: 'both',
                indentLeft: 280,
                before: 12,
                after: sqIdx === q.subQuestions!.length - 1 ? 35 : 12,
              })
            );
          });
        }
      });
    }
  }

  // --- LANDSCAPE SECTION: MA TRẬN & BẢN ĐẶC TẢ (CV 7991) ---
  const hasLandscapeSection = includeMatrix || includeSpecification;
  if (hasLandscapeSection) {
    // Close Portrait section via a paragraph-level sectPr so Ma trận & Bản đặc tả open cleanly on Landscape A4!
    bodyParts.push(`<w:p><w:pPr>${PORTRAIT_SECT_PR}</w:pPr></w:p>`);

    const matrixData = generateExamMatrixAndSpecification(exam);

    if (includeMatrix) {
      bodyParts.push(
        wPara(wRun('1. MA TRẬN ĐỀ KIỂM TRA ĐỊNH KÌ', { bold: true, size: 25 }), {
          align: 'center',
          before: 40,
          after: 20,
          keepNext: true,
        }),
        wPara(
          wRun(
            `(Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GDĐT — Môn: ${subjectName.toUpperCase()} — Mã đề: ${examCode})`,
            { italic: true, size: 19, color: '334155' }
          ),
          { align: 'center', before: 0, after: 90, keepNext: true }
        ),
        buildMatrixDocxTable(matrixData),
        wPara(
          wRun(
            `* Ghi chú: MC(x) là câu trắc nghiệm nhiều lựa chọn; Câu y (ya, yb, yc, yd) là câu Đúng - Sai; TLN(z) là câu trả lời ngắn. Tỉ lệ: Nhận biết ${matrixData.summary.knowPercent}% - Thông hiểu ${matrixData.summary.understandPercent}% - Vận dụng ${matrixData.summary.applyPercent}%.`,
            { italic: true, size: 18, color: '475569' }
          ),
          { before: 60, after: 80 }
        )
      );
    }

    if (includeSpecification) {
      bodyParts.push(
        wPara(wRun('2. BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KÌ', { bold: true, size: 25 }), {
          align: 'center',
          before: 40,
          after: 20,
          pageBreakBefore: includeMatrix,
          keepNext: true,
        }),
        wPara(
          wRun(
            `(Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GDĐT — Môn: ${subjectName.toUpperCase()} — Thời gian làm bài: ${exam.durationMinutes || 50} phút)`,
            { italic: true, size: 19, color: '334155' }
          ),
          { align: 'center', before: 0, after: 90, keepNext: true }
        ),
        buildSpecificationDocxTable(matrixData),
        wPara(
          wRun(
            `Tổng cộng: ${matrixData.summary.totalItems} câu hỏi và ý đánh giá. Tổng điểm: ${formatViScore(matrixData.summary.totalScore, 1)} điểm. Tỉ lệ điểm: Biết ${matrixData.summary.knowPercent}% - Hiểu ${matrixData.summary.understandPercent}% - Vận dụng ${matrixData.summary.applyPercent}%.`,
            { italic: true, size: 18, color: '475569' }
          ),
          { before: 60, after: 60 }
        )
      );
    }
  }

  const finalSectPr = hasLandscapeSection ? LANDSCAPE_SECT_PR : PORTRAIT_SECT_PR;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyParts.join('\n')}
    ${finalSectPr}
  </w:body>
</w:document>`;

  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  ${wPara(
    wRun(`Mã đề ${examCode}   |   Trang `, { size: 18, color: '64748B' }) +
      wField('PAGE', 18, '64748B') +
      wRun(' / ', { size: 18, color: '64748B' }) +
      wField('NUMPAGES', 18, '64748B'),
    { align: 'center', before: 30, after: 0, line: 220 }
  )}
</w:ftr>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`;

  const zipBytes = buildZipArchive([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'word/_rels/document.xml.rels', content: documentRelsXml },
    { name: 'word/footer1.xml', content: footerXml },
    { name: 'word/document.xml', content: documentXml },
  ]);

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([zipBytes as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const cleanTitle = (exam.title || 'De_thi')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBlobDownload(blob, `${cleanTitle}_Ma${examCode}.docx`);
  }
}

// ============================================================================
// PDF HELPERS — RELIABLE BLOB DOWNLOAD, BLANK DETECTION, PAGINATED A4 LAYOUT
// ============================================================================
function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function savePdfReliably(pdf: any, filename: string): void {
  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  try {
    const blob = pdf.output('blob') as Blob;
    if (blob && blob.size > 0) {
      triggerBlobDownload(blob, cleanFilename);
      return;
    }
  } catch {
    // Fallback to jsPDF built-in save
  }
  pdf.save(cleanFilename);
}

function isCanvasBlank(canvas: HTMLCanvasElement): boolean {
  if (!canvas || canvas.width < 10 || canvas.height < 10) return true;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return true;
    const sampleW = Math.min(canvas.width, 320);
    const sampleH = Math.min(canvas.height, 400);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let nonWhite = 0;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a > 20 && (r < 245 || g < 245 || b < 245)) {
        nonWhite++;
        if (nonWhite >= 8) return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function captureElementToCanvas(element: HTMLElement, toCanvasFn: any): Promise<HTMLCanvasElement> {
  const captureStyle: Partial<CSSStyleDeclaration> = {
    position: 'static',
    left: '0',
    top: '0',
    opacity: '1',
    margin: '0',
    transform: 'none',
  };
  try {
    const c = await toCanvasFn(element, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
      style: captureStyle,
    });
    if (!isCanvasBlank(c)) return c;
    throw new Error('BLANK_CANVAS');
  } catch {
    const c = await toCanvasFn(element, {
      pixelRatio: 1.5,
      backgroundColor: '#ffffff',
      skipFonts: true,
      style: captureStyle,
    });
    if (isCanvasBlank(c)) throw new Error('BLANK_CANVAS_RETRY');
    return c;
  }
}

interface PdfBlock {
  html: string;
  keepWithNext?: boolean;
  pageBreakBefore?: boolean;
}

function buildMatrixHtml(data: ExamMatrixData): string {
  const { rows, totalMC, totalTF, totalSA, summary, hasPart3 } = data;
  const thStyle =
    'border:1px solid #334155;padding:4px 5px;background:#e2e8f0;font-weight:700;text-align:center;font-size:10px;line-height:1.25;vertical-align:middle;';
  const tdStyle =
    'border:1px solid #64748b;padding:3.5px 4px;text-align:center;font-size:9.5px;line-height:1.25;vertical-align:middle;';
  const tdLeft =
    'border:1px solid #64748b;padding:3.5px 6px;text-align:left;font-size:9.5px;line-height:1.25;vertical-align:middle;';

  const bodyRows = rows
    .map(
      (r) => `<tr>
        <td style="${tdStyle}font-weight:700;">${r.stt}</td>
        <td style="${tdLeft}font-weight:700;">${escapeHtml(r.chapterTitle)}</td>
        <td style="${tdLeft}">${escapeHtml(r.knowledgeUnit)}</td>
        <td style="${tdStyle}">${escapeHtml(r.mcQuestions.know.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.mcQuestions.understand.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.mcQuestions.apply.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.tfQuestions.know.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.tfQuestions.understand.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.tfQuestions.apply.join(', ') || '-')}</td>
        ${
          hasPart3
            ? `<td style="${tdStyle}">${escapeHtml(r.saQuestions.know.join(', ') || '-')}</td>
               <td style="${tdStyle}">${escapeHtml(r.saQuestions.understand.join(', ') || '-')}</td>
               <td style="${tdStyle}">${escapeHtml(r.saQuestions.apply.join(', ') || '-')}</td>`
            : ''
        }
        <td style="${tdStyle}background:#f8fafc;font-weight:700;">${r.totalKnow || '-'}</td>
        <td style="${tdStyle}background:#f8fafc;font-weight:700;">${r.totalUnderstand || '-'}</td>
        <td style="${tdStyle}background:#f8fafc;font-weight:700;">${r.totalApply || '-'}</td>
        <td style="${tdStyle}background:#fffbeb;font-weight:700;">${Math.round((r.totalPoints / (summary.totalScore || 10)) * 100)}%</td>
      </tr>`
    )
    .join('');

  return `<table style="width:100%;border-collapse:collapse;color:#0f172a;font-family:'Times New Roman',serif;">
    <thead>
      <tr>
        <th rowspan="3" style="${thStyle}width:28px;">TT</th>
        <th rowspan="3" style="${thStyle}text-align:left;width:15%;">Chủ đề / Chương</th>
        <th rowspan="3" style="${thStyle}text-align:left;width:18%;">Nội dung / đơn vị kiến thức</th>
        <th colspan="${hasPart3 ? 9 : 6}" style="${thStyle}background:#cbd5e1;">Mức độ đánh giá</th>
        <th colspan="3" style="${thStyle}background:#dbeafe;">Tổng số câu / ý</th>
        <th rowspan="3" style="${thStyle}background:#fef3c7;width:48px;">Tỉ lệ %</th>
      </tr>
      <tr>
        <th colspan="3" style="${thStyle}background:#f1f5f9;">Nhiều lựa chọn (Phần I)</th>
        <th colspan="3" style="${thStyle}background:#f1f5f9;">Đúng - Sai (Phần II)</th>
        ${hasPart3 ? `<th colspan="3" style="${thStyle}background:#f1f5f9;">Trả lời ngắn (Phần III)</th>` : ''}
        <th rowspan="2" style="${thStyle}background:#dbeafe;">Biết</th>
        <th rowspan="2" style="${thStyle}background:#dbeafe;">Hiểu</th>
        <th rowspan="2" style="${thStyle}background:#dbeafe;">VD</th>
      </tr>
      <tr>
        <th style="${thStyle}background:#f8fafc;">Biết</th><th style="${thStyle}background:#f8fafc;">Hiểu</th><th style="${thStyle}background:#f8fafc;">VD</th>
        <th style="${thStyle}background:#f8fafc;">Biết</th><th style="${thStyle}background:#f8fafc;">Hiểu</th><th style="${thStyle}background:#f8fafc;">VD</th>
        ${hasPart3 ? `<th style="${thStyle}background:#f8fafc;">Biết</th><th style="${thStyle}background:#f8fafc;">Hiểu</th><th style="${thStyle}background:#f8fafc;">VD</th>` : ''}
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
      <tr style="font-weight:700;">
        <td colspan="3" style="${tdLeft}background:#e2e8f0;font-weight:700;">Tổng số câu / ý hỏi</td>
        <td style="${tdStyle}">${totalMC.know}</td><td style="${tdStyle}">${totalMC.understand}</td><td style="${tdStyle}">${totalMC.apply}</td>
        <td style="${tdStyle}">${totalTF.know}</td><td style="${tdStyle}">${totalTF.understand}</td><td style="${tdStyle}">${totalTF.apply}</td>
        ${hasPart3 ? `<td style="${tdStyle}">${totalSA.know}</td><td style="${tdStyle}">${totalSA.understand}</td><td style="${tdStyle}">${totalSA.apply}</td>` : ''}
        <td style="${tdStyle}background:#dbeafe;">${summary.knowItems}</td>
        <td style="${tdStyle}background:#dbeafe;">${summary.understandItems}</td>
        <td style="${tdStyle}background:#dbeafe;">${summary.applyItems}</td>
        <td style="${tdStyle}background:#fef3c7;">100%</td>
      </tr>
      <tr style="font-weight:700;">
        <td colspan="3" style="${tdLeft}background:#f1f5f9;font-weight:700;">Tổng điểm từng phần</td>
        <td colspan="3" style="${tdStyle}">${formatViScore(totalMC.score, 2)} đ</td>
        <td colspan="3" style="${tdStyle}">${formatViScore(totalTF.score, 2)} đ</td>
        ${hasPart3 ? `<td colspan="3" style="${tdStyle}">${formatViScore(totalSA.score, 2)} đ</td>` : ''}
        <td style="${tdStyle}background:#dbeafe;">${formatViScore(summary.knowScore, 1)} đ</td>
        <td style="${tdStyle}background:#dbeafe;">${formatViScore(summary.understandScore, 1)} đ</td>
        <td style="${tdStyle}background:#dbeafe;">${formatViScore(summary.applyScore, 1)} đ</td>
        <td style="${tdStyle}background:#fde68a;">${formatViScore(summary.totalScore, 1)} đ</td>
      </tr>
      <tr style="font-weight:700;">
        <td colspan="3" style="${tdLeft}background:#e2e8f0;font-weight:700;">Tỉ lệ % theo mức độ</td>
        <td colspan="${hasPart3 ? 9 : 6}" style="${tdLeft}font-style:italic;">Biết: ${summary.knowPercent}% &nbsp;|&nbsp; Hiểu: ${summary.understandPercent}% &nbsp;|&nbsp; Vận dụng: ${summary.applyPercent}%</td>
        <td style="${tdStyle}background:#bfdbfe;">${summary.knowPercent}%</td>
        <td style="${tdStyle}background:#bfdbfe;">${summary.understandPercent}%</td>
        <td style="${tdStyle}background:#bfdbfe;">${summary.applyPercent}%</td>
        <td style="${tdStyle}background:#fde68a;">100%</td>
      </tr>
    </tbody>
  </table>`;
}

function buildSpecificationHtml(data: ExamMatrixData): string {
  const { rows, totalMC, totalTF, totalSA, summary, hasPart3 } = data;
  const thStyle =
    'border:1px solid #334155;padding:4px 5px;background:#e2e8f0;font-weight:700;text-align:center;font-size:10px;line-height:1.25;vertical-align:middle;';
  const tdStyle =
    'border:1px solid #64748b;padding:3.5px 4px;text-align:center;font-size:9px;line-height:1.25;vertical-align:middle;';
  const tdLeft =
    'border:1px solid #64748b;padding:3.5px 5px;text-align:left;font-size:9px;line-height:1.25;vertical-align:middle;';

  const bodyRows = rows
    .map((r) => {
      const reqs: string[] = [];
      if (r.requirements.know.length > 0) reqs.push(`<strong>Biết:</strong> ${escapeHtml(r.requirements.know.join(' '))}`);
      if (r.requirements.understand.length > 0) reqs.push(`<strong>Hiểu:</strong> ${escapeHtml(r.requirements.understand.join(' '))}`);
      if (r.requirements.apply.length > 0) reqs.push(`<strong>VD:</strong> ${escapeHtml(r.requirements.apply.join(' '))}`);
      return `<tr>
        <td style="${tdStyle}font-weight:700;">${r.stt}</td>
        <td style="${tdLeft}font-weight:700;">${escapeHtml(r.chapterTitle)}</td>
        <td style="${tdLeft}">${escapeHtml(r.knowledgeUnit)}</td>
        <td style="${tdLeft}">${reqs.join(' | ')}</td>
        <td style="${tdStyle}">${escapeHtml(r.mcQuestions.know.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.mcQuestions.understand.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.mcQuestions.apply.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.tfQuestions.know.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.tfQuestions.understand.join(', ') || '-')}</td>
        <td style="${tdStyle}">${escapeHtml(r.tfQuestions.apply.join(', ') || '-')}</td>
        ${
          hasPart3
            ? `<td style="${tdStyle}">${escapeHtml(r.saQuestions.know.join(', ') || '-')}</td>
               <td style="${tdStyle}">${escapeHtml(r.saQuestions.understand.join(', ') || '-')}</td>
               <td style="${tdStyle}">${escapeHtml(r.saQuestions.apply.join(', ') || '-')}</td>`
            : ''
        }
        <td style="${tdStyle}background:#fffbeb;font-weight:700;">${formatViScore(r.totalPoints, 2)} đ</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;color:#0f172a;font-family:'Times New Roman',serif;">
    <thead>
      <tr>
        <th rowspan="3" style="${thStyle}width:26px;">TT</th>
        <th rowspan="3" style="${thStyle}text-align:left;width:13%;">Chủ đề / Chương</th>
        <th rowspan="3" style="${thStyle}text-align:left;width:15%;">Nội dung / đơn vị kiến thức</th>
        <th rowspan="3" style="${thStyle}text-align:left;width:28%;">Yêu cầu cần đạt</th>
        <th colspan="${hasPart3 ? 9 : 6}" style="${thStyle}background:#cbd5e1;">Số câu hỏi ở các mức độ nhận thức</th>
        <th rowspan="3" style="${thStyle}background:#fef3c7;width:54px;">Tổng điểm</th>
      </tr>
      <tr>
        <th colspan="3" style="${thStyle}background:#f1f5f9;">Nhiều lựa chọn</th>
        <th colspan="3" style="${thStyle}background:#f1f5f9;">Đúng - Sai</th>
        ${hasPart3 ? `<th colspan="3" style="${thStyle}background:#f1f5f9;">Trả lời ngắn</th>` : ''}
      </tr>
      <tr>
        <th style="${thStyle}background:#f8fafc;">Biết</th><th style="${thStyle}background:#f8fafc;">Hiểu</th><th style="${thStyle}background:#f8fafc;">VD</th>
        <th style="${thStyle}background:#f8fafc;">Biết</th><th style="${thStyle}background:#f8fafc;">Hiểu</th><th style="${thStyle}background:#f8fafc;">VD</th>
        ${hasPart3 ? `<th style="${thStyle}background:#f8fafc;">Biết</th><th style="${thStyle}background:#f8fafc;">Hiểu</th><th style="${thStyle}background:#f8fafc;">VD</th>` : ''}
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
      <tr style="font-weight:700;">
        <td colspan="4" style="${tdLeft}background:#e2e8f0;font-weight:700;">TỔNG CỘNG SỐ CÂU HỎI VÀ Ý ĐÁNH GIÁ</td>
        <td style="${tdStyle}">${totalMC.know}</td><td style="${tdStyle}">${totalMC.understand}</td><td style="${tdStyle}">${totalMC.apply}</td>
        <td style="${tdStyle}">${totalTF.know}</td><td style="${tdStyle}">${totalTF.understand}</td><td style="${tdStyle}">${totalTF.apply}</td>
        ${hasPart3 ? `<td style="${tdStyle}">${totalSA.know}</td><td style="${tdStyle}">${totalSA.understand}</td><td style="${tdStyle}">${totalSA.apply}</td>` : ''}
        <td style="${tdStyle}background:#fde68a;">${formatViScore(summary.totalScore, 1)} đ</td>
      </tr>
    </tbody>
  </table>`;
}

/**
 * Pure HTML5 2D Canvas -> jsPDF renderer for Vietnamese Unicode exams.
 * Guaranteed fallback if SVG foreignObject / html-to-image fails or clips blank inside sandboxed iframes.
 * Supports smart 4/2/1-col MC options, boxed Mã đề, clean bordered Answer Key tables, and page numbers.
 */
async function renderExamCanvasFallbackPdf(
  exam: Exam,
  subjectName: string = 'HÓA HỌC',
  filename: string = 'De_thi.pdf',
  options: ExportOptions = {}
): Promise<void> {
  const { includeAnswers = true, includeExplanations = true, examCode = exam.code || '201' } = options;
  const { jsPDF } = await import('jspdf');
  const pageW = 1240;
  const pageH = 1754;
  const marginX = 76;
  const marginTop = 68;
  const marginBottom = 78;
  const maxW = pageW - marginX * 2;
  const fontFamily = '"Times New Roman", "Liberation Serif", "DejaVu Serif", Georgia, serif';

  const pages: HTMLCanvasElement[] = [];
  let canvas = document.createElement('canvas');
  let ctx!: CanvasRenderingContext2D;

  const resetPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = pageW;
    canvas.height = pageH;
    ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'top';
    pages.push(canvas);
    return marginTop;
  };

  let y = resetPage();
  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - marginBottom) {
      y = resetPage();
    }
  };

  const wrapLines = (text: string, font: string, width: number): string[] => {
    ctx.font = font;
    const paragraphs = String(text || '').replace(/\r/g, '').split('\n');
    const lines: string[] = [];
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push('');
        continue;
      }
      let line = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = `${line} ${words[i]}`;
        if (ctx.measureText(test).width > width) {
          lines.push(line);
          line = words[i];
        } else {
          line = test;
        }
      }
      lines.push(line);
    }
    return lines;
  };

  const drawTextBlock = (
    text: string,
    opts: {
      x?: number;
      width?: number;
      fontSize?: number;
      bold?: boolean;
      italic?: boolean;
      color?: string;
      lineHeight?: number;
      spaceAfter?: number;
      align?: 'left' | 'center';
    } = {}
  ) => {
    const fontSize = opts.fontSize ?? 21;
    const lineHeight = opts.lineHeight ?? Math.round(fontSize * 1.38);
    const font = `${opts.italic ? 'italic' : 'normal'} ${opts.bold ? 'bold' : 'normal'} ${fontSize}px ${fontFamily}`;
    const width = opts.width ?? maxW;
    const x = opts.x ?? marginX;
    const lines = wrapLines(text, font, width);

    ctx.font = font;
    ctx.fillStyle = opts.color ?? '#0f172a';
    for (const line of lines) {
      ensureSpace(lineHeight);
      if (opts.align === 'center') {
        const lw = ctx.measureText(line).width;
        ctx.fillText(line, x + (width - lw) / 2, y);
      } else {
        ctx.fillText(line, x, y);
      }
      y += lineHeight;
    }
    y += opts.spaceAfter ?? 4;
  };

  const cleanFormula = (s: string) =>
    cleanLatexForWord(String(s || ''))
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .trim();

  // Official Header
  const leftW = maxW * 0.44;
  const rightX = marginX + maxW * 0.46;
  const rightW = maxW * 0.54;
  const headerStartY = y;

  drawTextBlock('ÔN TỐT NGHIỆP - THPT TỊNH BIÊN', { x: marginX, width: leftW, fontSize: 19, bold: true, align: 'center', spaceAfter: 2 });
  drawTextBlock('ĐỀ THI CHÍNH THỨC', { x: marginX, width: leftW, fontSize: 19, bold: true, align: 'center', spaceAfter: 2 });
  drawTextBlock(`(Đề thi gồm ${(exam.questions || []).length} câu)`, { x: marginX, width: leftW, fontSize: 17, italic: true, align: 'center', spaceAfter: 0 });
  const leftEndY = y;

  y = headerStartY;
  drawTextBlock('KÌ THI TỐT NGHIỆP THPT NĂM 2025', { x: rightX, width: rightW, fontSize: 19, bold: true, align: 'center', spaceAfter: 2 });
  drawTextBlock(`Môn thi: ${subjectName.toUpperCase()}`, { x: rightX, width: rightW, fontSize: 21, bold: true, align: 'center', spaceAfter: 2 });
  drawTextBlock(`Thời gian làm bài: ${exam.durationMinutes || 50} phút`, { x: rightX, width: rightW, fontSize: 17, italic: true, align: 'center', spaceAfter: 0 });
  y = Math.max(leftEndY, y) + 12;

  if (exam.title && exam.title.trim()) {
    drawTextBlock(cleanFormula(exam.title).toUpperCase(), { fontSize: 21, bold: true, align: 'center', spaceAfter: 6 });
  }

  // Candidate row + boxed Mã đề
  const infoY = y;
  ctx.font = `normal 19px ${fontFamily}`;
  ctx.fillStyle = '#0f172a';
  ctx.fillText('Họ, tên thí sinh: ........................................................................', marginX, infoY + 4);
  ctx.fillText('Số báo danh: ..............................................................................', marginX, infoY + 34);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(pageW - marginX - 210, infoY, 210, 56);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(pageW - marginX - 210, infoY, 210, 56);
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 21px ${fontFamily}`;
  const codeText = `Mã đề: ${examCode}`;
  const cw = ctx.measureText(codeText).width;
  ctx.fillText(codeText, pageW - marginX - 105 - cw / 2, infoY + 17);
  y = infoY + 68;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(pageW - marginX, y);
  ctx.stroke();
  y += 20;

  const mcQuestions = (exam.questions || []).filter((q) => q.type === 'multiple_choice');
  const tfQuestions = (exam.questions || []).filter((q) => q.type === 'true_false');
  const saQuestions = (exam.questions || []).filter((q) => q.type === 'short_answer');

  if (mcQuestions.length > 0) {
    ensureSpace(80);
    drawTextBlock(`PHẦN I. Thí sinh trả lời từ câu 1 đến câu ${mcQuestions.length}. Mỗi câu chỉ chọn một phương án.`, {
      fontSize: 21,
      bold: true,
      spaceAfter: 8,
    });
    mcQuestions.forEach((q, idx) => {
      const opts = q.options || [];
      const cols = chooseOptionColumns(opts);
      const qLines = wrapLines(`Câu ${idx + 1}. ${cleanFormula(q.content)}`, `normal 20px ${fontFamily}`, maxW);
      const estOptsH = opts.length > 0 ? Math.ceil(opts.length / cols) * 32 : 0;
      ensureSpace(qLines.length * 28 + estOptsH + 14);

      drawTextBlock(`Câu ${idx + 1}. ${cleanFormula(q.content)}`, { fontSize: 20, spaceAfter: 4 });
      if (opts.length > 0) {
        if (cols === 1) {
          opts.forEach((opt, oi) => {
            const letter = String.fromCharCode(65 + oi);
            drawTextBlock(`${letter}. ${cleanFormula(stripOptionPrefix(opt))}`, {
              x: marginX + 24,
              width: maxW - 24,
              fontSize: 19,
              spaceAfter: 2,
            });
          });
        } else {
          const cellW = (maxW - 24) / cols;
          for (let r = 0; r < Math.ceil(opts.length / cols); r++) {
            ensureSpace(30);
            ctx.font = `normal 19px ${fontFamily}`;
            ctx.fillStyle = '#0f172a';
            for (let c = 0; c < cols; c++) {
              const oi = r * cols + c;
              if (oi < opts.length) {
                const letter = String.fromCharCode(65 + oi);
                ctx.fillText(`${letter}. ${cleanFormula(stripOptionPrefix(opts[oi]))}`, marginX + 24 + c * cellW, y);
              }
            }
            y += 28;
          }
        }
      }
      y += 8;
    });
  }

  if (tfQuestions.length > 0) {
    ensureSpace(80);
    y += 8;
    drawTextBlock(`PHẦN II. Thí sinh trả lời từ câu 1 đến câu ${tfQuestions.length}. Trong mỗi ý a), b), c), d) chọn đúng hoặc sai.`, {
      fontSize: 21,
      bold: true,
      spaceAfter: 8,
    });
    tfQuestions.forEach((q, idx) => {
      ensureSpace(120);
      drawTextBlock(`Câu ${idx + 1}. ${cleanFormula(q.content)}`, { fontSize: 20, spaceAfter: 4 });
      (q.subQuestions || []).forEach((sq) => {
        drawTextBlock(`${sq.label}) ${cleanFormula(sq.content)}`, {
          x: marginX + 24,
          width: maxW - 24,
          fontSize: 19,
          spaceAfter: 2,
        });
      });
      y += 8;
    });
  }

  if (saQuestions.length > 0) {
    ensureSpace(80);
    y += 8;
    drawTextBlock(`PHẦN III. Thí sinh trả lời từ câu 1 đến câu ${saQuestions.length}.`, {
      fontSize: 21,
      bold: true,
      spaceAfter: 8,
    });
    saQuestions.forEach((q, idx) => {
      ensureSpace(56);
      drawTextBlock(`Câu ${idx + 1}. ${cleanFormula(q.content)}`, { fontSize: 20, spaceAfter: 6 });
    });
  }

  ensureSpace(46);
  y += 14;
  drawTextBlock('———————— HẾT ————————', { fontSize: 20, bold: true, align: 'center', spaceAfter: 10 });

  if (includeAnswers) {
    y = resetPage();
    drawTextBlock('BẢNG ĐÁP ÁN & HƯỚNG DẪN CHẤM', { fontSize: 23, bold: true, align: 'center', spaceAfter: 4 });
    drawTextBlock(`(Môn: ${subjectName.toUpperCase()} — Mã đề: ${examCode})`, {
      fontSize: 18,
      italic: true,
      align: 'center',
      color: '#334155',
      spaceAfter: 18,
    });

    if (mcQuestions.length > 0) {
      drawTextBlock('PHẦN I. Trắc nghiệm nhiều phương án lựa chọn (0,25 điểm / câu)', { fontSize: 19, bold: true, spaceAfter: 6 });
      const perRow = 10;
      const cellW = maxW / perRow;
      const rowH = 34;
      for (let start = 0; start < mcQuestions.length; start += perRow) {
        ensureSpace(rowH * 2 + 12);
        for (let i = 0; i < perRow; i++) {
          const idx = start + i;
          const x = marginX + i * cellW;
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(x, y, cellW, rowH);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(x, y, cellW, rowH);
          ctx.strokeRect(x, y + rowH, cellW, rowH);
          if (idx < mcQuestions.length) {
            const ans =
              typeof mcQuestions[idx].correctAnswer === 'number' &&
              mcQuestions[idx].correctAnswer >= 0 &&
              mcQuestions[idx].correctAnswer <= 3
                ? String.fromCharCode(65 + mcQuestions[idx].correctAnswer)
                : '-';
            ctx.font = `bold 17px ${fontFamily}`;
            ctx.fillStyle = '#0f172a';
            const lbl = String(idx + 1);
            ctx.fillText(lbl, x + (cellW - ctx.measureText(lbl).width) / 2, y + 8);
            ctx.fillStyle = '#1d4ed8';
            ctx.fillText(ans, x + (cellW - ctx.measureText(ans).width) / 2, y + rowH + 8);
          }
        }
        y += rowH * 2 + 10;
      }
      y += 8;
    }

    if (tfQuestions.length > 0) {
      drawTextBlock('PHẦN II. Trắc nghiệm Đúng / Sai', { fontSize: 19, bold: true, spaceAfter: 6 });
      tfQuestions.forEach((q, idx) => {
        const line = (q.subQuestions || [])
          .map((sq) => `${sq.label}) ${sq.isCorrect ? 'Đúng' : 'Sai'}`)
          .join('   |   ');
        drawTextBlock(`Câu ${idx + 1}:  ${line}`, { x: marginX + 18, width: maxW - 18, fontSize: 18, spaceAfter: 3 });
      });
      y += 8;
    }

    if (saQuestions.length > 0) {
      drawTextBlock('PHẦN III. Câu hỏi trả lời ngắn', { fontSize: 19, bold: true, spaceAfter: 6 });
      const line = saQuestions
        .map((q, idx) => `Câu ${idx + 1}: ${cleanFormula(String(q.correctAnswer ?? '-'))}`)
        .join('   |   ');
      drawTextBlock(line, { x: marginX + 18, width: maxW - 18, fontSize: 18, spaceAfter: 8 });
    }

    if (includeExplanations && (exam.questions || []).some((q) => hasQuestionExplanation(q))) {
      drawTextBlock('HƯỚNG DẪN GIẢI CHI TIẾT', { fontSize: 19, bold: true, spaceAfter: 6 });
      (exam.questions || []).forEach((q, idx) => {
        if (!hasQuestionExplanation(q)) return;
        if ((q.explanation || '').trim()) {
          drawTextBlock(`Câu ${idx + 1}: ${cleanFormula(q.explanation!)}`, {
            fontSize: 17,
            color: '#1e293b',
            spaceAfter: q.type === 'true_false' && (q.subQuestions || []).length > 0 ? 2 : 4,
          });
        } else {
          drawTextBlock(`Câu ${idx + 1}: Giải thích từng nhận định Đúng / Sai`, {
            fontSize: 17,
            bold: true,
            color: '#1e293b',
            spaceAfter: 2,
          });
        }
        if (q.type === 'true_false' && Array.isArray(q.subQuestions) && q.subQuestions.length > 0) {
          q.subQuestions.forEach((sq, sqIdx) => {
            const isTrue = Boolean(sq.isCorrect);
            const lbl = (sq.label || String.fromCharCode(97 + sqIdx)).toLowerCase();
            const reasonText = cleanFormula(cleanSubExplanationForExport(sq.explanation, isTrue));
            const reasonLabel = isTrue ? 'Vì sao đúng' : 'Vì sao sai';
            drawTextBlock(`• Ý ${lbl}) ${isTrue ? 'ĐÚNG' : 'SAI'} — ${reasonLabel}: ${reasonText}`, {
              x: marginX + 18,
              width: maxW - 18,
              fontSize: 16,
              color: isTrue ? '#065f46' : '#9f1239',
              spaceAfter: sqIdx === q.subQuestions!.length - 1 ? 5 : 2,
            });
          });
        }
      });
    }
  }

  const pdf = new jsPDF('p', 'mm', 'a4');
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  pages.forEach((pageCanvas, idx) => {
    if (idx > 0) pdf.addPage();
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      pCtx.strokeStyle = '#cbd5e1';
      pCtx.lineWidth = 1;
      pCtx.beginPath();
      pCtx.moveTo(marginX, pageH - 58);
      pCtx.lineTo(pageW - marginX, pageH - 58);
      pCtx.stroke();
      pCtx.font = `normal 16px ${fontFamily}`;
      pCtx.fillStyle = '#64748b';
      const label = `Mã đề ${examCode}   |   Trang ${idx + 1} / ${pages.length}`;
      const lw = pCtx.measureText(label).width;
      pCtx.fillText(label, (pageW - lw) / 2, pageH - 46);
    }
    pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, pdfWidth, pdfHeight);
  });

  savePdfReliably(pdf, filename);
}

/**
 * Captures an arbitrary DOM element as a paginated A4 PDF (kept for backwards compatibility).
 */
export async function exportExamToPdf(
  elementId: string,
  filename: string = 'De_thi.pdf',
  fallbackExam?: Exam,
  subjectName: string = 'HÓA HỌC',
  options: ExportOptions = {}
): Promise<void> {
  if (fallbackExam) {
    await exportExamDataToPdf(fallbackExam, subjectName, filename, options);
    return;
  }

  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Không tìm thấy vùng nội dung đề thi để xuất PDF.');
  }

  const [{ toCanvas }, { jsPDF }] = await Promise.all([
    import('html-to-image'),
    import('jspdf'),
  ]);

  const canvas = await captureElementToCanvas(element, toCanvas);
  const imgData = canvas.toDataURL('image/jpeg', 0.92);
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const contentWidth = pdfWidth - margin * 2;
  const pageContentHeight = pdfHeight - margin * 2;
  const contentHeight = (canvas.height * contentWidth) / canvas.width;

  let heightLeft = contentHeight;
  let pageNumber = 1;
  pdf.addImage(imgData, 'JPEG', margin, margin, contentWidth, contentHeight);
  heightLeft -= pageContentHeight;

  while (heightLeft > 0.5) {
    pdf.addPage();
    pageNumber++;
    pdf.addImage(imgData, 'JPEG', margin, margin - (pageNumber - 1) * pageContentHeight, contentWidth, contentHeight);
    heightLeft -= pageContentHeight;
  }

  savePdfReliably(pdf, filename);
}

/**
 * Generates an official MoET-formatted, TRUE block-paginated A4 PDF directly from an Exam object:
 * - Never slices lines, chemical formulas, or tables across page breaks
 * - Smart 4/2/1-column MC options, boxed Mã đề, justified stems, real KaTeX/mhchem & Markdown tables
 * - Bordered Answer Key tables (Phần I/II/III) + Detailed Explanations
 * - Dedicated Landscape A4 pages for Ma trận & Bản đặc tả (CV 7991) when enabled
 * - Page numbering footer (Trang X / Y) on every page
 */
export async function exportExamDataToPdf(
  exam: Exam,
  subjectName: string = 'HÓA HỌC',
  filename: string = 'De_thi.pdf',
  options: ExportOptions = {}
): Promise<void> {
  const {
    includeAnswers = true,
    includeExplanations = true,
    includeMatrix = false,
    includeSpecification = false,
    schoolName = 'ÔN TỐT NGHIỆP - THPT TỊNH BIÊN',
    examCode = exam.code || '201',
  } = options;

  const [{ renderMathAndChemistryToHtml }, { toCanvas }, { jsPDF }] = await Promise.all([
    import('../components/MathRenderer'),
    import('html-to-image'),
    import('jspdf'),
  ]);

  const mcQuestions = (exam.questions || []).filter((q) => q.type === 'multiple_choice');
  const tfQuestions = (exam.questions || []).filter((q) => q.type === 'true_false');
  const saQuestions = (exam.questions || []).filter((q) => q.type === 'short_answer');

  // A4 Portrait dimensions at 96dpi
  const A4_W = 794;
  const A4_H = 1123;
  const PAD_X = 48; // ~12.7mm
  const PAD_TOP = 42; // ~11mm
  const PAD_BOTTOM = 54; // reserves space for subtle footer
  const PRINTABLE_H = A4_H - PAD_TOP - PAD_BOTTOM;

  const renderOptionsHtml = (opts: string[]): string => {
    if (!opts || opts.length === 0) return '';
    const cols = chooseOptionColumns(opts);
    const gridTemplate =
      cols === 4 ? 'grid-template-columns:repeat(4,minmax(0,1fr));' : cols === 2 ? 'grid-template-columns:repeat(2,minmax(0,1fr));' : 'grid-template-columns:1fr;';
    const items = opts
      .map((opt, oi) => {
        const letter = String.fromCharCode(65 + oi);
        const cleanOpt = stripOptionPrefix(opt);
        return `<div style="line-height:1.42;padding-left:${cols === 1 ? '16px' : '0'};text-indent:${cols === 1 ? '-16px' : '0'};"><strong>${letter}.</strong> ${renderMathAndChemistryToHtml(cleanOpt)}</div>`;
      })
      .join('');
    return `<div style="margin:4px 0 0 14px;display:grid;${gridTemplate}gap:3px 16px;">${items}</div>`;
  };

  // Build atomic blocks for Portrait pages
  const examBlocks: PdfBlock[] = [];

  // Header block
  const formattedCreatedAt = exam.createdAt ? formatExamCreatedAt(exam.createdAt) : '';
  examBlocks.push({
    html: `<div style="margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div style="text-align:center;width:44%;line-height:1.35;">
          <div style="font-weight:700;font-size:12px;text-transform:uppercase;">${escapeHtml(schoolName)}</div>
          <div style="font-weight:700;font-size:12.5px;text-decoration:underline;margin-top:2px;">ĐỀ THI CHÍNH THỨC</div>
          <div style="font-size:11px;font-style:italic;margin-top:2px;color:#334155;">(Đề thi gồm ${(exam.questions || []).length} câu)</div>
        </div>
        <div style="text-align:center;width:54%;line-height:1.35;">
          <div style="font-weight:700;font-size:12px;text-transform:uppercase;">KÌ THI TỐT NGHIỆP TRUNG HỌC PHỔ THÔNG NĂM 2025</div>
          <div style="font-weight:700;font-size:13px;margin-top:2px;">Môn thi: ${escapeHtml(subjectName.toUpperCase())}</div>
          <div style="font-size:11px;font-style:italic;margin-top:2px;color:#334155;">Thời gian làm bài: ${exam.durationMinutes || 50} phút, không kể thời gian phát đề</div>
        </div>
      </div>
      ${
        exam.title && exam.title.trim()
          ? `<div style="text-align:center;font-weight:700;font-size:13.5px;text-transform:uppercase;margin-top:8px;">${escapeHtml(exam.title.trim())}</div>`
          : ''
      }
      ${
        formattedCreatedAt
          ? `<div style="text-align:center;font-size:10.5px;font-style:italic;color:#475569;margin-top:2px;">(Ngày tạo đề: ${escapeHtml(formattedCreatedAt)})</div>`
          : ''
      }
      <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;margin-top:10px;padding-bottom:10px;border-bottom:1.8px solid #0f172a;">
        <div style="flex:1;font-size:12.5px;line-height:1.55;">
          <div><strong>Họ, tên thí sinh:</strong> ......................................................................</div>
          <div><strong>Số báo danh:</strong> ............................................................................</div>
        </div>
        <div style="border:1.8px solid #0f172a;background:#f8fafc;padding:7px 16px;font-weight:700;font-size:13px;white-space:nowrap;">
          Mã đề: ${escapeHtml(examCode)}
        </div>
      </div>
    </div>`,
  });

  if (exam.passage) {
    examBlocks.push({
      html: `<div style="margin:8px 0 12px;padding:10px 14px;background:#f8fafc;border-left:3px solid #334155;">
        <div style="font-weight:700;font-size:12px;text-transform:uppercase;margin-bottom:4px;">Ngữ liệu đọc hiểu</div>
        <div style="font-size:12.5px;line-height:1.5;font-style:italic;text-align:justify;">${renderMathAndChemistryToHtml(exam.passage)}</div>
      </div>`,
    });
  }

  // Phần I
  if (mcQuestions.length > 0) {
    examBlocks.push({
      keepWithNext: true,
      html: `<div style="margin:10px 0 6px;">
        <div style="font-weight:700;font-size:13px;line-height:1.35;">PHẦN I. Thí sinh trả lời từ câu 1 đến câu ${mcQuestions.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.</div>
        <div style="font-size:11px;font-style:italic;color:#334155;margin-top:1px;">(Mỗi câu trả lời đúng được 0,25 điểm — Tổng ${formatViNumber(mcQuestions.length * 0.25)} điểm)</div>
      </div>`,
    });
    mcQuestions.forEach((q, idx) => {
      examBlocks.push({
        html: `<div style="margin:0 0 9px;line-height:1.46;text-align:justify;">
          <div><strong>Câu ${idx + 1}.</strong> ${renderMathAndChemistryToHtml(q.content)}</div>
          ${renderOptionsHtml(q.options || [])}
        </div>`,
      });
    });
  }

  // Phần II
  if (tfQuestions.length > 0) {
    examBlocks.push({
      keepWithNext: true,
      html: `<div style="margin:14px 0 6px;">
        <div style="font-weight:700;font-size:13px;line-height:1.35;">PHẦN II. Thí sinh trả lời từ câu 1 đến câu ${tfQuestions.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.</div>
        <div style="font-size:11px;font-style:italic;color:#334155;margin-top:1px;">(01 ý: 0,10đ | 02 ý: 0,25đ | 03 ý: 0,50đ | 04 ý: 1,00đ — Tổng ${formatViNumber(tfQuestions.length * 1.0)} điểm)</div>
      </div>`,
    });
    tfQuestions.forEach((q, idx) => {
      const subs = (q.subQuestions || [])
        .map(
          (sq) =>
            `<div style="margin:3px 0 0 18px;padding-left:16px;text-indent:-16px;line-height:1.44;text-align:justify;"><strong>${escapeHtml(sq.label)})</strong> ${renderMathAndChemistryToHtml(sq.content)}</div>`
        )
        .join('');
      examBlocks.push({
        html: `<div style="margin:0 0 10px;line-height:1.46;text-align:justify;">
          <div><strong>Câu ${idx + 1}.</strong> ${renderMathAndChemistryToHtml(q.content)}</div>
          ${subs}
        </div>`,
      });
    });
  }

  // Phần III
  if (saQuestions.length > 0) {
    examBlocks.push({
      keepWithNext: true,
      html: `<div style="margin:14px 0 6px;">
        <div style="font-weight:700;font-size:13px;line-height:1.35;">PHẦN III. Thí sinh trả lời từ câu 1 đến câu ${saQuestions.length}. Điền kết quả vào ô tương ứng.</div>
        <div style="font-size:11px;font-style:italic;color:#334155;margin-top:1px;">(Mỗi câu trả lời đúng được 0,50 điểm — Tổng ${formatViNumber(saQuestions.length * 0.5)} điểm)</div>
      </div>`,
    });
    saQuestions.forEach((q, idx) => {
      examBlocks.push({
        html: `<div style="margin:0 0 9px;line-height:1.46;text-align:justify;">
          <strong>Câu ${idx + 1}.</strong> ${renderMathAndChemistryToHtml(q.content)}
        </div>`,
      });
    });
  }

  examBlocks.push({
    html: `<div style="text-align:center;margin-top:18px;padding-top:6px;">
      <div style="font-weight:700;font-size:13px;">———————— HẾT ————————</div>
      <div style="font-size:11px;font-style:italic;color:#334155;margin-top:3px;">Thí sinh không được sử dụng tài liệu. Giám thị không giải thích gì thêm.</div>
    </div>`,
  });

  // Answer Key & Explanations (starts cleanly on a new page)
  if (includeAnswers) {
    examBlocks.push({
      pageBreakBefore: true,
      keepWithNext: true,
      html: `<div style="text-align:center;margin-bottom:12px;">
        <div style="font-weight:700;font-size:14.5px;text-transform:uppercase;">BẢNG ĐÁP ÁN &amp; HƯỚNG DẪN CHẤM</div>
        <div style="font-size:11.5px;font-style:italic;color:#334155;margin-top:2px;">(Môn: ${escapeHtml(subjectName.toUpperCase())} — Mã đề: ${escapeHtml(examCode)} — Thang điểm: 10,0)</div>
      </div>`,
    });

    if (mcQuestions.length > 0) {
      const perRow = 10;
      let tablesHtml = '';
      for (let start = 0; start < mcQuestions.length; start += perRow) {
        let qRow = '';
        let aRow = '';
        for (let i = 0; i < perRow; i++) {
          const idx = start + i;
          if (idx < mcQuestions.length) {
            const ans =
              typeof mcQuestions[idx].correctAnswer === 'number' &&
              mcQuestions[idx].correctAnswer >= 0 &&
              mcQuestions[idx].correctAnswer <= 3
                ? String.fromCharCode(65 + mcQuestions[idx].correctAnswer)
                : '-';
            qRow += `<th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11px;width:10%;">${idx + 1}</th>`;
            aRow += `<td style="border:1px solid #475569;padding:5px;font-size:12px;font-weight:700;color:#1d4ed8;text-align:center;">${ans}</td>`;
          } else {
            qRow += `<th style="border:1px solid #475569;background:#f8fafc;padding:4px;width:10%;"></th>`;
            aRow += `<td style="border:1px solid #475569;padding:5px;"></td>`;
          }
        }
        tablesHtml += `<table style="width:100%;border-collapse:collapse;margin-bottom:6px;"><tr>${qRow}</tr><tr>${aRow}</tr></table>`;
      }
      examBlocks.push({
        html: `<div style="margin-bottom:12px;">
          <div style="font-weight:700;font-size:12.5px;margin-bottom:5px;">PHẦN I. Trắc nghiệm nhiều phương án lựa chọn (0,25 điểm / câu)</div>
          ${tablesHtml}
        </div>`,
      });
    }

    if (tfQuestions.length > 0) {
      const rowsHtml = tfQuestions
        .map((q, idx) => {
          const subs = q.subQuestions || [];
          const cells = ['a', 'b', 'c', 'd']
            .map((lbl, li) => {
              const found = subs.find((s) => String(s.label).toLowerCase() === lbl) || subs[li];
              const txt = found ? (found.isCorrect ? 'Đúng' : 'Sai') : '-';
              const clr = found ? (found.isCorrect ? '#047857' : '#b91c1c') : '#64748b';
              return `<td style="border:1px solid #475569;padding:4px;text-align:center;font-weight:700;color:${clr};font-size:11.5px;">${txt}</td>`;
            })
            .join('');
          return `<tr><td style="border:1px solid #475569;padding:4px;text-align:center;font-weight:700;font-size:11.5px;">Câu ${idx + 1}</td>${cells}</tr>`;
        })
        .join('');
      examBlocks.push({
        html: `<div style="margin-bottom:12px;">
          <div style="font-weight:700;font-size:12.5px;margin-bottom:5px;">PHẦN II. Trắc nghiệm Đúng / Sai</div>
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11.5px;width:20%;">Câu</th>
              <th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11.5px;width:20%;">Ý a)</th>
              <th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11.5px;width:20%;">Ý b)</th>
              <th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11.5px;width:20%;">Ý c)</th>
              <th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11.5px;width:20%;">Ý d)</th>
            </tr>
            ${rowsHtml}
          </table>
        </div>`,
      });
    }

    if (saQuestions.length > 0) {
      const saCols = Math.min(6, saQuestions.length);
      let saTables = '';
      for (let start = 0; start < saQuestions.length; start += saCols) {
        let qRow = '';
        let aRow = '';
        for (let i = 0; i < saCols; i++) {
          const idx = start + i;
          if (idx < saQuestions.length) {
            qRow += `<th style="border:1px solid #475569;background:#f1f5f9;padding:4px;font-size:11px;">Câu ${idx + 1}</th>`;
            aRow += `<td style="border:1px solid #475569;padding:5px;font-size:11.5px;font-weight:700;color:#1d4ed8;text-align:center;">${escapeHtml(String(saQuestions[idx].correctAnswer ?? '-'))}</td>`;
          } else {
            qRow += `<th style="border:1px solid #475569;background:#f8fafc;padding:4px;"></th>`;
            aRow += `<td style="border:1px solid #475569;padding:5px;"></td>`;
          }
        }
        saTables += `<table style="width:100%;border-collapse:collapse;margin-bottom:6px;"><tr>${qRow}</tr><tr>${aRow}</tr></table>`;
      }
      examBlocks.push({
        html: `<div style="margin-bottom:12px;">
          <div style="font-weight:700;font-size:12.5px;margin-bottom:5px;">PHẦN III. Câu hỏi trả lời ngắn (0,50 điểm / câu)</div>
          ${saTables}
        </div>`,
      });
    }

    if (includeExplanations && (exam.questions || []).some((q) => hasQuestionExplanation(q))) {
      examBlocks.push({
        keepWithNext: true,
        html: `<div style="font-weight:700;font-size:12.5px;border-bottom:1px solid #94a3b8;padding-bottom:3px;margin:10px 0 6px;">HƯỚNG DẪN GIẢI CHI TIẾT</div>`,
      });
      (exam.questions || []).forEach((q, idx) => {
        if (!hasQuestionExplanation(q)) return;
        const headerHtml = (q.explanation || '').trim()
          ? `<strong>Câu ${idx + 1}${q.topic ? ` (${escapeHtml(q.topic)})` : ''}:</strong> ${renderMathAndChemistryToHtml(q.explanation!)}`
          : `<strong>Câu ${idx + 1}${q.topic ? ` (${escapeHtml(q.topic)})` : ''}:</strong> Giải thích từng nhận định Đúng / Sai:`;
        let subHtml = '';
        if (q.type === 'true_false' && Array.isArray(q.subQuestions) && q.subQuestions.length > 0) {
          subHtml = q.subQuestions
            .map((sq, sqIdx) => {
              const isTrue = Boolean(sq.isCorrect);
              const lbl = (sq.label || String.fromCharCode(97 + sqIdx)).toLowerCase();
              const reasonText = cleanSubExplanationForExport(sq.explanation, isTrue);
              const reasonLabel = isTrue ? 'Vì sao đúng' : 'Vì sao sai';
              const bg = isTrue ? '#ecfdf5' : '#fff1f2';
              const border = isTrue ? '#a7f3d0' : '#fecdd3';
              const fg = isTrue ? '#065f46' : '#9f1239';
              return `<div style="margin:3px 0 0 12px;padding:3px 7px;background:${bg};border:1px solid ${border};border-radius:4px;font-size:11.1px;line-height:1.4;color:#0f172a;text-align:justify;">
                <strong style="color:${fg};">Ý ${escapeHtml(lbl)}) ${isTrue ? 'ĐÚNG' : 'SAI'} — ${reasonLabel}:</strong> ${renderMathAndChemistryToHtml(reasonText)}
              </div>`;
            })
            .join('');
        }
        examBlocks.push({
          html: `<div style="margin:0 0 7px;font-size:11.8px;line-height:1.45;text-align:justify;">
            <div>${headerHtml}</div>
            ${subHtml}
          </div>`,
        });
      });
    }
  }

  // Hidden offscreen staging area (mounted at 0,0 with opacity 0.001 so SVG foreignObject never clips blank)
  const stage = document.createElement('div');
  stage.style.cssText = `position:fixed;left:0;top:0;width:${A4_W}px;opacity:0.001;pointer-events:none;z-index:-1;background:#ffffff;color:#0f172a;font-family:"Times New Roman",serif;font-size:12.8px;box-sizing:border-box;`;
  document.body.appendChild(stage);

  try {
    // 1. Measure all atomic blocks
    const measureWrap = document.createElement('div');
    measureWrap.className = 'math-content';
    measureWrap.style.cssText = `width:${A4_W}px;padding:0 ${PAD_X}px;box-sizing:border-box;`;
    measureWrap.innerHTML = examBlocks
      .map((b, i) => `<div data-idx="${i}" style="display:flow-root;">${b.html}</div>`)
      .join('');
    stage.appendChild(measureWrap);
    await new Promise((r) => setTimeout(r, 140));

    const heights: number[] = examBlocks.map((_, i) => {
      const el = measureWrap.querySelector(`[data-idx="${i}"]`) as HTMLElement | null;
      return el ? el.getBoundingClientRect().height : 30;
    });
    stage.removeChild(measureWrap);

    // 2. Pack blocks into exact A4 Portrait pages (never splitting a block or orphaning a heading)
    const packedPages: PdfBlock[][] = [];
    let currentPage: PdfBlock[] = [];
    let usedH = 0;

    for (let i = 0; i < examBlocks.length; i++) {
      const blk = examBlocks[i];
      const h = heights[i];
      const nextH = blk.keepWithNext && i + 1 < examBlocks.length ? heights[i + 1] : 0;

      if (blk.pageBreakBefore && currentPage.length > 0) {
        packedPages.push(currentPage);
        currentPage = [];
        usedH = 0;
      } else if (currentPage.length > 0 && usedH + h + nextH > PRINTABLE_H) {
        packedPages.push(currentPage);
        currentPage = [];
        usedH = 0;
      }

      currentPage.push(blk);
      usedH += h;
    }
    if (currentPage.length > 0) packedPages.push(currentPage);

    const landscapeItems: Array<{ title: string; subtitle: string; tableHtml: string; note: string }> = [];
    if (includeMatrix || includeSpecification) {
      const matrixData = generateExamMatrixAndSpecification(exam);
      if (includeMatrix) {
        landscapeItems.push({
          title: '1. MA TRẬN ĐỀ KIỂM TRA ĐỊNH KÌ',
          subtitle: `(Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GDĐT — Môn: ${subjectName.toUpperCase()} — Mã đề: ${examCode})`,
          tableHtml: buildMatrixHtml(matrixData),
          note: `* Ghi chú: MC(x) là câu trắc nghiệm nhiều lựa chọn; Câu y (ya, yb, yc, yd) là câu Đúng - Sai; TLN(z) là câu trả lời ngắn. Tỉ lệ: Nhận biết ${matrixData.summary.knowPercent}% - Thông hiểu ${matrixData.summary.understandPercent}% - Vận dụng ${matrixData.summary.applyPercent}%.`,
        });
      }
      if (includeSpecification) {
        landscapeItems.push({
          title: '2. BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KÌ',
          subtitle: `(Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GDĐT — Môn: ${subjectName.toUpperCase()} — Thời gian làm bài: ${exam.durationMinutes || 50} phút)`,
          tableHtml: buildSpecificationHtml(matrixData),
          note: `Tổng cộng: ${matrixData.summary.totalItems} câu hỏi và ý đánh giá. Tổng điểm: ${formatViScore(matrixData.summary.totalScore, 1)} điểm. Tỉ lệ điểm: Biết ${matrixData.summary.knowPercent}% - Hiểu ${matrixData.summary.understandPercent}% - Vận dụng ${matrixData.summary.applyPercent}%.`,
        });
      }
    }

    const totalPdfPages = packedPages.length + landscapeItems.length;
    const pdf = new jsPDF('p', 'mm', 'a4');

    // 3. Render each Portrait A4 page cleanly
    for (let p = 0; p < packedPages.length; p++) {
      const pageEl = document.createElement('div');
      pageEl.className = 'math-content';
      pageEl.style.cssText = `position:relative;width:${A4_W}px;min-height:${A4_H}px;background:#ffffff;color:#0f172a;padding:${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px;font-family:"Times New Roman",serif;font-size:12.8px;box-sizing:border-box;`;
      pageEl.innerHTML = `${packedPages[p].map((b) => `<div style="display:flow-root;">${b.html}</div>`).join('')}
        <div style="position:absolute;left:${PAD_X}px;right:${PAD_X}px;bottom:20px;border-top:1px solid #cbd5e1;padding-top:5px;text-align:center;font-size:10.5px;color:#64748b;">
          Mã đề ${escapeHtml(examCode)} &nbsp;|&nbsp; Trang ${p + 1} / ${totalPdfPages}
        </div>`;

      stage.style.width = `${A4_W}px`;
      stage.innerHTML = '';
      stage.appendChild(pageEl);
      await new Promise((r) => setTimeout(r, 40));

      const canvas = await captureElementToCanvas(pageEl, toCanvas);
      if (p > 0) pdf.addPage('a4', 'portrait');
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      const renderedH = Math.min(ph, (canvas.height * pw) / canvas.width);
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, renderedH);
    }

    // 4. Render Landscape A4 pages for Ma trận & Bản đặc tả (CV 7991)
    const LAND_W = 1123;
    const LAND_H = 794;
    for (let li = 0; li < landscapeItems.length; li++) {
      const item = landscapeItems[li];
      const pageNum = packedPages.length + li + 1;
      const landEl = document.createElement('div');
      landEl.style.cssText = `position:relative;width:${LAND_W}px;min-height:${LAND_H}px;background:#ffffff;color:#0f172a;padding:34px 36px 46px;font-family:"Times New Roman",serif;box-sizing:border-box;`;
      landEl.innerHTML = `
        <div style="text-align:center;font-weight:700;font-size:15px;margin-bottom:3px;">${escapeHtml(item.title)}</div>
        <div style="text-align:center;font-size:11px;font-style:italic;color:#334155;margin-bottom:12px;">${escapeHtml(item.subtitle)}</div>
        ${item.tableHtml}
        <div style="font-size:10.5px;font-style:italic;color:#475569;margin-top:8px;">${escapeHtml(item.note)}</div>
        <div style="position:absolute;left:36px;right:36px;bottom:16px;border-top:1px solid #cbd5e1;padding-top:4px;text-align:center;font-size:10px;color:#64748b;">
          Mã đề ${escapeHtml(examCode)} &nbsp;|&nbsp; Trang ${pageNum} / ${totalPdfPages}
        </div>`;

      stage.style.width = `${LAND_W}px`;
      stage.innerHTML = '';
      stage.appendChild(landEl);
      await new Promise((r) => setTimeout(r, 40));

      const canvas = await captureElementToCanvas(landEl, toCanvas);
      pdf.addPage('a4', 'landscape');
      const lw = pdf.internal.pageSize.getWidth();
      const lh = pdf.internal.pageSize.getHeight();
      const renderedH = Math.min(lh, (canvas.height * lw) / canvas.width);
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, lw, renderedH);
    }

    savePdfReliably(pdf, filename);
  } catch {
    await renderExamCanvasFallbackPdf(exam, subjectName, filename, options);
  } finally {
    if (stage.parentNode) stage.parentNode.removeChild(stage);
  }
}
