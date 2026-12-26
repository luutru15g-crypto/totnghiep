/**
 * Utilities for repairing, normalizing, and rendering chemistry formulas,
 * chemical equations (with states, conditions, complexes, carbocations, radicals),
 * thermodynamic/electrochemical symbols, electron configurations, units, and
 * Word (.docx) Unicode exports — calibrated to official MoET GDPT 2018 exams.
 */

const VALID_ELEMENTS = new Set([
  'H', 'He',
  'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar',
  'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr',
  'Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd',
  'In', 'Sn', 'Sb', 'Te', 'I', 'Xe',
  'Cs', 'Ba', 'La', 'Ce', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Rn', 'Ra', 'U',
]);

// Common elemental molecules where a single element + subscript should render in chemistry
const ELEMENTAL_MOLECULES = new Set([
  'H2', 'O2', 'N2', 'F2', 'Cl2', 'Br2', 'I2', 'O3', 'P4', 'S8',
]);

// Common chemical ions with explicit caretless charge like Fe3+, Cu2+, SO42-, NO3-
const KNOWN_CARETLESS_IONS = new Set([
  'H+', 'Li+', 'Na+', 'K+', 'Ag+', 'Cu+', 'NH4+', 'H3O+',
  'Mg2+', 'Ca2+', 'Ba2+', 'Zn2+', 'Cu2+', 'Fe2+', 'Pb2+', 'Mn2+', 'Ni2+', 'Sn2+', 'Hg2+',
  'Al3+', 'Fe3+', 'Cr3+', 'Au3+',
  'F-', 'Cl-', 'Br-', 'I-', 'OH-', 'NO3-', 'HCO3-', 'HSO4-', 'HSO3-', 'CH3COO-', 'C6H5COO-', 'HCOO-', 'HS-', 'MnO4-',
  'O2-', 'S2-', 'SO42-', 'SO32-', 'CO32-', 'SiO32-', 'CrO42-', 'Cr2O72-',
  'N3-', 'P3-', 'PO43-',
]);

const UNICODE_SUB_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  'n': 'ₙ', 'm': 'ₘ', 'x': 'ₓ', 'a': 'ₐ', 'e': 'ₑ', 'k': 'ₖ',
  'f': 'f', 'r': 'r',
};

const UNICODE_SUP_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  'n': 'ⁿ', 'o': '°',
};

function toUnicodeSub(str: string): string {
  return str.split('').map((ch) => UNICODE_SUB_MAP[ch] || ch).join('');
}

function toUnicodeSup(str: string): string {
  return str.split('').map((ch) => UNICODE_SUP_MAP[ch] || ch).join('');
}

/**
 * Repair LaTeX control sequences corrupted when an LLM outputs a single backslash
 * inside a JSON string (e.g. `\text` parsed as TAB + `ext`, `\rightarrow` as CR + `ightarrow`,
 * `\frac` as FF + `rac`, `\beta` as BS + `eta`), and collapse double-escaped LaTeX commands.
 */
export function repairCorruptedLatex(input: string): string {
  if (!input) return '';

  let s = input;

  // 1. Recover JSON-escaped control chars immediately preceding known LaTeX command stems
  s = s
    .replace(/\t(?=ext\b|extbf\b|extit\b|extrm\b|imes\b|heta\b|riangle\b|au\b|an\b|o(?![a-zA-Z]))/g, '\\t')
    .replace(/\r(?=ightarrow\b|ightleftharpoons\b|ightharpoon\b|ight\b|ho\b|angle\b|ceil\b|floor\b|m\b)/g, '\\r')
    .replace(/\f(?=rac\b|orall\b)/g, '\\f')
    .replace(/\x08(?=eta\b|egin\b|ar\b|oldsymbol\b|ig\b|inom\b|ullet\b)/g, '\\b');

  // 2. Collapse double-escaped chemistry/math commands (e.g. `\\ce{` -> `\ce{`)
  s = s.replace(
    /\\\\(?=(?:ce|pu|text|textbf|textit|textrm|mathrm|mathbf|mathit|to|rightarrow|leftarrow|leftrightarrow|rightleftharpoons|xrightarrow|xleftarrow|xrightleftharpoons|uparrow|downarrow|implies|iff|frac|dfrac|tfrac|sqrt|cdot|times|div|pm|le|leq|ge|geq|ne|neq|approx|equiv|circ|degree|alpha|beta|gamma|delta|Delta|epsilon|theta|lambda|mu|pi|rho|sigma|omega|Omega|sum|int|lim|infty|in|notin|subset|supset|cup|cap|left|right|bullet)\b)/g,
    '\\'
  );

  // 3. Remove stray spaces between \ce / \pu and their opening brace: `\ce {H2O}` -> `\ce{H2O}`
  s = s.replace(/\\(ce|pu)\s+\{/g, '\\$1{');

  // 4. Normalize common malformed chemistry arrow syntax written by AI inside \ce or math
  s = s
    .replace(/\\ce\{([^{}]*?)\s*\\rightarrow\s*([^{}]*?)\}/g, '\\ce{$1 -> $2}')
    .replace(/\\ce\{([^{}]*?)\s*\\rightleftharpoons\s*([^{}]*?)\}/g, '\\ce{$1 <=> $2}')
    .replace(/\\ce\{([^{}]*?)\s*\\uparrow/g, '\\ce{$1 ^')
    .replace(/\\ce\{([^{}]*?)\s*\\downarrow/g, '\\ce{$1 v')
    .replace(/\\degree\b/g, '^\\circ')
    .replace(/\\xrightarrow(?:\[([^\]]*)\])?\{([^}]*)\}/g, (_, opt, cond) => {
      const fix = (str: string) =>
        str
          .replace(/t\^o\b/g, 't^\\circ')
          .replace(/t\^0\b/g, 't^\\circ')
          .replace(/(\d+)\s*\^oC\b/g, '$1^\\circ\\text{C}')
          .replace(/(\d+)\s*°C\b/g, '$1^\\circ\\text{C}');
      return opt !== undefined ? `\\xrightarrow[${fix(opt)}]{${fix(cond)}}` : `\\xrightarrow{${fix(cond)}}`;
    })
    .replace(/\\xrightleftharpoons(?:\[([^\]]*)\])?\{([^}]*)\}/g, (_, opt, cond) => {
      const fix = (str: string) =>
        str
          .replace(/t\^o\b/g, 't^\\circ')
          .replace(/t\^0\b/g, 't^\\circ')
          .replace(/(\d+)\s*\^oC\b/g, '$1^\\circ\\text{C}')
          .replace(/(\d+)\s*°C\b/g, '$1^\\circ\\text{C}');
      return opt !== undefined
        ? `\\xrightleftharpoons[${fix(opt)}]{${fix(cond)}}`
        : `\\xrightleftharpoons{${fix(cond)}}`;
    });

  return s;
}

/**
 * Normalize LaTeX inside a single `\ce{...}` block so mhchem always renders cleanly.
 */
export function normalizeMhchemBody(body: string): string {
  return body
    .trim()
    .replace(/\u2212/g, '-') // Unicode minus to ASCII hyphen inside mhchem
    .replace(/\u2013/g, '-') // en-dash bond to ASCII hyphen inside mhchem
    .replace(/t\^o\b/g, 't^{\\circ}')
    .replace(/t\^0\b/g, 't^{\\circ}')
    .replace(/t°/g, 't^{\\circ}')
    .replace(/°C/g, '^{\\circ}C')
    .replace(/°/g, '^{\\circ}')
    .replace(/\\rightarrow/g, '->')
    .replace(/\\to\b/g, '->')
    .replace(/\\rightleftharpoons/g, '<=>')
    .replace(/\\leftrightarrow/g, '<->')
    .replace(/\\uparrow/g, '^')
    .replace(/\\downarrow/g, 'v')
    .replace(/\(↑\)/g, ' ^')
    .replace(/\(↓\)/g, ' v')
    .replace(/↑/g, ' ^')
    .replace(/↓/g, ' v')
    .replace(/→/g, '->')
    .replace(/⇌/g, '<=>')
    .replace(/⇄/g, '<=>')
    .replace(/\s{2,}/g, ' ');
}

/**
 * Recursively repair corrupted LaTeX strings inside a parsed JSON structure
 * returned by the AI backend.
 */
export function repairLatexInObject<T>(value: T): T {
  if (typeof value === 'string') {
    return repairCorruptedLatex(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => repairLatexInObject(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = repairLatexInObject(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Extract balanced `{...}` expressions following a command like `\ce` or `\pu`.
 * Replaces each match via the provided callback.
 */
export function replaceBalancedCommand(
  text: string,
  command: string,
  replacer: (inner: string, fullMatch: string) => string
): string {
  const token = `\\${command}{`;
  let result = '';
  let idx = 0;

  while (idx < text.length) {
    const start = text.indexOf(token, idx);
    if (start === -1) {
      result += text.slice(idx);
      break;
    }

    // Ensure command is not part of a longer command name (e.g. \center instead of \ce)
    const prevChar = start > 0 ? text[start - 1] : '';
    if (prevChar === '\\') {
      result += text.slice(idx, start + token.length);
      idx = start + token.length;
      continue;
    }

    result += text.slice(idx, start);
    const bodyStart = start + token.length;
    let depth = 1;
    let pos = bodyStart;

    while (pos < text.length && depth > 0) {
      const ch = text[pos];
      if (ch === '\\' && pos + 1 < text.length) {
        pos += 2;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      pos++;
    }

    if (depth === 0) {
      const inner = text.slice(bodyStart, pos - 1);
      const fullMatch = text.slice(start, pos);
      result += replacer(inner, fullMatch);
      idx = pos;
    } else {
      // Unbalanced braces: leave untouched and advance
      result += text.slice(start, bodyStart);
      idx = bodyStart;
    }
  }

  return result;
}

/**
 * Validate whether a plain-text token represents a real chemical formula
 * (avoids false positives on English/Vietnamese words, years, HTML5, MP4, A1, B2, etc.).
 */
function parsePlainChemicalFormula(raw: string): {
  isValid: boolean;
  html: string;
  unicode: string;
} {
  const invalid = { isValid: false, html: raw, unicode: raw };
  if (!raw || raw.length < 2) return invalid;

  // Reject bare numbers or 4-digit year suffixes like H2024, CO2025
  if (/^\d/.test(raw) || /\d{4,}$/.test(raw)) return invalid;

  // Separate optional trailing physical state suffix: (s), (l), (g), (aq)
  let working = raw;
  let stateHtml = '';
  let stateUnicode = '';
  const stateMatch = working.match(/\((aq|s|l|g)\)$/);
  if (stateMatch) {
    stateHtml = `(<i>${stateMatch[1]}</i>)`;
    stateUnicode = `(${stateMatch[1]})`;
    working = working.slice(0, -stateMatch[0].length);
  }

  // Allow optional leading/trailing polymer bond hyphens: -(HN-[CH2]5-CO)-n or -(CH2-CH2)n-
  let prefixBondHtml = '';
  let prefixBondUni = '';
  let suffixBondHtml = '';
  let suffixBondUni = '';
  if (/^[-–]\(/.test(working)) {
    prefixBondHtml = '–';
    prefixBondUni = '-';
    working = working.slice(1);
  }
  if (/[-–]$/.test(working) && /\)(?:\d+|n)[-–]$/.test(working)) {
    suffixBondHtml = '–';
    suffixBondUni = '-';
    working = working.slice(0, -1);
  }

  // Separate trailing explicit ion charge like ^2-, ^3+, ^+, ^-, OR organic carbocation/carbanion like (CH3)3C+, (CH3)2CH-
  let core = working;
  let charge = '';
  const caretChargeMatch = core.match(/\^(\d*[+\-−])$/);
  if (caretChargeMatch) {
    charge = caretChargeMatch[1].replace('-', '−');
    core = core.slice(0, -caretChargeMatch[0].length);
  } else if (
    KNOWN_CARETLESS_IONS.has(working) ||
    /^\[.+\]\d*[+\-−]$/.test(working) ||
    /^\(CH3\)\d*(?:C|CH)[+\-−]$/.test(working) ||
    /^\(CH2\)\d*C[+\-−]$/.test(working) ||
    /^C[+\-−]$/.test(working)
  ) {
    const caretlessMatch = working.match(/(\d*[+\-−])$/);
    if (caretlessMatch) {
      charge = caretlessMatch[1].replace('-', '−');
      core = core.slice(0, -caretlessMatch[0].length);
    }
  } else if (/[+\-−]$/.test(working) && !working.endsWith('-') && !working.endsWith('–')) {
    return invalid;
  }

  if (!core) return invalid;

  // Allow plain single element with state like Zn(s), Cu(s), Mg(s), Ag(s), C(s)
  if (stateHtml && VALID_ELEMENTS.has(core) && !charge) {
    return {
      isValid: true,
      html: `${prefixBondHtml}${core}${stateHtml}${suffixBondHtml}`,
      unicode: `${prefixBondUni}${core}${stateUnicode}${suffixBondUni}`,
    };
  }

  // Parse core as alternating groups, elements, optional digits, optional bond '-', '='
  let i = 0;
  const distinctElements = new Set<string>();
  let hasDigit = false;
  let hasGroup = false;
  let hasStructuralN = false;
  let html = '';
  let unicode = '';

  while (i < core.length) {
    const ch = core[i];

    if (ch === '(' || ch === ')' || ch === '[' || ch === ']') {
      hasGroup = true;
      html += ch;
      unicode += ch;
      i++;
      // Optional subscript right after closing paren/bracket: (OH)2, (C6H10O5)n, [Cu(NH3)4]2+, [CH2]5
      if (ch === ')' || ch === ']') {
        const subMatch = core.slice(i).match(/^(\d+|n)(?=$|[^a-z])/);
        if (subMatch && subMatch[1]) {
          if (subMatch[1] === 'n') {
            const nextChar = core[i + 1];
            if (!nextChar || !/[a-z]/.test(nextChar)) {
              hasStructuralN = true;
              html += '<sub><i>n</i></sub>';
              unicode += 'ₙ';
              i += 1;
            }
          } else {
            hasDigit = true;
            html += `<sub>${subMatch[1]}</sub>`;
            unicode += toUnicodeSub(subMatch[1]);
            i += subMatch[1].length;
          }
        }
      }
      continue;
    }

    if (ch === '-' || ch === '–' || ch === '=') {
      if (i === 0 || i === core.length - 1) return invalid;
      html += ch === '=' ? '=' : '–';
      unicode += ch === '=' ? '=' : '-';
      i++;
      continue;
    }

    // Parse element symbol: uppercase + optional single lowercase
    const elemMatch = core.slice(i).match(/^([A-Z][a-z]?)/);
    if (!elemMatch) return invalid;
    const elem = elemMatch[1];
    if (!VALID_ELEMENTS.has(elem)) return invalid;
    distinctElements.add(elem);
    html += elem;
    unicode += elem;
    i += elem.length;

    // Optional stoichiometric subscript digits
    const digitMatch = core.slice(i).match(/^(\d+)/);
    if (digitMatch) {
      hasDigit = true;
      html += `<sub>${digitMatch[1]}</sub>`;
      unicode += toUnicodeSub(digitMatch[1]);
      i += digitMatch[1].length;
    }
  }

  // Must actually look like a chemical formula/ion, not a normal acronym/word
  const hasCharge = charge.length > 0;
  const isElementalMolecule = ELEMENTAL_MOLECULES.has(core);
  const isValidFormula =
    hasCharge ||
    hasStructuralN ||
    isElementalMolecule ||
    (stateHtml && distinctElements.size >= 1) ||
    (hasDigit && distinctElements.size >= 2) ||
    (hasGroup && hasDigit && distinctElements.size >= 1);

  if (!isValidFormula) return invalid;

  if (hasCharge) {
    html += `<sup>${charge}</sup>`;
    unicode += toUnicodeSup(charge);
  }

  return {
    isValid: true,
    html: `${prefixBondHtml}${html}${stateHtml}${suffixBondHtml}`,
    unicode: `${prefixBondUni}${unicode}${stateUnicode}${suffixBondUni}`,
  };
}

/**
 * Format an individual chemical formula fragment for inside arrow conditions or plain text.
 */
function formatTokenChemistry(part: string): { html: string; unicode: string } {
  // Handle optional leading stoichiometric coefficient attached to formula, e.g. 2H2O, 3CO2, nSO3, nH2O
  const coeffMatch = part.match(/^(\d+|n)([A-Z\(].*)$/);
  if (coeffMatch) {
    const parsed = parsePlainChemicalFormula(coeffMatch[2]);
    if (parsed.isValid) {
      const prefixHtml = coeffMatch[1] === 'n' ? '<i>n</i>' : coeffMatch[1];
      return { html: prefixHtml + parsed.html, unicode: coeffMatch[1] + parsed.unicode };
    }
  }

  // Handle optional surrounding parentheses around a formula, e.g. (CH3COOC2H5)
  const wrappedMatch = part.match(/^(\()(.+)(\))$/);
  if (wrappedMatch) {
    const innerCheck = parsePlainChemicalFormula(wrappedMatch[2]);
    if (innerCheck.isValid) {
      return { html: `(${innerCheck.html})`, unicode: `(${innerCheck.unicode})` };
    }
  }

  const parsed = parsePlainChemicalFormula(part);
  if (parsed.isValid) return { html: parsed.html, unicode: parsed.unicode };

  return { html: part, unicode: part };
}

/**
 * Format a compact or spaced electron configuration like `1s22s22p63s23p2` or `1s2 2s2 2p6 3s2 3p2`.
 */
function formatElectronConfigsHtml(text: string): string {
  // Match chemically valid subshells (s<=2, p<=6, d<=10, f<=14) so compact strings like 1s22s22p63s23p2 split accurately
  const subshellUnit = '[1-7](?:s[0-2]|p[0-6]|d(?:10|[0-9])|f(?:1[0-4]|[0-9]))';
  const subshellSeqRegex = new RegExp(`(?<![A-Za-z0-9])(${subshellUnit}(?:\\s?${subshellUnit})+)(?![A-Za-z0-9])`, 'g');
  return text.replace(subshellSeqRegex, (seq) =>
    seq.replace(/([1-7][spdf])(1[0-4]|\d)(?=[1-7][spdf]|\s|$)/g, '$1<sup>$2</sup>')
  );
}

/**
 * Convert a plain-text conditional arrow (e.g. `->[H3PO4, t°]` or `->[điện phân][có màng ngăn]` or `<=>[t°]`)
 * into clean inline-flex stacked HTML matching official MoET exam layout.
 */
function buildStackedArrowHtml(isReversible: boolean, topRaw: string, bottomRaw?: string): string {
  const formatCond = (txt: string) => {
    const cleaned = txt
      .trim()
      .replace(/\bt\^o\b|\bt\^0\b/g, 't°')
      .replace(/(\d+)\s*\^oC\b/g, '$1°C');
    // Format embedded chemical formulas inside condition (e.g. H3PO4, KMnO4(aq), HCl(aq))
    return cleaned
      .split(/(&[a-zA-Z0-9#]+;|[\s,;:+·•]+)/)
      .map((tok) => {
        if (!tok || /^&[a-zA-Z0-9#]+;$/.test(tok) || /^[\s,;:+·•]+$/.test(tok)) return tok;
        return formatTokenChemistry(tok).html;
      })
      .join('');
  };

  const topHtml = topRaw ? formatCond(topRaw) : '';
  const botHtml = bottomRaw ? formatCond(bottomRaw) : '';
  const glyph = isReversible ? '⇌' : '⟶';
  const minW = Math.max(topRaw.length, (bottomRaw || '').length, 4) > 10 ? 'min-w-[4.5rem]' : 'min-w-[2.4rem]';

  return `<span class="chem-arrow ${minW}"><span class="chem-arrow-top">${topHtml || '&nbsp;'}</span><span class="chem-arrow-sym">${glyph}</span>${botHtml ? `<span class="chem-arrow-bot">${botHtml}</span>` : ''}</span>`;
}

/**
 * Convert unwrapped plain-text chemical arrows, conditions, thermodynamic symbols,
 * electron configurations, units, and formulas inside an already HTML-escaped plain-text
 * segment into crisp HTML using `<sub>`, `<sup>`, and stacked Unicode reaction arrows.
 */
export function formatPlainChemistryHtml(escapedText: string): string {
  if (!escapedText) return '';

  const stashed: string[] = [];
  const stash = (html: string): string => {
    const tok = `\uE002CH${stashed.length}\uE003`;
    stashed.push(html);
    return tok;
  };

  let s = escapedText;

  // 1. Stash existing safe inline HTML tags (e.g. <u>, </u>, <i>, <b>, <sub>, <sup>, <br>)
  s = s.replace(/<\/?(?:u|b|i|strong|em|sub|sup|br)(?:\s*\/)?>/gi, (tag) => stash(tag));

  // 2. Conditional reaction arrows: `<=>[top][bot]`, `<=>[top]`, `->[top][bot]`, `->[top]`
  s = s.replace(/&lt;=&gt;\[([^\]]+)\](?:\[([^\]]+)\])?/g, (_, top, bot) =>
    stash(buildStackedArrowHtml(true, top, bot))
  );
  s = s.replace(/(?:--&gt;|-&gt;)\[([^\]]+)\](?:\[([^\]]+)\])?/g, (_, top, bot) =>
    stash(buildStackedArrowHtml(false, top, bot))
  );

  // 3. Simple reaction arrows & markers in escaped plain text
  s = s
    .replace(/&lt;==&gt;|&lt;--&gt;|&lt;=&gt;/g, ' ⇌ ')
    .replace(/--&gt;|=&gt;/g, ' → ')
    .replace(/(\s)-&gt;(\s)/g, '$1→$2')
    .replace(/([A-Za-z0-9\)\]])-&gt;([A-Za-z0-9\(\[])/g, '$1 → $2')
    .replace(/\(↑\)|\(\^\)/g, '↑')
    .replace(/\(↓\)/g, '↓')
    .replace(/\bt\^o\b|\bt\^0\b/g, 't°')
    .replace(/(\d+)\s*\^oC\b/g, '$1°C');

  // 4. Thermodynamic & electrochemical symbols (ΔfH°298, ΔrH°298, E°pin, E°1, E°2, K_C)
  s = s
    .replace(/Δ_?([fr])H\^?(?:°|o|\\circ)_?(\d{3})/g, (_, kind, temp) =>
      stash(`Δ<sub>${kind}</sub>H°<sub>${temp}</sub>`)
    )
    .replace(/E(?:°|\^o|\^°)_?(pin|cathode|anode|1|2)\b/g, (_, sub) =>
      stash(`E°<sub>${sub}</sub>`)
    );

  // 5. Electron configurations (1s22s22p63s23p2 or 1s2 2s2 2p6 3s2 3p2)
  s = formatElectronConfigsHtml(s);
  s = s.replace(/<\/?sup>/gi, (tag) => stash(tag));

  // 6. Units & scientific notation with caret exponents (mol·L^-1, kJ·mol^-1, cm^-1, 10^-2)
  s = s.replace(
    /((?:mol|kJ|J|g|kg|L|mL|cm|dm|m|s|min|h|10))\^(-?\d+[+\-−]?)/g,
    (_, base, exp) => stash(`${base}<sup>${String(exp).replace('-', '−')}</sup>`)
  );

  // 7. Tokenize remaining plain text and format chemical formulas, ions, complexes, and states
  const parts = s.split(/(\uE002CH\d+\uE003|&[a-zA-Z0-9#]+;|[\s,;:.!?·•/“”"'‘’<>→⇌↑↓=]+)/);
  const formatted = parts.map((part) => {
    if (
      !part ||
      /^\uE002CH\d+\uE003$/.test(part) ||
      /^&[a-zA-Z0-9#]+;$/.test(part) ||
      /^[\s,;:.!?·•/“”"'‘’<>→⇌↑↓=]+$/.test(part)
    ) {
      return part;
    }
    return formatTokenChemistry(part).html;
  });

  s = formatted.join('');

  // 8. Restore stashed tags, stacked arrows, thermodynamic symbols, and units
  return s.replace(/\uE002CH(\d+)\uE003/g, (_, idx) => stashed[Number(idx)] ?? '');
}

/**
 * Convert chemical/LaTeX formulas inside a string to clean readable Unicode
 * for plain-text exports such as Microsoft Word (.docx).
 */
export function cleanChemistryAndLatexForWord(text: string): string {
  if (!text) return '';

  let s = repairCorruptedLatex(text);

  // Convert \ce{...} and \pu{...} using balanced brace extraction
  s = replaceBalancedCommand(s, 'ce', (inner) => {
    let body = normalizeMhchemBody(inner)
      .replace(/t\^\{\\circ\}|t\^\\circ/g, 't°')
      .replace(/\^\{\\circ\}C|\^\\circ C/g, '°C')
      .replace(/\^\{\\circ\}|\^\\circ/g, '°')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/->\[([^\]]*)\]\[([^\]]*)\]/g, (_, top, bot) => ` →(${top}; ${bot}) `)
      .replace(/<=>\[([^\]]*)\]\[([^\]]*)\]/g, (_, top, bot) => ` ⇌(${top}; ${bot}) `)
      .replace(/->\[([^\]]*)\]/g, (_, cond) => ` →(${cond}) `)
      .replace(/<=>\[([^\]]*)\]/g, (_, cond) => ` ⇌(${cond}) `)
      .replace(/->/g, ' → ')
      .replace(/<=>/g, ' ⇌ ')
      .replace(/<->/g, ' ⇄ ')
      .replace(/\s+\^\s*(?=$|[,\.;\s+])/g, '↑')
      .replace(/\s+v\s*(?=$|[,\.;\s+])/g, '↓')
      .replace(/\^\{([^}]+)\}/g, (_, sup) => toUnicodeSup(sup))
      .replace(/\^(\d*[+\-−])/g, (_, sup) => toUnicodeSup(sup))
      .replace(/_\{([^}]+)\}/g, (_, sub) => toUnicodeSub(sub))
      .replace(/([A-Za-z\)\]])(\d+)/g, (_, base, digits) => base + toUnicodeSub(digits));
    return body.replace(/\s{2,}/g, ' ').trim();
  });

  s = replaceBalancedCommand(s, 'pu', (inner) =>
    inner
      .replace(/\*/g, '·')
      .replace(/\^\{([^}]+)\}/g, (_, sup) => toUnicodeSup(sup))
      .replace(/\^(-?\d+)/g, (_, sup) => toUnicodeSup(sup))
      .trim()
  );

  // Remove math delimiters
  s = s
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\\\[|\\\]|\\\(|\\\)/g, '');

  // Convert common LaTeX wrappers & arrows
  s = replaceBalancedCommand(s, 'text', (inner) => inner);
  s = replaceBalancedCommand(s, 'textrm', (inner) => inner);
  s = replaceBalancedCommand(s, 'mathrm', (inner) => inner);
  s = replaceBalancedCommand(s, 'textbf', (inner) => inner);
  s = replaceBalancedCommand(s, 'textit', (inner) => inner);
  s = s
    .replace(/\\xrightarrow\[([^\]]*)\]\{([^}]+)\}/g, ' →($2; $1) ')
    .replace(/\\xrightarrow\{([^}]+)\}/g, ' →($1) ')
    .replace(/\\xrightleftharpoons\[([^\]]*)\]\{([^}]+)\}/g, ' ⇌($2; $1) ')
    .replace(/\\xrightleftharpoons\{([^}]+)\}/g, ' ⇌($1) ')
    .replace(/\\rightleftharpoons/g, ' ⇌ ')
    .replace(/\\leftrightarrow/g, ' ⇄ ')
    .replace(/\\rightarrow|\\to\b/g, ' → ')
    .replace(/\\leftarrow/g, ' ← ')
    .replace(/\\uparrow/g, '↑')
    .replace(/\\downarrow/g, '↓')
    .replace(/\^\{\\circ\}|\^\\circ/g, '°')
    .replace(/\\circ/g, '°')
    .replace(/\\bullet/g, '•')
    .replace(/\\cdot/g, ' · ')
    .replace(/\\times/g, ' × ')
    .replace(/\\div/g, ' ÷ ')
    .replace(/\\pm/g, ' ± ')
    .replace(/\\le\b|\\leq\b/g, ' ≤ ')
    .replace(/\\ge\b|\\geq\b/g, ' ≥ ')
    .replace(/\\ne\b|\\neq\b/g, ' ≠ ')
    .replace(/\\approx/g, ' ≈ ')
    .replace(/\\in\b/g, ' ∈ ')
    .replace(/\\notin\b/g, ' ∉ ')
    .replace(/\\subset/g, ' ⊂ ')
    .replace(/\\supset/g, ' ⊃ ')
    .replace(/\\cup/g, ' ∪ ')
    .replace(/\\cap/g, ' ∩ ')
    .replace(/\\infty/g, ' ∞ ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\iff/g, ' ⇔ ')
    .replace(/\\implies/g, ' ⇒ ')
    .replace(/\\d?frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\([ %])/g, '$1');

  // Convert remaining LaTeX sub/superscripts (keep word subscripts like _{pin} readable)
  s = s
    .replace(/\^\{([^}]+)\}/g, (_, sup) => toUnicodeSup(sup))
    .replace(/\^(\d*[+\-−])/g, (_, sup) => toUnicodeSup(sup))
    .replace(/\^(-?[0-9n]+)/g, (_, sup) => toUnicodeSup(sup))
    .replace(/_\{([^}]+)\}/g, (_, sub) => (/^[a-zA-Z]{2,}$/.test(sub) ? `_${sub}` : toUnicodeSub(sub)))
    .replace(/_([0-9nfr]+)/g, (_, sub) => toUnicodeSub(sub));

  // Also convert plain-text reaction arrows & chemical formulas to Unicode
  s = s
    .replace(/<==>|-->/g, (m) => (m === '<==>' ? ' ⇌ ' : ' → '))
    .replace(/<=>/g, ' ⇌ ')
    .replace(/(\s)->(\s)/g, '$1→$2')
    .replace(/\(↑\)/g, '↑')
    .replace(/\(↓\)/g, '↓');

  const tokens = s.split(/([\s,;:.!?·•/“”"'‘’<>→⇌↑↓=]+)/);
  s = tokens
    .map((tok) => {
      if (!tok || /^[\s,;:.!?·•/“”"'‘’<>→⇌↑↓=]+$/.test(tok)) return tok;
      return formatTokenChemistry(tok).unicode;
    })
    .join('');

  return s.replace(/ {2,}/g, ' ');
}
