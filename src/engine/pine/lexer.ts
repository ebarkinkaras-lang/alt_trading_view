import type { ScriptDiagnostic } from '../../types/market';

export type PineTokenType =
  | 'number'
  | 'string'
  | 'color'
  | 'ident'
  | 'keyword'
  | 'op'
  | 'dot'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'comma'
  | 'question'
  | 'colon'
  | 'assign'
  | 'arrow'
  | 'newline'
  | 'indent'
  | 'dedent'
  | 'eof';

export interface PineToken {
  type: PineTokenType;
  value: string;
  line: number; // 1-based
  col: number; // 1-based
  endCol: number; // 1-based exclusive
}

export const PINE_KEYWORDS = new Set([
  'var',
  'varip',
  'const',
  'if',
  'else',
  'for',
  'to',
  'by',
  'in',
  'while',
  'switch',
  'break',
  'continue',
  'return',
  'type',
  'method',
  'export',
  'import',
  'as',
  'and',
  'or',
  'not',
  'true',
  'false',
  'na',
]);

export function detectPineVersion(code: string): 6 | 5 | 4 | null {
  const m = code.match(/\/\/@version\s*=\s*(4|5|6)\b/i);
  if (m) {
    return parseInt(m[1], 10) as 6 | 5 | 4;
  }
  if (isPineScript(code)) {
    return 6;
  }
  return null;
}

export function isPineScript(code: string): boolean {
  const src = code.trim();
  if (!src) return false;
  if (/\/\/@version\s*=\s*\d+/i.test(src)) return true;
  if (/^\s*(indicator|study|strategy)\s*\(/m.test(src)) return true;
  if (/^\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\([^)]*\)\s*=>/m.test(src)) return true;
  if (
    /\b(ta|math|color|location|shape|size|hline|plot|array|matrix|map|str|syminfo|timeframe|barstate|display|format|yloc|xloc|extend|line|label|box|table|request|position|text)\s*\./.test(
      src
    ) ||
    /\b(plotshape|plotchar|plotarrow|alertcondition|fill|bgcolor|barcolor)\s*\(/.test(src) ||
    /\binput(\.(int|float|bool|string|source|color|timeframe|symbol|session|time|price))?\s*\(/.test(
      src
    )
  ) {
    return true;
  }
  if (/:=/.test(src)) return true;
  if (/^\s*(var|varip)\s+[a-zA-Z_]/m.test(src)) return true;
  if (
    /\b(title|linewidth|overlay|force_overlay|display|defval|minval|maxval|location|style|textcolor)\s*=/.test(
      src
    )
  ) {
    return true;
  }
  return false;
}

interface RawLineTokens {
  lineNum: number;
  indent: number;
  rawLine: string;
  tokens: PineToken[];
}

const CONTINUATION_PREV_OPS = new Set([
  '=',
  ':=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '?',
  ':',
  '+',
  '-',
  '*',
  '/',
  '%',
  '==',
  '!=',
  '<=',
  '>=',
  '<',
  '>',
  'and',
  'or',
  ',',
  '.',
]);

const CONTINUATION_START_OPS = new Set([
  '?',
  ':',
  '+',
  '-',
  '*',
  '/',
  '%',
  '==',
  '!=',
  '<=',
  '>=',
  '<',
  '>',
  'and',
  'or',
  '.',
  ',',
]);

function isBlockOpeningLine(tokens: PineToken[]): boolean {
  if (tokens.length === 0) return false;
  const first = tokens[0];
  if (first.value === '=>' && tokens.length === 1) return true;
  const last = tokens[tokens.length - 1];
  if (last.type === 'arrow') return true;

  if (
    first.type === 'keyword' &&
    (first.value === 'if' ||
      first.value === 'else' ||
      first.value === 'for' ||
      first.value === 'while' ||
      first.value === 'switch' ||
      first.value === 'type')
  ) {
    return true;
  }

  // `x = if ...` or `x := switch ...` or `=> if ...`
  for (let i = 0; i < tokens.length - 1; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    if (
      (t.type === 'assign' || t.type === 'arrow') &&
      next.type === 'keyword' &&
      (next.value === 'if' ||
        next.value === 'switch' ||
        next.value === 'for' ||
        next.value === 'while')
    ) {
      return true;
    }
  }

  return false;
}

export function tokenizePine(code: string): {
  tokens: PineToken[];
  diagnostics: ScriptDiagnostic[];
  version: 6 | 5 | 4;
} {
  const version = detectPineVersion(code) ?? 6;
  const rawLines = code.split(/\r?\n/);
  const diagnostics: ScriptDiagnostic[] = [];
  const logicalLines: RawLineTokens[] = [];

  let parenDepth = 0;
  let bracketDepth = 0;
  let currentLogical: RawLineTokens | null = null;
  let prevLogicalEndedWithOpenBlock = false;
  let prevLogicalEndedWithContOp = false;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const rawLine = rawLines[lineIdx];
    const lineNum = lineIdx + 1;

    // Count leading whitespace (tabs treated as 4 spaces)
    let indent = 0;
    let pos = 0;
    while (pos < rawLine.length) {
      const ch = rawLine[pos];
      if (ch === ' ') {
        indent += 1;
        pos++;
      } else if (ch === '\t') {
        indent += 4;
        pos++;
      } else {
        break;
      }
    }

    // Blank or comment-only line
    const rest = rawLine.slice(pos);
    if (rest.length === 0 || rest.startsWith('//')) {
      continue;
    }

    const lineTokens: PineToken[] = [];
    let deltaParen = 0;
    let deltaBracket = 0;

    while (pos < rawLine.length) {
      const ch = rawLine[pos];
      if (ch === ' ' || ch === '\t' || ch === '\r') {
        pos++;
        continue;
      }

      // Single-line comment
      if (ch === '/' && rawLine[pos + 1] === '/') {
        break;
      }

      const startCol = pos + 1;

      // String literal
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let val = '';
        pos++;
        let closed = false;
        while (pos < rawLine.length) {
          const c = rawLine[pos];
          if (c === '\\' && pos + 1 < rawLine.length) {
            const esc = rawLine[pos + 1];
            if (esc === 'n') val += '\n';
            else if (esc === 't') val += '\t';
            else if (esc === 'r') val += '\r';
            else val += esc;
            pos += 2;
            continue;
          }
          if (c === quote) {
            closed = true;
            pos++;
            break;
          }
          val += c;
          pos++;
        }
        if (!closed) {
          diagnostics.push({
            line: lineNum,
            column: startCol,
            endColumn: rawLine.length + 1,
            severity: 'error',
            lineText: rawLine,
            message: 'Kapatılmamış metin (string) tırnağı.',
          });
        }
        lineTokens.push({
          type: 'string',
          value: val,
          line: lineNum,
          col: startCol,
          endCol: pos + 1,
        });
        continue;
      }

      // Hex color literal (#RRGGBB or #RRGGBBAA)
      if (ch === '#') {
        const start = pos;
        pos++;
        while (pos < rawLine.length && /[0-9a-fA-F]/.test(rawLine[pos])) {
          pos++;
        }
        const hex = rawLine.slice(start, pos);
        if (hex.length !== 7 && hex.length !== 9) {
          diagnostics.push({
            line: lineNum,
            column: startCol,
            endColumn: pos + 1,
            severity: 'error',
            lineText: rawLine,
            message: `Geçersiz hex renk kodu "${hex}" (#RRGGBB veya #RRGGBBAA bekleniyor).`,
          });
        }
        lineTokens.push({
          type: 'color',
          value: hex,
          line: lineNum,
          col: startCol,
          endCol: pos + 1,
        });
        continue;
      }

      // Number literal
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(rawLine[pos + 1] || ''))) {
        const start = pos;
        if (ch === '.') {
          pos++;
          while (pos < rawLine.length && /[0-9]/.test(rawLine[pos])) pos++;
        } else {
          while (pos < rawLine.length && /[0-9]/.test(rawLine[pos])) pos++;
          if (rawLine[pos] === '.' && /[0-9]/.test(rawLine[pos + 1] || '')) {
            pos++;
            while (pos < rawLine.length && /[0-9]/.test(rawLine[pos])) pos++;
          }
        }
        if (
          (rawLine[pos] === 'e' || rawLine[pos] === 'E') &&
          /[0-9+-]/.test(rawLine[pos + 1] || '')
        ) {
          pos++;
          if (rawLine[pos] === '+' || rawLine[pos] === '-') pos++;
          while (pos < rawLine.length && /[0-9]/.test(rawLine[pos])) pos++;
        }
        lineTokens.push({
          type: 'number',
          value: rawLine.slice(start, pos),
          line: lineNum,
          col: startCol,
          endCol: pos + 1,
        });
        continue;
      }

      // Identifier or keyword
      if (/[a-zA-Z_]/.test(ch)) {
        const start = pos;
        pos++;
        while (pos < rawLine.length && /[a-zA-Z0-9_]/.test(rawLine[pos])) pos++;
        const word = rawLine.slice(start, pos);
        const type: PineTokenType = PINE_KEYWORDS.has(word) ? 'keyword' : 'ident';
        lineTokens.push({
          type,
          value: word,
          line: lineNum,
          col: startCol,
          endCol: pos + 1,
        });
        continue;
      }

      // Two-character operators
      const two = rawLine.slice(pos, pos + 2);
      if (two === '=>') {
        pos += 2;
        lineTokens.push({ type: 'arrow', value: '=>', line: lineNum, col: startCol, endCol: pos + 1 });
        continue;
      }
      if (two === ':=' || two === '+=' || two === '-=' || two === '*=' || two === '/=' || two === '%=') {
        pos += 2;
        lineTokens.push({ type: 'assign', value: two, line: lineNum, col: startCol, endCol: pos + 1 });
        continue;
      }
      if (two === '==' || two === '!=' || two === '<=' || two === '>=') {
        pos += 2;
        lineTokens.push({ type: 'op', value: two, line: lineNum, col: startCol, endCol: pos + 1 });
        continue;
      }

      // Single-character punctuation & operators
      pos++;
      if (ch === '(') {
        deltaParen++;
        lineTokens.push({ type: 'lparen', value: '(', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === ')') {
        deltaParen--;
        lineTokens.push({ type: 'rparen', value: ')', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === '[') {
        deltaBracket++;
        lineTokens.push({ type: 'lbracket', value: '[', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === ']') {
        deltaBracket--;
        lineTokens.push({ type: 'rbracket', value: ']', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === ',') {
        lineTokens.push({ type: 'comma', value: ',', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === '.') {
        lineTokens.push({ type: 'dot', value: '.', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === '?') {
        lineTokens.push({ type: 'question', value: '?', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === ':') {
        lineTokens.push({ type: 'colon', value: ':', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === '=') {
        lineTokens.push({ type: 'assign', value: '=', line: lineNum, col: startCol, endCol: pos + 1 });
      } else if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '<' || ch === '>') {
        lineTokens.push({ type: 'op', value: ch, line: lineNum, col: startCol, endCol: pos + 1 });
      } else {
        diagnostics.push({
          line: lineNum,
          column: startCol,
          endColumn: pos + 1,
          severity: 'error',
          lineText: rawLine,
          message: `Beklenmeyen karakter '${ch}'.`,
        });
      }
    }

    if (lineTokens.length === 0) {
      continue;
    }

    const wasInsideDelims = parenDepth > 0 || bracketDepth > 0;
    parenDepth = Math.max(0, parenDepth + deltaParen);
    bracketDepth = Math.max(0, bracketDepth + deltaBracket);

    const firstTokVal = lineTokens[0].value;
    const startsWithContinuation = CONTINUATION_START_OPS.has(firstTokVal);
    const shouldContinue =
      currentLogical !== null &&
      (wasInsideDelims ||
        prevLogicalEndedWithContOp ||
        (startsWithContinuation && !prevLogicalEndedWithOpenBlock) ||
        (!prevLogicalEndedWithOpenBlock && indent > currentLogical.indent));

    if (shouldContinue && currentLogical) {
      currentLogical.tokens.push(...lineTokens);
    } else {
      currentLogical = {
        lineNum,
        indent,
        rawLine,
        tokens: lineTokens,
      };
      logicalLines.push(currentLogical);
    }

    const lastTok = currentLogical.tokens[currentLogical.tokens.length - 1];
    prevLogicalEndedWithContOp =
      CONTINUATION_PREV_OPS.has(lastTok.value) || parenDepth > 0 || bracketDepth > 0;
    prevLogicalEndedWithOpenBlock =
      parenDepth === 0 && bracketDepth === 0 && isBlockOpeningLine(currentLogical.tokens);
  }

  // Convert logical lines + indents into INDENT / DEDENT / NEWLINE token stream
  const outTokens: PineToken[] = [];
  const indentStack: number[] = [0];

  for (const l of logicalLines) {
    const topIndent = indentStack[indentStack.length - 1];
    if (l.indent > topIndent) {
      indentStack.push(l.indent);
      outTokens.push({
        type: 'indent',
        value: '<INDENT>',
        line: l.lineNum,
        col: 1,
        endCol: l.indent + 1,
      });
    } else if (l.indent < topIndent) {
      while (indentStack.length > 1 && indentStack[indentStack.length - 1] > l.indent) {
        indentStack.pop();
        outTokens.push({
          type: 'dedent',
          value: '<DEDENT>',
          line: l.lineNum,
          col: 1,
          endCol: l.indent + 1,
        });
      }
      if (indentStack[indentStack.length - 1] !== l.indent) {
        diagnostics.push({
          line: l.lineNum,
          column: 1,
          endColumn: l.indent + 1,
          severity: 'error',
          lineText: l.rawLine,
          message: `Girinti seviyesi (${l.indent} boşluk) üst bloklarla uyuşmuyor.`,
        });
        indentStack.push(l.indent);
      }
    }

    outTokens.push(...l.tokens);
    const last = l.tokens[l.tokens.length - 1];
    outTokens.push({
      type: 'newline',
      value: '\\n',
      line: l.lineNum,
      col: last.endCol,
      endCol: last.endCol,
    });
  }

  const eofLine = Math.max(1, rawLines.length);
  while (indentStack.length > 1) {
    indentStack.pop();
    outTokens.push({
      type: 'dedent',
      value: '<DEDENT>',
      line: eofLine,
      col: 1,
      endCol: 1,
    });
  }

  outTokens.push({
    type: 'eof',
    value: '',
    line: eofLine,
    col: 1,
    endCol: 1,
  });

  return { tokens: outTokens, diagnostics, version };
}
