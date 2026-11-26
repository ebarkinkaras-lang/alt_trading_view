export interface SourceSpan {
  line: number;
  col: number;
  endCol: number;
}

export type Expr =
  | { kind: 'NumberLit'; value: number; span: SourceSpan }
  | { kind: 'StringLit'; value: string; span: SourceSpan }
  | { kind: 'BoolLit'; value: boolean; span: SourceSpan }
  | { kind: 'ColorLit'; value: string; span: SourceSpan }
  | { kind: 'NaLit'; span: SourceSpan }
  | { kind: 'IdentExpr'; name: string; span: SourceSpan }
  | { kind: 'MemberExpr'; object: Expr; property: string; span: SourceSpan }
  | { kind: 'HistoryExpr'; expr: Expr; offset: Expr; historyId: number; span: SourceSpan }
  | { kind: 'UnaryExpr'; op: '-' | '+' | 'not'; expr: Expr; span: SourceSpan }
  | { kind: 'BinaryExpr'; op: string; left: Expr; right: Expr; span: SourceSpan }
  | { kind: 'TernaryExpr'; cond: Expr; whenTrue: Expr; whenFalse: Expr; span: SourceSpan }
  | { kind: 'TupleExpr'; items: Expr[]; span: SourceSpan }
  | {
      kind: 'CallExpr';
      callee: Expr;
      args: Array<{ name?: string; value: Expr }>;
      typeArgs?: string[];
      callSiteId: number;
      span: SourceSpan;
    }
  | {
      kind: 'IfExpr';
      branches: Array<{ cond: Expr; body: Stmt[] }>;
      elseBody?: Stmt[];
      span: SourceSpan;
    }
  | {
      kind: 'SwitchExpr';
      discriminant?: Expr;
      cases: Array<{ match?: Expr; body: Stmt[] }>;
      span: SourceSpan;
    };

export interface FuncParam {
  name: string;
  typeHint?: string;
  defaultValue?: Expr;
  span: SourceSpan;
}

export interface FuncDeclStmt {
  kind: 'FuncDeclStmt';
  name: string;
  isMethod: boolean;
  params: FuncParam[];
  body: Stmt[];
  span: SourceSpan;
}

export interface TypeDeclStmt {
  kind: 'TypeDeclStmt';
  name: string;
  fields: Array<{ name: string; typeHint?: string; defaultValue?: Expr }>;
  span: SourceSpan;
}

export type Stmt =
  | {
      kind: 'VarDeclStmt';
      qualifier: 'var' | 'varip' | 'const' | 'normal';
      typeHint?: string;
      name: string;
      value: Expr;
      span: SourceSpan;
    }
  | {
      kind: 'TupleDeclStmt';
      names: string[];
      isReassign: boolean;
      value: Expr;
      span: SourceSpan;
    }
  | {
      kind: 'AssignStmt';
      target: string;
      op: ':=' | '+=' | '-=' | '*=' | '/=' | '%=';
      value: Expr;
      span: SourceSpan;
    }
  | {
      kind: 'MemberAssignStmt';
      object: Expr;
      property: string;
      op: ':=' | '=' | '+=' | '-=' | '*=' | '/=' | '%=';
      value: Expr;
      span: SourceSpan;
    }
  | FuncDeclStmt
  | {
      kind: 'IfStmt';
      branches: Array<{ cond: Expr; body: Stmt[] }>;
      elseBody?: Stmt[];
      span: SourceSpan;
    }
  | {
      kind: 'ForStmt';
      iterVar: string;
      from: Expr;
      to: Expr;
      by?: Expr;
      body: Stmt[];
      span: SourceSpan;
    }
  | {
      kind: 'ForInStmt';
      keyVar?: string;
      valVar: string;
      iterable: Expr;
      body: Stmt[];
      span: SourceSpan;
    }
  | {
      kind: 'WhileStmt';
      cond: Expr;
      body: Stmt[];
      span: SourceSpan;
    }
  | {
      kind: 'SwitchStmt';
      discriminant?: Expr;
      cases: Array<{ match?: Expr; body: Stmt[] }>;
      span: SourceSpan;
    }
  | TypeDeclStmt
  | { kind: 'BreakStmt'; span: SourceSpan }
  | { kind: 'ContinueStmt'; span: SourceSpan }
  | { kind: 'ExprStmt'; expr: Expr; span: SourceSpan };

export interface ProgramNode {
  version: 6 | 5 | 4;
  body: Stmt[];
  totalCallSites: number;
  totalHistoryNodes: number;
}
