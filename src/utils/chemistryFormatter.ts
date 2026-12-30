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

// Explicit (core, charge) splits for common ions written without '^' so subscripts aren't swallowed as charges
const KNOWN_CARETLESS_ION_CHARGES: Record<string, { core: string; charge: string }> = {
  'H+': { core: 'H', charge: '+' },
  'Li+': { core: 'Li', charge: '+' },
  'Na+': { core: 'Na', charge: '+' },
  'K+': { core: 'K', charge: '+' },
  'Ag+': { core: 'Ag', charge: '+' },
  'Cu+': { core: 'Cu', charge: '+' },
  'NH4+': { core: 'NH4', charge: '+' },
  'H3O+': { core: 'H3O', charge: '+' },
  'Mg2+': { core: 'Mg', charge: '2+' },
  'Ca2+': { core: 'Ca', charge: '2+' },
  'Ba2+': { core: 'Ba', charge: '2+' },
  'Zn2+': { core: 'Zn', charge: '2+' },
  'Cu2+': { core: 'Cu', charge: '2+' },
  'Fe2+': { core: 'Fe', charge: '2+' },
  'Pb2+': { core: 'Pb', charge: '2+' },
  'Mn2+': { core: 'Mn', charge: '2+' },
  'Ni2+': { core: 'Ni', charge: '2+' },
  'Sn2+': { core: 'Sn', charge: '2+' },
  'Hg2+': { core: 'Hg', charge: '2+' },
  'Al3+': { core: 'Al', charge: '3+' },
  'Fe3+': { core: 'Fe', charge: '3+' },
  'Cr3+': { core: 'Cr', charge: '3+' },
  'Au3+': { core: 'Au', charge: '3+' },
  'F-': { core: 'F', charge: '−' },
  'Cl-': { core: 'Cl', charge: '−' },
  'Br-': { core: 'Br', charge: '−' },
  'I-': { core: 'I', charge: '−' },
  'OH-': { core: 'OH', charge: '−' },
  'NO3-': { core: 'NO3', charge: '−' },
  'NO2-': { core: 'NO2', charge: '−' },
  'HCO3-': { core: 'HCO3', charge: '−' },
  'HSO4-': { core: 'HSO4', charge: '−' },
  'HSO3-': { core: 'HSO3', charge: '−' },
  'CH3COO-': { core: 'CH3COO', charge: '−' },
  'C6H5COO-': { core: 'C6H5COO', charge: '−' },
  'HCOO-': { core: 'HCOO', charge: '−' },
  'HS-': { core: 'HS', charge: '−' },
  'MnO4-': { core: 'MnO4', charge: '−' },
  'O2-': { core: 'O', charge: '2−' },
  'S2-': { core: 'S', charge: '2−' },
  'SO42-': { core: 'SO4', charge: '2−' },
  'SO32-': { core: 'SO3', charge: '2−' },
  'CO32-': { core: 'CO3', charge: '2−' },
  'SiO32-': { core: 'SiO3', charge: '2−' },
  'CrO42-': { core: 'CrO4', charge: '2−' },
  'Cr2O72-': { core: 'Cr2O7', charge: '2−' },
  'N3-': { core: 'N', charge: '3−' },
  'P3-': { core: 'P', charge: '3−' },
  'PO43-': { core: 'PO4', charge: '3−' },
};

const TECH_ACRONYM_BLOCKLIST = new Set([
  'CSS3', 'CSS4', 'HTML5', 'MP3', 'MP4', 'PS4', 'PS5', 'OS2', 'HTTPS2', 'HTTP2', 'HTTP3', 'IPV4', 'IPV6', 'CS2024',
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

  // Reject bare numbers, tech acronyms (CSS3, HTML5, MP4), or 4-digit year suffixes like H2024, CO2025
  if (/^\d/.test(raw) || /\d{4,}$/.test(raw) || TECH_ACRONYM_BLOCKLIST.has(raw.toUpperCase())) return invalid;

  // Separate optional trailing physical state suffix: (s), (l), (g), (aq), (r), (k), (dd) or [l], [s], [g], [aq]
  let working = raw;
  let stateHtml = '';
  let stateUnicode = '';
  const stateMatch = working.match(/(?:\((aq|s|l|g|dd|r|k)\)|\[(aq|s|l|g)\])$/);
  if (stateMatch) {
    const st = stateMatch[1] || stateMatch[2];
    stateHtml = `(<i>${st}</i>)`;
    stateUnicode = `(${st})`;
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

  // Separate trailing explicit ion charge like ^2-, ^3+, ^+, ^-, OR known caretless ions (NH4+, NO3-, SO42-, ...)
  let core = working;
  let charge = '';
  const caretChargeMatch = core.match(/\^(\d*[+\-−])$/);
  const normalizedWorking = working.replace(/−/g, '-');
  if (caretChargeMatch) {
    charge = caretChargeMatch[1].replace('-', '−');
    core = core.slice(0, -caretChargeMatch[0].length);
  } else if (KNOWN_CARETLESS_ION_CHARGES[normalizedWorking]) {
    core = KNOWN_CARETLESS_ION_CHARGES[normalizedWorking].core;
    charge = KNOWN_CARETLESS_ION_CHARGES[normalizedWorking].charge;
  } else if (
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

  // Reject Vietnamese-only state tags like (r), (k), (dd) if the core isn't already a multi-element/molecule formula
  if (stateMatch && (stateMatch[1] === 'r' || stateMatch[1] === 'k' || stateMatch[1] === 'dd') && !/\d/.test(core)) {
    return invalid;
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

    if (ch === '-' || ch === '–' || ch === '=' || ch === '≡') {
      if (i === 0 || i === core.length - 1) return invalid;
      html += ch === '=' ? '=' : ch === '≡' ? '≡' : '–';
      unicode += ch === '=' ? '=' : ch === '≡' ? '≡' : '-';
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
 * Check whether a plain string is a valid chemical formula (strictly multi-element with digits,
 * or a known elemental molecule like O2, H2, N2, Cl2 when allowed).
 */
export function isPlainChemicalFormula(raw: string, requireMultiElement = false): boolean {
  const parsed = parsePlainChemicalFormula(raw);
  if (!parsed.isValid) return false;
  if (!requireMultiElement) return true;
  if (ELEMENTAL_MOLECULES.has(raw)) return false;
  // Require at least two distinct uppercase element starts and at least one digit
  const elems = raw.match(/[A-Z][a-z]?/g) || [];
  return new Set(elems).size >= 2 && /\d/.test(raw);
}

/**
 * Format bare chemical formulas that were mistakenly placed inside LaTeX math mode ($...$)
 * without `\ce{...}` (e.g. `$C2H5OH$`, `$\text{C2H5OH}$`, `$CH3COOH + C2H5OH -> CH3COOC2H5 + H2O$`).
 * Leaves existing `\ce{...}`, `\pu{...}`, and standard math expressions untouched.
 */
export function normalizeBareChemistryInLatex(tex: string): string {
  if (!tex || !/\d/.test(tex)) return tex;

  const stashed: string[] = [];
  const stash = (s: string) => {
    const tok = `\uE004LX${stashed.length}\uE005`;
    stashed.push(s);
    return tok;
  };

  // 1. Protect existing \ce{...} and \pu{...} blocks so we never double-wrap them
  let s = replaceBalancedCommand(tex, 'ce', (_, full) => stash(full));
  s = replaceBalancedCommand(s, 'pu', (_, full) => stash(full));

  // 2. Convert \text{C2H5OH} / \mathrm{C2H5OH} / \textrm{C2H5OH} -> \ce{C2H5OH}
  for (const cmd of ['text', 'mathrm', 'textrm']) {
    s = replaceBalancedCommand(s, cmd, (inner, full) => {
      const trimmed = inner.trim();
      if (!trimmed || trimmed.includes('_') || trimmed.includes('^')) return full;
      const coeff = trimmed.match(/^(\d+)([A-Z\(].*)$/);
      if (coeff && parsePlainChemicalFormula(coeff[2]).isValid) {
        return stash(`${coeff[1]}\\ce{${normalizeMhchemBody(coeff[2])}}`);
      }
      if (parsePlainChemicalFormula(trimmed).isValid) {
        return stash(`\\ce{${normalizeMhchemBody(trimmed)}}`);
      }
      return full;
    });
  }

  // 3. Detect if this math block looks like a chemistry equation or contains a multi-element formula
  const hasChemArrow = /\\rightarrow|\\rightleftharpoons|\\xrightarrow|\\xrightleftharpoons|<=>|->|→|⇌/.test(s);
  const rawTokens = s.split(/(\uE004LX\d+\uE005|\\[a-zA-Z]+|[\s,;:+*=(){}<>→⇌↑↓]+)/);
  const hasMultiElemChem = rawTokens.some((tok) => {
    if (!tok || /^(\uE004LX\d+\uE005|\\)/.test(tok)) return false;
    const stripped = tok.replace(/^\d+(?=[A-Z])/, '');
    return isPlainChemicalFormula(stripped, true);
  });

  if (hasChemArrow || hasMultiElemChem || /\uE004LX/.test(s)) {
    let prevTok = '';
    const transformed = rawTokens.map((tok) => {
      if (!tok) return tok;
      if (/^(\uE004LX\d+\uE005|\\[a-zA-Z]+|[\s,;:+*=(){}<>→⇌↑↓]+)$/.test(tok)) {
        if (tok.trim()) prevTok = tok;
        return tok;
      }
      // Do not touch tokens already using LaTeX subscript/superscript syntax
      if (tok.includes('_') || tok.includes('^') || prevTok === '_' || prevTok === '^') {
        prevTok = tok;
        return tok;
      }
      const allowElemental = hasChemArrow || hasMultiElemChem;
      const coeff = tok.match(/^(\d+)([A-Z\(].*)$/);
      if (coeff) {
        const isMulti = isPlainChemicalFormula(coeff[2], true);
        const isElem = allowElemental && ELEMENTAL_MOLECULES.has(coeff[2]);
        if (isMulti || isElem) {
          prevTok = tok;
          return `${coeff[1]}\\ce{${coeff[2]}}`;
        }
      }
      const isMulti = isPlainChemicalFormula(tok, true);
      const isElem = allowElemental && ELEMENTAL_MOLECULES.has(tok);
      if (isMulti || isElem) {
        prevTok = tok;
        return `\\ce{${tok}}`;
      }
      prevTok = tok;
      return tok;
    });
    s = transformed.join('');
  }

  return s.replace(/\uE004LX(\d+)\uE005/g, (_, idx) => stashed[Number(idx)] ?? '');
}

/**
 * Format an individual chemical formula fragment for inside arrow conditions or plain text.
 */
function formatTokenChemistry(part: string, depth = 0): { html: string; unicode: string } {
  if (!part || depth > 4) return { html: part, unicode: part };

  // 1. Handle optional leading stoichiometric coefficient attached to formula, e.g. 2H2O, 3CO2, nSO3, nH2O
  const coeffMatch = part.match(/^(\d+|n)([A-Z\(].*)$/);
  if (coeffMatch) {
    const parsed = parsePlainChemicalFormula(coeffMatch[2]);
    if (parsed.isValid) {
      const prefixHtml = coeffMatch[1] === 'n' ? '<i>n</i>' : coeffMatch[1];
      return { html: prefixHtml + parsed.html, unicode: coeffMatch[1] + parsed.unicode };
    }
  }

  // 2. Direct valid formula / ion / complex / state
  const direct = parsePlainChemicalFormula(part);
  if (direct.isValid) return { html: direct.html, unicode: direct.unicode };

  // 3. Unwrap surrounding balanced parentheses/brackets/braces, e.g. (C2H5OH), {C2H5OH}, [C2H5OH]
  const wrappedMatch = part.match(/^(\(|\[|\{)(.+)(\)|\]|\})$/);
  if (
    wrappedMatch &&
    ((wrappedMatch[1] === '(' && wrappedMatch[3] === ')') ||
      (wrappedMatch[1] === '[' && wrappedMatch[3] === ']') ||
      (wrappedMatch[1] === '{' && wrappedMatch[3] === '}'))
  ) {
    const inner = formatTokenChemistry(wrappedMatch[2], depth + 1);
    return {
      html: `${wrappedMatch[1]}${inner.html}${wrappedMatch[3]}`,
      unicode: `${wrappedMatch[1]}${inner.unicode}${wrappedMatch[3]}`,
    };
  }

  // 4. Strip leading/trailing unmatched punctuation/dashes/emphasis chars (e.g. `C2H5OH–`, `(C2H5OH`, `C2H5OH)`)
  const edgeMatch = part.match(/^([\(\[\{*“”"'‘’`~—–\-]+)?(.+?)([\)\]\}\*“”"'‘’`~—–\-]+)?$/);
  if (edgeMatch && (edgeMatch[1] || edgeMatch[3])) {
    const lead = edgeMatch[1] || '';
    const mid = edgeMatch[2];
    const trail = edgeMatch[3] || '';
    if (mid !== part) {
      const inner = formatTokenChemistry(mid, depth + 1);
      if (inner.html !== mid || inner.unicode !== mid) {
        return {
          html: lead + inner.html + trail,
          unicode: lead + inner.unicode + trail,
        };
      }
    }
  }

  // 5. Split attached reaction '+' without spaces (e.g. C2H5OH+Na, C2H5OH+3O2, CH3COOH+C2H5OH)
  // Does NOT split ion charges at the end of a token like Fe3+, Cu2+, NH4+
  if (/(?<=[A-Za-z0-9\)\]])\+(?=[A-Z0-9\(])/.test(part)) {
    const segs = part.split(/(\+)/);
    if (segs.length > 1) {
      let changed = false;
      const mapped = segs.map((seg) => {
        if (seg === '+') return { html: '+', unicode: '+' };
        const res = formatTokenChemistry(seg, depth + 1);
        if (res.html !== seg || res.unicode !== seg) changed = true;
        return res;
      });
      if (changed) {
        return {
          html: mapped.map((m) => m.html).join(''),
          unicode: mapped.map((m) => m.unicode).join(''),
        };
      }
    }
  }

  // 6. Subscripted variable prefixes like m_C2H5OH, n_C2H5OH, V_CO2, C_H2SO4, M_NaOH
  const varSubMatch = part.match(/^([mnCVMdρp])_([A-Za-z0-9\(\)\[\]]+)$/);
  if (varSubMatch) {
    const right = formatTokenChemistry(varSubMatch[2], depth + 1);
    if (right.html !== varSubMatch[2] || right.unicode !== varSubMatch[2]) {
      return {
        html: `${varSubMatch[1]}_${right.html}`,
        unicode: `${varSubMatch[1]}_${right.unicode}`,
      };
    }
  }

  // 7. Word directly followed by parenthesized formula, e.g. etanol(C2H5OH)
  const wordParenMatch = part.match(/^([^\(\)]+)\(([^\(\)]+)\)$/);
  if (wordParenMatch) {
    const inner = formatTokenChemistry(wordParenMatch[2], depth + 1);
    if (inner.html !== wordParenMatch[2] || inner.unicode !== wordParenMatch[2]) {
      return {
        html: `${wordParenMatch[1]}(${inner.html})`,
        unicode: `${wordParenMatch[1]}(${inner.unicode})`,
      };
    }
  }

  // 8. Label prefix followed by ')', e.g. a)C2H5OH or (1)C2H5OH
  const prefixParenMatch = part.match(/^([A-Za-z0-9\(]+\))(.+)$/);
  if (prefixParenMatch) {
    const right = formatTokenChemistry(prefixParenMatch[2], depth + 1);
    if (right.html !== prefixParenMatch[2] || right.unicode !== prefixParenMatch[2]) {
      return {
        html: `${prefixParenMatch[1]}${right.html}`,
        unicode: `${prefixParenMatch[1]}${right.unicode}`,
      };
    }
  }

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
  const parts = s.split(/(\uE002CH\d+\uE003|&[a-zA-Z0-9#]+;|[\s,;:.!?·•/*~—“”"'‘’<>→⇌↑↓=]+)/);
  const formatted = parts.map((part) => {
    if (
      !part ||
      /^\uE002CH\d+\uE003$/.test(part) ||
      /^&[a-zA-Z0-9#]+;$/.test(part) ||
      /^[\s,;:.!?·•/*~—“”"'‘’<>→⇌↑↓=]+$/.test(part)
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
    .replace(/([A-Za-z0-9\)\]])->([A-Za-z0-9\(\[])/g, '$1 → $2')
    .replace(/\(↑\)/g, '↑')
    .replace(/\(↓\)/g, '↓');

  const tokens = s.split(/([\s,;:.!?·•/*~—“”"'‘’<>→⇌↑↓=]+)/);
  s = tokens
    .map((tok) => {
      if (!tok || /^[\s,;:.!?·•/*~—“”"'‘’<>→⇌↑↓=]+$/.test(tok)) return tok;
      return formatTokenChemistry(tok).unicode;
    })
    .join('');

  return s.replace(/ {2,}/g, ' ');
}
