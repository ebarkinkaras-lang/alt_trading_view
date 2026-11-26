import type { ScriptDiagnostic } from '../../types/market';
import type { Expr, FuncParam, ProgramNode, SourceSpan, Stmt } from './ast';
import { tokenizePine, type PineToken } from './lexer';

export const KNOWN_PINE_NAMESPACES: Record<string, Set<string>> = {
  ta: new Set([
    'sma', 'ema', 'wma', 'rma', 'hma', 'vwma', 'alma', 'swma', 'dema', 'tema',
    'cmo', 'dev', 'variance', 'linreg', 'rsi', 'macd', 'bb', 'bbw', 'atr', 'tr',
    'supertrend', 'stoch', 'cci', 'mfi', 'vwap', 'donchian', 'kc', 'kcw', 'keltner',
    'dmi', 'sar', 'wpr', 'obv', 'pvt', 'accdist', 'nvi', 'pvi', 'wad', 'iii',
    'rising', 'falling', 'pivothigh', 'pivotlow', 'percentrank', 'correlation',
    'median', 'range', 'highest', 'lowest', 'highestbars', 'lowestbars', 'stdev',
    'change', 'roc', 'mom', 'crossover', 'crossunder', 'cross', 'cum', 'barssince',
    'valuewhen', 'cog', 'tsi', 'mode', 'percentile_linear_interpolation', 'percentile_nearest_rank',
    'rci', 'max', 'min',
  ]),
  math: new Set([
    'abs', 'max', 'min', 'round', 'floor', 'ceil', 'sqrt', 'pow', 'log', 'log10',
    'exp', 'sign', 'avg', 'sum', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
    'todegrees', 'toradians', 'random', 'round_to_mintick', 'pi', 'e', 'phi', 'rphi',
  ]),
  color: new Set([
    'new', 'rgb', 'from_gradient', 'r', 'g', 'b', 't',
    'aqua', 'black', 'blue', 'fuchsia', 'gray', 'green', 'lime', 'maroon',
    'navy', 'olive', 'orange', 'purple', 'red', 'silver', 'teal', 'white', 'yellow',
  ]),
  array: new Set([
    'new', 'new_float', 'new_int', 'new_bool', 'new_string', 'new_color',
    'new_line', 'new_label', 'new_box', 'new_table', 'new_linefill',
    'from', 'get', 'set', 'push', 'pop', 'shift', 'unshift', 'size', 'clear',
    'slice', 'copy', 'concat', 'includes', 'indexof', 'lastindexof', 'insert',
    'remove', 'reverse', 'sort', 'sort_indices', 'sum', 'avg', 'min', 'max',
    'stdev', 'variance', 'median', 'mode', 'first', 'last', 'join',
    'percentile_linear_interpolation', 'percentile_nearest_rank', 'percentrank',
    'covariance', 'range', 'standardize', 'abs', 'every', 'some', 'fill', 'binary_search',
    'binary_search_leftmost', 'binary_search_rightmost',
  ]),
  matrix: new Set([
    'new', 'new_float', 'new_int', 'new_bool', 'new_string', 'new_color',
    'get', 'set', 'rows', 'columns', 'elements_count', 'inv', 'pinv', 'mult',
    'transpose', 'det', 'avg', 'min', 'max', 'sum', 'median', 'mode', 'stdev',
    'variance', 'pow', 'eigenvalues', 'eigenvectors', 'kron', 'rank', 'trace',
    'row', 'col', 'add_row', 'add_col', 'remove_row', 'remove_col', 'swap_rows',
    'swap_columns', 'fill', 'copy', 'submatrix', 'reshape', 'reverse', 'sort',
    'concat', 'is_square', 'is_identity', 'is_diagonal', 'is_symmetric',
    'is_antisymmetric', 'is_triangular', 'is_stochastic', 'is_zero', 'is_binary',
    'diff',
  ]),
  map: new Set([
    'new', 'put', 'put_all', 'get', 'contains', 'remove', 'clear', 'size', 'keys', 'values', 'copy',
  ]),
  str: new Set([
    'tostring', 'tonumber', 'length', 'contains', 'startswith', 'endswith', 'pos',
    'substring', 'replace', 'replace_all', 'lower', 'upper', 'trim', 'split', 'format',
    'format_time', 'match', 'repeat',
  ]),
  input: new Set([
    'int', 'float', 'bool', 'string', 'source', 'color', 'timeframe', 'symbol',
    'session', 'time', 'price', 'text_area', 'enum',
  ]),
  line: new Set([
    'new', 'delete', 'all', 'copy', 'set_x1', 'set_y1', 'set_x2', 'set_y2',
    'set_xy1', 'set_xy2', 'set_first_point', 'set_second_point', 'set_xloc',
    'set_extend', 'set_color', 'set_style', 'set_width', 'get_x1', 'get_y1',
    'get_x2', 'get_y2', 'get_price',
    'style_solid', 'style_dotted', 'style_dashed', 'style_arrow_left', 'style_arrow_right', 'style_arrow_both',
  ]),
  label: new Set([
    'new', 'delete', 'all', 'copy', 'set_x', 'set_y', 'set_xy', 'set_point',
    'set_text', 'set_color', 'set_textcolor', 'set_style', 'set_size',
    'set_textalign', 'set_xloc', 'set_yloc', 'set_tooltip', 'set_text_font_family',
    'get_x', 'get_y', 'get_text',
    'style_none', 'style_xcross', 'style_cross', 'style_triangleup', 'style_triangledown',
    'style_flag', 'style_circle', 'style_arrowup', 'style_arrowdown',
    'style_label_up', 'style_label_down', 'style_label_left', 'style_label_right',
    'style_label_center', 'style_label_upper_left', 'style_label_upper_right',
    'style_label_lower_left', 'style_label_lower_right', 'style_square', 'style_diamond',
    'style_text_outline',
  ]),
  box: new Set([
    'new', 'delete', 'all', 'copy', 'set_left', 'set_right', 'set_top', 'set_bottom',
    'set_lefttop', 'set_rightbottom', 'set_top_left_point', 'set_bottom_right_point',
    'set_bgcolor', 'set_border_color', 'set_border_width', 'set_border_style',
    'set_extend', 'set_text', 'set_text_color', 'set_text_size', 'set_text_halign',
    'set_text_valign', 'set_text_wrap', 'set_text_font_family',
    'get_left', 'get_right', 'get_top', 'get_bottom',
  ]),
  table: new Set([
    'new', 'cell', 'clear', 'delete', 'all', 'merge_cells',
    'set_position', 'set_bgcolor', 'set_border_color', 'set_border_width',
    'set_frame_color', 'set_frame_width',
    'cell_set_text', 'cell_set_bgcolor', 'cell_set_text_color', 'cell_set_text_size',
    'cell_set_text_halign', 'cell_set_text_valign', 'cell_set_width', 'cell_set_height',
    'cell_set_tooltip', 'cell_set_text_font_family',
  ]),
  linefill: new Set(['new', 'delete', 'all', 'set_color', 'get_line1', 'get_line2']),
  request: new Set(['security', 'security_lower_tf', 'currency_rate', 'dividends', 'earnings', 'splits', 'quandl', 'financial', 'seed', 'economic']),
  syminfo: new Set([
    'ticker', 'tickerid', 'currency', 'basecurrency', 'type', 'prefix',
    'mintick', 'pointvalue', 'description', 'session', 'timezone', 'volumetype',
    'root', 'employees', 'industry', 'sector', 'country',
  ]),
  timeframe: new Set([
    'period', 'isintraday', 'isdaily', 'isweekly', 'ismonthly', 'isdwm',
    'isseconds', 'isminutes', 'multiplier', 'in_seconds', 'change', 'main_period',
    'from_seconds',
  ]),
  barstate: new Set([
    'islast', 'isfirst', 'isrealtime', 'ishistory', 'isconfirmed', 'isnew',
    'islastconfirmedhistory',
  ]),
  location: new Set(['belowbar', 'abovebar', 'top', 'bottom', 'absolute']),
  shape: new Set([
    'triangleup', 'triangledown', 'arrowup', 'arrowdown', 'labelup', 'labeldown',
    'circle', 'square', 'cross', 'xcross', 'diamond', 'flag',
  ]),
  size: new Set(['auto', 'tiny', 'small', 'normal', 'large', 'huge']),
  hline: new Set(['style_solid', 'style_dotted', 'style_dashed']),
  plot: new Set([
    'style_line', 'style_linebr', 'style_stepline', 'style_steplinebr',
    'style_stepline_diamond', 'style_area', 'style_areabr', 'style_histogram',
    'style_columns', 'style_circles', 'style_cross',
  ]),
  display: new Set(['all', 'none', 'pane', 'data_window', 'status_line', 'price_scale']),
  format: new Set(['price', 'volume', 'percent', 'inherit', 'mintick']),
  yloc: new Set(['belowbar', 'abovebar', 'price']),
  xloc: new Set(['bar_index', 'bar_time']),
  extend: new Set(['none', 'right', 'left', 'both']),
  position: new Set([
    'top_left', 'top_center', 'top_right',
    'middle_left', 'middle_center', 'middle_right',
    'bottom_left', 'bottom_center', 'bottom_right',
  ]),
  text: new Set(['align_left', 'align_center', 'align_right', 'wrap_none', 'wrap_auto']),
  font: new Set(['family_default', 'family_monospace']),
  order: new Set(['ascending', 'descending']),
  chart: new Set([
    'bg_color', 'fg_color', 'left_visible_bar_time', 'right_visible_bar_time',
    'is_standard', 'is_heikinashi', 'is_renko', 'is_linebreak', 'is_kagi', 'is_pnf', 'is_range',
    'point',
  ]),
  strategy: new Set([
    'entry', 'close', 'close_all', 'exit', 'order', 'cancel', 'cancel_all',
    'long', 'short', 'cash', 'fixed', 'percent_of_equity',
    'equity', 'position_size', 'position_avg_price', 'netprofit', 'openprofit',
    'closedtrades', 'opentrades', 'wintrades', 'losstrades', 'risk',
  ]),
  log: new Set(['info', 'warning', 'error']),
  alert: new Set(['freq_once_per_bar', 'freq_once_per_bar_close', 'freq_all']),
  barmerge: new Set(['gaps_off', 'gaps_on', 'lookahead_on', 'lookahead_off']),
  dayofweek: new Set(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']),
  currency: new Set(['USD', 'EUR', 'GBP', 'TRY', 'JPY', 'CHF', 'CAD', 'AUD', 'NONE']),
  scale: new Set(['right', 'left', 'none']),
};

export const KNOWN_PINE_BUILTINS = new Set<string>([
  ...Object.keys(KNOWN_PINE_NAMESPACES),
  'open', 'high', 'low', 'close', 'volume', 'time', 'time_close', 'timenow',
  'hl2', 'hlc3', 'ohlc4', 'hlcc4', 'bar_index', 'last_bar_index', 'last_bar_time',
  'dayofmonth', 'dayofweek', 'hour', 'minute', 'month', 'second', 'weekofyear', 'year',
  'na', 'true', 'false',
  'indicator', 'study', 'strategy', 'library', 'input',
  'plot', 'plotshape', 'plotchar', 'plotarrow', 'plotbar', 'plotcandle',
  'hline', 'fill', 'bgcolor', 'barcolor', 'alert', 'alertcondition',
  'nz', 'fixnan', 'int', 'float', 'bool', 'string', 'color', 'line', 'label', 'box', 'table',
  'security', 'max_bars_back', 'timestamp',
  'sma', 'ema', 'wma', 'rma', 'hma', 'rsi', 'macd', 'bb', 'atr', 'tr', 'supertrend',
  'stoch', 'cci', 'mfi', 'vwap', 'dmi', 'sar', 'wpr', 'obv', 'crossover', 'crossunder',
  'cross', 'highest', 'lowest', 'stdev', 'change', 'roc', 'rising', 'falling',
  'pivothigh', 'pivotlow', 'valuewhen', 'barssince', 'cum', 'linreg',
  'abs', 'max', 'min', 'round', 'floor', 'ceil', 'sqrt', 'pow', 'log', 'log10', 'exp',
  'tostring', 'tonumber', 'print', 'log',
]);

const TYPE_QUALIFIERS = new Set(['series', 'simple', 'const', 'input']);
const BASE_TYPE_NAMES = new Set([
  'int', 'float', 'bool', 'string', 'color', 'line', 'label', 'box', 'table',
  'linefill', 'array', 'matrix', 'map', 'chart.point',
]);

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

function closestCandidate(target: string, candidates: Iterable<string>): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  const maxDist = target.length <= 4 ? 2 : 3;
  for (const c of candidates) {
    const dist = levenshtein(target.toLowerCase(), c.toLowerCase());
    if (dist < bestDist && dist <= maxDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

class PineParser {
  private pos = 0;
  private callSiteCounter = 0;
  private historyCounter = 0;
  readonly diagnostics: ScriptDiagnostic[] = [];

  constructor(
    private readonly tokens: PineToken[],
    private readonly rawLines: string[],
    initialDiags: ScriptDiagnostic[]
  ) {
    this.diagnostics.push(...initialDiags);
  }

  private peek(offset = 0): PineToken {
    const idx = Math.min(this.pos + offset, this.tokens.length - 1);
    return this.tokens[idx];
  }

  private advance(): PineToken {
    const tok = this.peek();
    if (tok.type !== 'eof') {
      this.pos++;
    }
    return tok;
  }

  private match(type: PineToken['type'], value?: string): PineToken | null {
    const t = this.peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      this.pos++;
      return t;
    }
    return null;
  }

  private addError(tok: PineToken, message: string) {
    const raw = this.rawLines[tok.line - 1] || '';
    this.diagnostics.push({
      line: tok.line,
      column: tok.col,
      endColumn: tok.endCol,
      severity: 'error',
      lineText: raw,
      message,
      token: tok.value,
    });
  }

  private skipToEndOfStatement() {
    let paren = 0;
    let bracket = 0;
    while (this.peek().type !== 'eof') {
      const t = this.peek();
      if (t.type === 'lparen') paren++;
      else if (t.type === 'rparen') paren = Math.max(0, paren - 1);
      else if (t.type === 'lbracket') bracket++;
      else if (t.type === 'rbracket') bracket = Math.max(0, bracket - 1);

      if (paren === 0 && bracket === 0) {
        if (t.type === 'newline') {
          this.advance();
          break;
        }
        if (t.type === 'dedent') {
          break;
        }
      }
      this.advance();
    }
    // Consume stray indented block belonging to broken header
    if (this.peek().type === 'indent') {
      this.advance();
      let depth = 1;
      while (this.peek().type !== 'eof' && depth > 0) {
        const cur = this.advance();
        if (cur.type === 'indent') depth++;
        else if (cur.type === 'dedent') depth--;
      }
    }
  }

  private skipNewlines() {
    while (this.peek().type === 'newline') {
      this.advance();
    }
  }

  private consumeStatementEnd(contextTok: PineToken, afterBlockExpr = false) {
    const t = this.peek();
    if (t.type === 'newline' || t.type === 'comma') {
      this.advance();
      return;
    }
    if (t.type === 'dedent' || t.type === 'eof' || afterBlockExpr) {
      return;
    }
    this.addError(t, `Beklenmeyen token '${t.value}'. Satır sonu bekleniyordu.`);
    this.skipToEndOfStatement();
  }

  parseProgram(version: 6 | 5 | 4): ProgramNode {
    const body: Stmt[] = [];
    this.skipNewlines();
    while (this.peek().type !== 'eof') {
      if (this.peek().type === 'dedent') {
        this.advance();
        this.skipNewlines();
        continue;
      }
      if (this.peek().type === 'indent') {
        this.addError(this.peek(), 'Beklenmeyen girinti seviyesi.');
        this.advance();
        continue;
      }
      const stmt = this.parseStatement();
      if (stmt) {
        body.push(stmt);
      }
      this.skipNewlines();
    }
    return {
      version,
      body,
      totalCallSites: this.callSiteCounter,
      totalHistoryNodes: this.historyCounter,
    };
  }

  private parseBlock(): Stmt[] {
    const stmts: Stmt[] = [];
    this.skipNewlines();
    if (this.match('indent')) {
      this.skipNewlines();
      while (this.peek().type !== 'dedent' && this.peek().type !== 'eof') {
        if (this.peek().type === 'indent') {
          this.addError(this.peek(), 'Beklenmeyen ekstra girinti.');
          this.advance();
          continue;
        }
        const s = this.parseStatement();
        if (s) stmts.push(s);
        this.skipNewlines();
      }
      this.match('dedent');
    } else {
      // Single inline statement (e.g. single-line arrow function or single-line switch case)
      if (this.peek().type !== 'newline' && this.peek().type !== 'dedent' && this.peek().type !== 'eof') {
        const s = this.parseStatement();
        if (s) stmts.push(s);
      } else {
        this.addError(this.peek(), 'Girintili blok veya ifade bekleniyor.');
      }
    }
    return stmts;
  }

  private lookaheadFuncArrow(): boolean {
    let idx = this.pos;
    if (this.tokens[idx]?.type === 'keyword' && this.tokens[idx]?.value === 'method') {
      idx++;
    }
    if (this.tokens[idx]?.type !== 'ident' && this.tokens[idx]?.type !== 'keyword') return false;
    idx++;
    if (this.tokens[idx]?.type !== 'lparen') return false;
    let depth = 0;
    while (idx < this.tokens.length) {
      const t = this.tokens[idx];
      if (t.type === 'lparen') depth++;
      else if (t.type === 'rparen') {
        depth--;
        if (depth === 0) {
          return this.tokens[idx + 1]?.type === 'arrow';
        }
      } else if (t.type === 'eof') {
        return false;
      }
      idx++;
    }
    return false;
  }

  private tryReadTypeAnnotation(): { typeHint: string; nextPos: number } | null {
    let idx = this.pos;
    const parts: string[] = [];
    if (this.tokens[idx]?.type === 'ident' && TYPE_QUALIFIERS.has(this.tokens[idx].value)) {
      parts.push(this.tokens[idx].value);
      idx++;
    }
    const base = this.tokens[idx];
    if (!base || (base.type !== 'ident' && !BASE_TYPE_NAMES.has(base.value))) {
      return null;
    }
    parts.push(base.value);
    idx++;

    // Optional dotted UDT / chart.point
    while (this.tokens[idx]?.type === 'dot' && this.tokens[idx + 1]?.type === 'ident') {
      parts.push('.' + this.tokens[idx + 1].value);
      idx += 2;
    }

    // Optional generic <...>
    if (this.tokens[idx]?.type === 'op' && this.tokens[idx]?.value === '<') {
      let depth = 1;
      let gen = '<';
      idx++;
      while (idx < this.tokens.length && depth > 0) {
        const tk = this.tokens[idx];
        if (tk.type === 'op' && tk.value === '<') depth++;
        else if (tk.type === 'op' && tk.value === '>') depth--;
        else if (tk.type === 'newline' || tk.type === 'eof') return null;
        gen += tk.value + (tk.type === 'comma' ? ' ' : '');
        idx++;
      }
      if (depth !== 0) return null;
      parts.push(gen.trim());
    }

    // Optional array type suffix `[]` (e.g. `float[]`, `int[]`)
    if (this.tokens[idx]?.type === 'lbracket' && this.tokens[idx + 1]?.type === 'rbracket') {
      parts.push('[]');
      idx += 2;
    }

    // Must be followed by the declared identifier (optionally followed by = or := or , or ) for params)
    const after = this.tokens[idx];
    if (!after || after.type !== 'ident') {
      return null;
    }

    return { typeHint: parts.join(' '), nextPos: idx };
  }

  private isTypedVarDecl(): boolean {
    const saved = this.pos;
    if (
      this.peek().type === 'keyword' &&
      (this.peek().value === 'var' || this.peek().value === 'varip' || this.peek().value === 'const')
    ) {
      this.pos++;
    }
    const typeRes = this.tryReadTypeAnnotation();
    if (!typeRes) {
      this.pos = saved;
      return false;
    }
    const afterIdent = this.tokens[typeRes.nextPos + 1];
    this.pos = saved;
    return afterIdent?.type === 'assign' && (afterIdent.value === '=' || afterIdent.value === ':=');
  }

  private tryLookaheadTupleAssign(): boolean {
    if (this.peek().type !== 'lbracket') return false;
    let idx = this.pos + 1;
    while (idx < this.tokens.length) {
      const t = this.tokens[idx];
      if (t.type === 'rbracket') {
        const next = this.tokens[idx + 1];
        return next?.type === 'assign' && (next.value === '=' || next.value === ':=');
      }
      if (t.type !== 'ident' && t.type !== 'comma') {
        return false;
      }
      idx++;
    }
    return false;
  }

  private parseStatement(): Stmt | null {
    const startTok = this.peek();

    // Ignore export keyword prefix cleanly
    if (startTok.type === 'keyword' && startTok.value === 'export') {
      this.advance();
    }

    const tok = this.peek();

    if (tok.type === 'keyword') {
      if (tok.value === 'if') return this.parseIfStmt();
      if (tok.value === 'for') return this.parseForStmt();
      if (tok.value === 'while') return this.parseWhileStmt();
      if (tok.value === 'switch') return this.parseSwitchStmt();
      if (tok.value === 'type') return this.parseTypeDecl();
      if (tok.value === 'break') {
        this.advance();
        this.consumeStatementEnd(tok);
        return { kind: 'BreakStmt', span: this.spanFrom(tok, tok) };
      }
      if (tok.value === 'continue') {
        this.advance();
        this.consumeStatementEnd(tok);
        return { kind: 'ContinueStmt', span: this.spanFrom(tok, tok) };
      }
      if (tok.value === 'return') {
        this.advance();
        const expr = this.parseExpression();
        this.consumeStatementEnd(tok);
        return { kind: 'ExprStmt', expr, span: this.spanFrom(tok, this.peek(-1)) };
      }
      if (tok.value === 'method') {
        return this.parseFuncDecl();
      }
      if (tok.value === 'var' || tok.value === 'varip' || tok.value === 'const') {
        return this.parseVarDecl();
      }
      if (tok.value === 'import') {
        this.skipToEndOfStatement();
        return null;
      }
    }

    // Function declaration: fn(...) => ...
    if (this.lookaheadFuncArrow()) {
      return this.parseFuncDecl();
    }

    // Tuple destructuring: [a, b] = ... or [a, b] := ...
    if (this.tryLookaheadTupleAssign()) {
      return this.parseTupleDecl();
    }

    // Typed variable declaration: int x = 0 or array<float> a = ...
    if (this.isTypedVarDecl()) {
      return this.parseVarDecl();
    }

    // Untyped variable declaration or assignment: x = expr, x := expr, x += expr
    if (tok.type === 'ident' && this.peek(1).type === 'assign') {
      const nameTok = this.advance();
      const opTok = this.advance();
      const value = this.parseExpression();
      this.consumeStatementEnd(nameTok, value.kind === 'IfExpr' || value.kind === 'SwitchExpr');
      const span = this.spanFrom(nameTok, this.peek(-1));
      if (opTok.value === '=') {
        return {
          kind: 'VarDeclStmt',
          qualifier: 'normal',
          name: nameTok.value,
          value,
          span,
        };
      }
      return {
        kind: 'AssignStmt',
        target: nameTok.value,
        op: opTok.value as ':=' | '+=' | '-=' | '*=' | '/=' | '%=',
        value,
        span,
      };
    }

    // General expression statement (or member assignment: obj.field := expr)
    const expr = this.parseExpression();
    if (
      expr.kind === 'MemberExpr' &&
      this.peek().type === 'assign'
    ) {
      const opTok = this.advance();
      const rhs = this.parseExpression();
      this.consumeStatementEnd(tok, rhs.kind === 'IfExpr' || rhs.kind === 'SwitchExpr');
      return {
        kind: 'MemberAssignStmt',
        object: expr.object,
        property: expr.property,
        op: opTok.value as ':=' | '=' | '+=' | '-=' | '*=' | '/=' | '%=',
        value: rhs,
        span: this.spanFrom(tok, this.peek(-1)),
      };
    }

    this.consumeStatementEnd(tok, expr.kind === 'IfExpr' || expr.kind === 'SwitchExpr');
    return {
      kind: 'ExprStmt',
      expr,
      span: expr.span,
    };
  }

  private parseVarDecl(): Stmt {
    const startTok = this.peek();
    let qualifier: 'var' | 'varip' | 'const' | 'normal' = 'normal';
    if (
      startTok.type === 'keyword' &&
      (startTok.value === 'var' || startTok.value === 'varip' || startTok.value === 'const')
    ) {
      qualifier = this.advance().value as 'var' | 'varip' | 'const';
    }

    let typeHint: string | undefined;
    const typeRes = this.tryReadTypeAnnotation();
    if (typeRes) {
      typeHint = typeRes.typeHint;
      this.pos = typeRes.nextPos;
    }

    const nameTok = this.peek();
    if (nameTok.type !== 'ident') {
      this.addError(nameTok, `'${qualifier}' sonrasında geçerli bir değişken adı bekleniyor.`);
      this.skipToEndOfStatement();
      return {
        kind: 'VarDeclStmt',
        qualifier,
        typeHint,
        name: '__invalid__',
        value: { kind: 'NaLit', span: this.spanFrom(startTok, startTok) },
        span: this.spanFrom(startTok, startTok),
      };
    }
    this.advance();

    const assignTok = this.peek();
    if (assignTok.type !== 'assign' || (assignTok.value !== '=' && assignTok.value !== ':=')) {
      this.addError(assignTok, `'${nameTok.value}' değişken tanımında '=' bekleniyor.`);
      this.skipToEndOfStatement();
      return {
        kind: 'VarDeclStmt',
        qualifier,
        typeHint,
        name: nameTok.value,
        value: { kind: 'NaLit', span: this.spanFrom(startTok, nameTok) },
        span: this.spanFrom(startTok, nameTok),
      };
    }
    this.advance();

    const value = this.parseExpression();
    this.consumeStatementEnd(startTok, value.kind === 'IfExpr' || value.kind === 'SwitchExpr');
    return {
      kind: 'VarDeclStmt',
      qualifier,
      typeHint,
      name: nameTok.value,
      value,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  private parseTupleDecl(): Stmt {
    const openTok = this.advance(); // '['
    const names: string[] = [];
    while (this.peek().type !== 'rbracket' && this.peek().type !== 'eof') {
      const t = this.advance();
      if (t.type === 'ident') {
        names.push(t.value);
      } else {
        this.addError(t, 'Tuple içinde geçerli değişken adı bekleniyor.');
      }
      if (!this.match('comma')) break;
    }
    if (!this.match('rbracket')) {
      this.addError(this.peek(), "Tuple sonunda ']' bekleniyor.");
    }
    const assignTok = this.advance();
    const isReassign = assignTok.value === ':=';
    const value = this.parseExpression();
    this.consumeStatementEnd(openTok, value.kind === 'IfExpr' || value.kind === 'SwitchExpr');
    return {
      kind: 'TupleDeclStmt',
      names,
      isReassign,
      value,
      span: this.spanFrom(openTok, this.peek(-1)),
    };
  }

  private parseFuncDecl(): Stmt {
    const startTok = this.peek();
    const isMethod = Boolean(this.match('keyword', 'method'));
    const nameTok = this.advance();
    this.match('lparen');

    const params: FuncParam[] = [];
    while (this.peek().type !== 'rparen' && this.peek().type !== 'eof') {
      let typeHint: string | undefined;
      const typeRes = this.tryReadTypeAnnotation();
      if (typeRes) {
        typeHint = typeRes.typeHint;
        this.pos = typeRes.nextPos;
      }
      const pTok = this.peek();
      if (pTok.type === 'ident') {
        this.advance();
        let defaultValue: Expr | undefined;
        if (this.match('assign', '=')) {
          defaultValue = this.parseExpression();
        }
        params.push({
          name: pTok.value,
          typeHint,
          defaultValue,
          span: this.spanFrom(pTok, pTok),
        });
      } else {
        this.addError(pTok, 'Fonksiyon parametresi bekleniyor.');
        this.advance();
      }
      if (!this.match('comma')) break;
    }

    if (!this.match('rparen')) {
      this.addError(this.peek(), "Fonksiyon parametre listesinde ')' bekleniyor.");
    }
    if (!this.match('arrow')) {
      this.addError(this.peek(), "Fonksiyon tanımında '=>' bekleniyor.");
    }

    const body = this.parseBlock();
    return {
      kind: 'FuncDeclStmt',
      name: nameTok.value,
      isMethod,
      params,
      body,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  private parseIfStmt(): Stmt {
    const startTok = this.advance(); // 'if'
    const branches: Array<{ cond: Expr; body: Stmt[] }> = [];
    const firstCond = this.parseExpression();
    if (this.peek().type !== 'newline' && this.peek().type !== 'eof') {
      this.addError(this.peek(), `'if' koşulu sonrasında satır sonu bekleniyor.`);
      this.skipToEndOfStatement();
    }
    const firstBody = this.parseBlock();
    branches.push({ cond: firstCond, body: firstBody });

    let elseBody: Stmt[] | undefined;
    while (true) {
      this.skipNewlines();
      if (!this.match('keyword', 'else')) break;
      if (this.match('keyword', 'if')) {
        const c = this.parseExpression();
        const b = this.parseBlock();
        branches.push({ cond: c, body: b });
      } else {
        elseBody = this.parseBlock();
        break;
      }
    }

    return {
      kind: 'IfStmt',
      branches,
      elseBody,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  private parseForStmt(): Stmt {
    const startTok = this.advance(); // 'for'

    // for [k, v] in iterable
    if (this.match('lbracket')) {
      const kTok = this.advance();
      this.match('comma');
      const vTok = this.advance();
      this.match('rbracket');
      if (!this.match('keyword', 'in')) {
        this.addError(this.peek(), "for [...] sonrasında 'in' bekleniyor.");
      }
      const iterable = this.parseExpression();
      const body = this.parseBlock();
      return {
        kind: 'ForInStmt',
        keyVar: kTok.value,
        valVar: vTok.value,
        iterable,
        body,
        span: this.spanFrom(startTok, this.peek(-1)),
      };
    }

    const iterTok = this.advance();
    if (this.match('keyword', 'in')) {
      const iterable = this.parseExpression();
      const body = this.parseBlock();
      return {
        kind: 'ForInStmt',
        valVar: iterTok.value,
        iterable,
        body,
        span: this.spanFrom(startTok, this.peek(-1)),
      };
    }

    if (!this.match('assign', '=')) {
      this.addError(this.peek(), `for döngüsünde '=' veya 'in' bekleniyor.`);
      this.skipToEndOfStatement();
      return {
        kind: 'ForStmt',
        iterVar: iterTok.value,
        from: { kind: 'NumberLit', value: 0, span: this.spanFrom(startTok, startTok) },
        to: { kind: 'NumberLit', value: 0, span: this.spanFrom(startTok, startTok) },
        body: [],
        span: this.spanFrom(startTok, startTok),
      };
    }

    const from = this.parseExpression();
    if (!this.match('keyword', 'to')) {
      this.addError(this.peek(), "for döngüsünde 'to' bekleniyor.");
    }
    const to = this.parseExpression();
    let by: Expr | undefined;
    if (this.match('keyword', 'by')) {
      by = this.parseExpression();
    }
    const body = this.parseBlock();
    return {
      kind: 'ForStmt',
      iterVar: iterTok.value,
      from,
      to,
      by,
      body,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  private parseWhileStmt(): Stmt {
    const startTok = this.advance(); // 'while'
    const cond = this.parseExpression();
    const body = this.parseBlock();
    return {
      kind: 'WhileStmt',
      cond,
      body,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  private parseSwitchStmt(): Stmt {
    const startTok = this.advance(); // 'switch'
    let discriminant: Expr | undefined;
    if (this.peek().type !== 'newline' && this.peek().type !== 'indent' && this.peek().type !== 'eof') {
      discriminant = this.parseExpression();
    }
    const cases: Array<{ match?: Expr; body: Stmt[] }> = [];
    this.skipNewlines();
    if (this.match('indent')) {
      this.skipNewlines();
      while (this.peek().type !== 'dedent' && this.peek().type !== 'eof') {
        let matchExpr: Expr | undefined;
        if (!this.match('arrow')) {
          matchExpr = this.parseExpression();
          if (!this.match('arrow')) {
            this.addError(this.peek(), "switch dalında '=>' bekleniyor.");
            this.skipToEndOfStatement();
            this.skipNewlines();
            continue;
          }
        }
        const caseBody = this.parseBlock();
        cases.push({ match: matchExpr, body: caseBody });
        this.skipNewlines();
      }
      this.match('dedent');
    } else {
      this.addError(this.peek(), 'switch gövdesi girintili olmalıdır.');
    }

    return {
      kind: 'SwitchStmt',
      discriminant,
      cases,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  private parseTypeDecl(): Stmt {
    const startTok = this.advance(); // 'type'
    const nameTok = this.advance();
    const fields: Array<{ name: string; typeHint?: string; defaultValue?: Expr }> = [];
    this.skipNewlines();
    if (this.match('indent')) {
      this.skipNewlines();
      while (this.peek().type !== 'dedent' && this.peek().type !== 'eof') {
        let typeHint: string | undefined;
        const typeRes = this.tryReadTypeAnnotation();
        if (typeRes) {
          typeHint = typeRes.typeHint;
          this.pos = typeRes.nextPos;
        }
        const fieldTok = this.advance();
        let defaultValue: Expr | undefined;
        if (this.match('assign', '=')) {
          defaultValue = this.parseExpression();
        }
        fields.push({ name: fieldTok.value, typeHint, defaultValue });
        this.skipNewlines();
      }
      this.match('dedent');
    }
    return {
      kind: 'TypeDeclStmt',
      name: nameTok.value,
      fields,
      span: this.spanFrom(startTok, this.peek(-1)),
    };
  }

  // Expression parsing (Precedence climbing)
  private parseExpression(): Expr {
    const tok = this.peek();
    if (tok.type === 'keyword' && tok.value === 'if') {
      const stmt = this.parseIfStmt();
      if (stmt.kind === 'IfStmt') {
        return {
          kind: 'IfExpr',
          branches: stmt.branches,
          elseBody: stmt.elseBody,
          span: stmt.span,
        };
      }
    }
    if (tok.type === 'keyword' && tok.value === 'switch') {
      const stmt = this.parseSwitchStmt();
      if (stmt.kind === 'SwitchStmt') {
        return {
          kind: 'SwitchExpr',
          discriminant: stmt.discriminant,
          cases: stmt.cases,
          span: stmt.span,
        };
      }
    }
    return this.parseTernary();
  }

  private parseTernary(): Expr {
    const cond = this.parseOr();
    if (this.match('question')) {
      const whenTrue = this.parseExpression();
      if (!this.match('colon')) {
        this.addError(this.peek(), "Üçlü operatörde ('? ... :') ':' bekleniyor.");
        return {
          kind: 'TernaryExpr',
          cond,
          whenTrue,
          whenFalse: { kind: 'NaLit', span: this.spanFrom(this.peek(), this.peek()) },
          span: this.spanFromTokens(cond.span, whenTrue.span),
        };
      }
      const whenFalse = this.parseExpression();
      return {
        kind: 'TernaryExpr',
        cond,
        whenTrue,
        whenFalse,
        span: this.spanFromTokens(cond.span, whenFalse.span),
      };
    }
    return cond;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.match('keyword', 'or')) {
      const right = this.parseAnd();
      left = {
        kind: 'BinaryExpr',
        op: 'or',
        left,
        right,
        span: this.spanFromTokens(left.span, right.span),
      };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseEquality();
    while (this.match('keyword', 'and')) {
      const right = this.parseEquality();
      left = {
        kind: 'BinaryExpr',
        op: 'and',
        left,
        right,
        span: this.spanFromTokens(left.span, right.span),
      };
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseComparison();
    while (this.peek().type === 'op' && (this.peek().value === '==' || this.peek().value === '!=')) {
      const op = this.advance().value;
      const right = this.parseComparison();
      left = {
        kind: 'BinaryExpr',
        op,
        left,
        right,
        span: this.spanFromTokens(left.span, right.span),
      };
    }
    return left;
  }

  private parseComparison(): Expr {
    let left = this.parseAddSub();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '<' ||
        this.peek().value === '<=' ||
        this.peek().value === '>' ||
        this.peek().value === '>=')
    ) {
      const op = this.advance().value;
      const right = this.parseAddSub();
      left = {
        kind: 'BinaryExpr',
        op,
        left,
        right,
        span: this.spanFromTokens(left.span, right.span),
      };
    }
    return left;
  }

  private parseAddSub(): Expr {
    let left = this.parseMulDiv();
    while (this.peek().type === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.advance().value;
      const right = this.parseMulDiv();
      left = {
        kind: 'BinaryExpr',
        op,
        left,
        right,
        span: this.spanFromTokens(left.span, right.span),
      };
    }
    return left;
  }

  private parseMulDiv(): Expr {
    let left = this.parseUnary();
    while (
      this.peek().type === 'op' &&
      (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%')
    ) {
      const op = this.advance().value;
      const right = this.parseUnary();
      left = {
        kind: 'BinaryExpr',
        op,
        left,
        right,
        span: this.spanFromTokens(left.span, right.span),
      };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.type === 'keyword' && t.value === 'not') {
      this.advance();
      const expr = this.parseUnary();
      return {
        kind: 'UnaryExpr',
        op: 'not',
        expr,
        span: { line: t.line, col: t.col, endCol: expr.span.endCol },
      };
    }
    if (t.type === 'op' && (t.value === '-' || t.value === '+')) {
      this.advance();
      const expr = this.parseUnary();
      return {
        kind: 'UnaryExpr',
        op: t.value,
        expr,
        span: { line: t.line, col: t.col, endCol: expr.span.endCol },
      };
    }
    return this.parsePostfix();
  }

  private tryParseGenericArgsBeforeCall(): string[] | undefined {
    if (this.peek().type !== 'op' || this.peek().value !== '<') return undefined;
    let idx = this.pos + 1;
    const typeArgs: string[] = [];
    let current = '';
    let depth = 1;
    while (idx < this.tokens.length && depth > 0) {
      const tk = this.tokens[idx];
      if (tk.type === 'op' && tk.value === '<') {
        depth++;
        current += '<';
      } else if (tk.type === 'op' && tk.value === '>') {
        depth--;
        if (depth === 0) {
          if (current) typeArgs.push(current.trim());
          idx++;
          break;
        }
        current += '>';
      } else if (tk.type === 'comma' && depth === 1) {
        if (current) typeArgs.push(current.trim());
        current = '';
      } else if (tk.type === 'ident' || tk.type === 'dot') {
        current += tk.value;
      } else {
        return undefined;
      }
      idx++;
    }
    if (depth !== 0 || this.tokens[idx]?.type !== 'lparen') {
      return undefined;
    }
    this.pos = idx;
    return typeArgs;
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      if (this.match('dot')) {
        const propTok = this.peek();
        if (propTok.type === 'ident' || propTok.type === 'keyword') {
          this.advance();
          expr = {
            kind: 'MemberExpr',
            object: expr,
            property: propTok.value,
            span: { line: expr.span.line, col: expr.span.col, endCol: propTok.endCol },
          };
          continue;
        }
        this.addError(propTok, "'.' sonrasında üye adı bekleniyor.");
        break;
      }

      // Generic type arguments `<float>` immediately before `(`
      const typeArgs = this.tryParseGenericArgsBeforeCall();
      if (this.match('lparen')) {
        const args = this.parseCallArgs();
        const closeTok = this.peek(-1);
        expr = {
          kind: 'CallExpr',
          callee: expr,
          args,
          typeArgs,
          callSiteId: this.callSiteCounter++,
          span: { line: expr.span.line, col: expr.span.col, endCol: closeTok.endCol },
        };
        continue;
      }

      if (this.match('lbracket')) {
        const offset = this.parseExpression();
        if (!this.match('rbracket')) {
          this.addError(this.peek(), "Seri indeksinde ']' bekleniyor.");
        }
        const closeTok = this.peek(-1);
        expr = {
          kind: 'HistoryExpr',
          expr,
          offset,
          historyId: this.historyCounter++,
          span: { line: expr.span.line, col: expr.span.col, endCol: closeTok.endCol },
        };
        continue;
      }

      break;
    }
    return expr;
  }

  private parseCallArgs(): Array<{ name?: string; value: Expr }> {
    const args: Array<{ name?: string; value: Expr }> = [];
    if (this.match('rparen')) return args;

    while (this.peek().type !== 'eof') {
      if (
        (this.peek().type === 'ident' || this.peek().type === 'keyword') &&
        this.peek(1).type === 'assign' &&
        this.peek(1).value === '='
      ) {
        const nameTok = this.advance();
        this.advance(); // '='
        const value = this.parseExpression();
        args.push({ name: nameTok.value, value });
      } else {
        const value = this.parseExpression();
        args.push({ value });
      }
      if (!this.match('comma')) break;
    }

    if (!this.match('rparen')) {
      this.addError(this.peek(), "Fonksiyon çağrısında kapatma parantezi ')' bekleniyor.");
    }
    return args;
  }

  private parsePrimary(): Expr {
    const t = this.peek();

    if (t.type === 'number') {
      this.advance();
      return { kind: 'NumberLit', value: parseFloat(t.value), span: this.spanFrom(t, t) };
    }
    if (t.type === 'string') {
      this.advance();
      return { kind: 'StringLit', value: t.value, span: this.spanFrom(t, t) };
    }
    if (t.type === 'color') {
      this.advance();
      return { kind: 'ColorLit', value: t.value, span: this.spanFrom(t, t) };
    }
    if (t.type === 'keyword' && t.value === 'true') {
      this.advance();
      return { kind: 'BoolLit', value: true, span: this.spanFrom(t, t) };
    }
    if (t.type === 'keyword' && t.value === 'false') {
      this.advance();
      return { kind: 'BoolLit', value: false, span: this.spanFrom(t, t) };
    }
    if (t.type === 'keyword' && t.value === 'na') {
      this.advance();
      // Support both `na` literal and `na(x)` built-in function call
      if (this.peek().type === 'lparen') {
        return { kind: 'IdentExpr', name: 'na', span: this.spanFrom(t, t) };
      }
      return { kind: 'NaLit', span: this.spanFrom(t, t) };
    }
    if (t.type === 'ident') {
      this.advance();
      return { kind: 'IdentExpr', name: t.value, span: this.spanFrom(t, t) };
    }
    if (t.type === 'lparen') {
      this.advance();
      const first = this.parseExpression();
      if (this.match('comma')) {
        const items = [first];
        do {
          items.push(this.parseExpression());
        } while (this.match('comma'));
        if (!this.match('rparen')) {
          this.addError(this.peek(), "Parantez ')' ile kapatılmamış.");
        }
        return { kind: 'TupleExpr', items, span: this.spanFrom(t, this.peek(-1)) };
      }
      if (!this.match('rparen')) {
        this.addError(this.peek(), "Parantez ')' ile kapatılmamış.");
      }
      return first;
    }
    if (t.type === 'lbracket') {
      this.advance();
      const items: Expr[] = [];
      if (this.peek().type !== 'rbracket') {
        do {
          items.push(this.parseExpression());
        } while (this.match('comma'));
      }
      if (!this.match('rbracket')) {
        this.addError(this.peek(), "Köşeli parantez ']' ile kapatılmamış.");
      }
      return { kind: 'TupleExpr', items, span: this.spanFrom(t, this.peek(-1)) };
    }

    this.addError(t, `Beklenmeyen ifade '${t.value === '\\n' ? 'satır sonu' : t.value || t.type}'.`);
    if (t.type !== 'newline' && t.type !== 'dedent' && t.type !== 'eof') {
      this.advance();
    }
    return { kind: 'NaLit', span: this.spanFrom(t, t) };
  }

  private spanFrom(a: PineToken, b: PineToken): SourceSpan {
    return {
      line: a.line,
      col: a.col,
      endCol: b.endCol >= a.col && b.line === a.line ? b.endCol : a.endCol,
    };
  }

  private spanFromTokens(a: SourceSpan, b: SourceSpan): SourceSpan {
    return {
      line: a.line,
      col: a.col,
      endCol: b.line === a.line ? b.endCol : a.endCol,
    };
  }
}

function analyzeProgramSemantics(
  program: ProgramNode,
  rawLines: string[]
): ScriptDiagnostic[] {
  const diags: ScriptDiagnostic[] = [];
  const rootScope = new Set<string>(KNOWN_PINE_BUILTINS);
  const declaredFunctions = new Set<string>();
  const declaredTypes = new Set<string>();

  // Pre-collect top-level functions and UDT types so forward references work naturally
  const precollect = (stmts: Stmt[]) => {
    for (const s of stmts) {
      if (s.kind === 'FuncDeclStmt') {
        declaredFunctions.add(s.name);
        rootScope.add(s.name);
      } else if (s.kind === 'TypeDeclStmt') {
        declaredTypes.add(s.name);
        rootScope.add(s.name);
      }
    }
  };
  precollect(program.body);

  const pushSemanticError = (span: SourceSpan, message: string, token?: string) => {
    diags.push({
      line: span.line,
      column: span.col,
      endColumn: span.endCol,
      severity: 'error',
      lineText: rawLines[span.line - 1] || '',
      message,
      token,
    });
  };

  const checkExpr = (expr: Expr, scope: Set<string>, isCallee = false): void => {
    switch (expr.kind) {
      case 'IdentExpr': {
        if (!scope.has(expr.name) && !declaredTypes.has(expr.name)) {
          const hint = closestCandidate(expr.name, scope);
          const msg = isCallee
            ? `Tanımsız fonksiyon '${expr.name}()'.${hint ? ` Bunu mu demek istediniz: '${hint}()'?` : ''}`
            : `Tanımsız değişken veya sembol '${expr.name}'.${hint ? ` Bunu mu demek istediniz: '${hint}'?` : ''}`;
          pushSemanticError(expr.span, msg, expr.name);
        }
        break;
      }
      case 'MemberExpr': {
        if (expr.object.kind === 'IdentExpr') {
          const ns = expr.object.name;
          const validMembers = KNOWN_PINE_NAMESPACES[ns];
          if (validMembers) {
            if (!validMembers.has(expr.property)) {
              const hint = closestCandidate(expr.property, validMembers);
              pushSemanticError(
                expr.span,
                `'${ns}.${expr.property}' geçerli bir Pine Script üyesi değil.${hint ? ` Bunu mu demek istediniz: '${ns}.${hint}'?` : ''}`,
                `${ns}.${expr.property}`
              );
            }
            return;
          }
        }
        checkExpr(expr.object, scope, false);
        break;
      }
      case 'HistoryExpr':
        checkExpr(expr.expr, scope, false);
        checkExpr(expr.offset, scope, false);
        break;
      case 'UnaryExpr':
        checkExpr(expr.expr, scope, false);
        break;
      case 'BinaryExpr':
        checkExpr(expr.left, scope, false);
        checkExpr(expr.right, scope, false);
        break;
      case 'TernaryExpr':
        checkExpr(expr.cond, scope, false);
        checkExpr(expr.whenTrue, scope, false);
        checkExpr(expr.whenFalse, scope, false);
        break;
      case 'TupleExpr':
        for (const item of expr.items) checkExpr(item, scope, false);
        break;
      case 'CallExpr':
        checkExpr(expr.callee, scope, true);
        for (const a of expr.args) checkExpr(a.value, scope, false);
        break;
      case 'IfExpr':
        for (const b of expr.branches) {
          checkExpr(b.cond, scope, false);
          checkBlock(b.body, new Set(scope));
        }
        if (expr.elseBody) checkBlock(expr.elseBody, new Set(scope));
        break;
      case 'SwitchExpr':
        if (expr.discriminant) checkExpr(expr.discriminant, scope, false);
        for (const c of expr.cases) {
          if (c.match) checkExpr(c.match, scope, false);
          checkBlock(c.body, new Set(scope));
        }
        break;
      default:
        break;
    }
  };

  const checkBlock = (stmts: Stmt[], scope: Set<string>): void => {
    for (const s of stmts) {
      switch (s.kind) {
        case 'VarDeclStmt':
          checkExpr(s.value, scope, false);
          scope.add(s.name);
          break;
        case 'TupleDeclStmt':
          checkExpr(s.value, scope, false);
          for (const n of s.names) scope.add(n);
          break;
        case 'AssignStmt':
          if (!scope.has(s.target)) {
            const hint = closestCandidate(s.target, scope);
            pushSemanticError(
              s.span,
              `Atama yapılan '${s.target}' değişkeni daha önce tanımlanmamış.${hint ? ` Bunu mu demek istediniz: '${hint}'?` : ''}`,
              s.target
            );
          }
          checkExpr(s.value, scope, false);
          break;
        case 'MemberAssignStmt':
          checkExpr(s.object, scope, false);
          checkExpr(s.value, scope, false);
          break;
        case 'FuncDeclStmt': {
          scope.add(s.name);
          const fnScope = new Set(scope);
          for (const p of s.params) {
            if (p.defaultValue) checkExpr(p.defaultValue, fnScope, false);
            fnScope.add(p.name);
          }
          checkBlock(s.body, fnScope);
          break;
        }
        case 'IfStmt':
          for (const b of s.branches) {
            checkExpr(b.cond, scope, false);
            checkBlock(b.body, new Set(scope));
          }
          if (s.elseBody) checkBlock(s.elseBody, new Set(scope));
          break;
        case 'ForStmt': {
          checkExpr(s.from, scope, false);
          checkExpr(s.to, scope, false);
          if (s.by) checkExpr(s.by, scope, false);
          const loopScope = new Set(scope);
          loopScope.add(s.iterVar);
          checkBlock(s.body, loopScope);
          break;
        }
        case 'ForInStmt': {
          checkExpr(s.iterable, scope, false);
          const loopScope = new Set(scope);
          if (s.keyVar) loopScope.add(s.keyVar);
          loopScope.add(s.valVar);
          checkBlock(s.body, loopScope);
          break;
        }
        case 'WhileStmt':
          checkExpr(s.cond, scope, false);
          checkBlock(s.body, new Set(scope));
          break;
        case 'SwitchStmt':
          if (s.discriminant) checkExpr(s.discriminant, scope, false);
          for (const c of s.cases) {
            if (c.match) checkExpr(c.match, scope, false);
            checkBlock(c.body, new Set(scope));
          }
          break;
        case 'TypeDeclStmt':
          scope.add(s.name);
          break;
        case 'ExprStmt':
          checkExpr(s.expr, scope, false);
          break;
        default:
          break;
      }
    }
  };

  checkBlock(program.body, rootScope);
  return diags;
}

export interface ParsedPineProgram {
  program: ProgramNode;
  diagnostics: ScriptDiagnostic[];
  pineVersion: 6 | 5 | 4;
}

export function parsePineScript(code: string): ParsedPineProgram {
  const rawLines = code.split(/\r?\n/);
  const { tokens, diagnostics: lexDiags, version } = tokenizePine(code);
  const parser = new PineParser(tokens, rawLines, lexDiags);
  const program = parser.parseProgram(version);
  const semDiags = analyzeProgramSemantics(program, rawLines);

  const merged = [...parser.diagnostics, ...semDiags];
  const seen = new Set<string>();
  const diagnostics = merged
    .filter((d) => {
      const key = `${d.line}:${d.column}:${d.message}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.line !== b.line ? a.line - b.line : a.column - b.column));

  return {
    program,
    diagnostics,
    pineVersion: version,
  };
}
