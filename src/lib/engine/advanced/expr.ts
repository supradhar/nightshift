/**
 * Safe recursive-descent expression lexer, parser, and evaluator for FlowForge
 * workflow conditions, transforms, and dynamic step bindings. No eval or Function().
 */

export type ExprValue = string | number | boolean | null | ExprValue[] | { [key: string]: ExprValue };

type TokenKind =
  | "number"
  | "string"
  | "ident"
  | "op"
  | "lparen"
  | "rparen"
  | "lbracket"
  | "rbracket"
  | "dot"
  | "comma"
  | "question"
  | "colon"
  | "eof";

interface Token {
  kind: TokenKind;
  value: string;
  pos: number;
}

export type ExprNode =
  | { kind: "literal"; value: string | number | boolean | null }
  | { kind: "ident"; name: string }
  | { kind: "array"; elements: ExprNode[] }
  | { kind: "member"; object: ExprNode; property: string }
  | { kind: "index"; object: ExprNode; index: ExprNode }
  | { kind: "call"; callee: string; args: ExprNode[] }
  | { kind: "unary"; op: "!" | "-"; arg: ExprNode }
  | { kind: "binary"; op: string; left: ExprNode; right: ExprNode }
  | { kind: "ternary"; test: ExprNode; consequent: ExprNode; alternate: ExprNode };

export class ExpressionError extends Error {
  constructor(message: string, public readonly pos?: number) {
    super(pos !== undefined ? `${message} (at offset ${pos})` : message);
    this.name = "ExpressionError";
  }
}

const TWO_CHAR_OPS = new Set(["==", "!=", ">=", "<=", "&&", "||"]);
const ONE_CHAR_OPS = new Set(["+", "-", "*", "/", "%", ">", "<", "!"]);

export function tokenizeExpression(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      const start = i++;
      let str = "";
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\" && i + 1 < source.length) {
          const esc = source[i + 1]!;
          if (esc === "n") str += "\n";
          else if (esc === "t") str += "\t";
          else str += esc;
          i += 2;
        } else {
          str += source[i]!;
          i++;
        }
      }
      if (i >= source.length) throw new ExpressionError("Unterminated string literal", start);
      i++;
      tokens.push({ kind: "string", value: str, pos: start });
      continue;
    }

    if (/[0-9]/.test(ch)) {
      const start = i;
      while (i < source.length && /[0-9.]/.test(source[i]!)) i++;
      const numStr = source.slice(start, i);
      if (!Number.isFinite(Number(numStr))) {
        throw new ExpressionError(`Invalid number "${numStr}"`, start);
      }
      tokens.push({ kind: "number", value: numStr, pos: start });
      continue;
    }

    if (/[a-zA-Z_$]/.test(ch)) {
      const start = i;
      while (i < source.length && /[a-zA-Z0-9_$]/.test(source[i]!)) i++;
      tokens.push({ kind: "ident", value: source.slice(start, i), pos: start });
      continue;
    }

    const two = source.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ kind: "op", value: two, pos: i });
      i += 2;
      continue;
    }

    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ kind: "op", value: ch, pos: i });
      i++;
      continue;
    }

    const singleMap: Record<string, TokenKind> = {
      "(": "lparen",
      ")": "rparen",
      "[": "lbracket",
      "]": "rbracket",
      ".": "dot",
      ",": "comma",
      "?": "question",
      ":": "colon",
    };
    const mapped = singleMap[ch];
    if (mapped) {
      tokens.push({ kind: mapped, value: ch, pos: i });
      i++;
      continue;
    }

    throw new ExpressionError(`Unexpected character "${ch}"`, i);
  }

  tokens.push({ kind: "eof", value: "", pos: i });
  return tokens;
}

class Parser {
  private idx = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.idx] ?? this.tokens[this.tokens.length - 1]!;
  }

  private consume(): Token {
    const tok = this.peek();
    this.idx++;
    return tok;
  }

  private matchOp(ops: string[]): string | null {
    const tok = this.peek();
    if (tok.kind === "op" && ops.includes(tok.value)) {
      this.idx++;
      return tok.value;
    }
    return null;
  }

  parse(): ExprNode {
    const node = this.parseTernary();
    if (this.peek().kind !== "eof") {
      throw new ExpressionError(`Unexpected token "${this.peek().value}"`, this.peek().pos);
    }
    return node;
  }

  private parseTernary(): ExprNode {
    const test = this.parseOr();
    if (this.peek().kind === "question") {
      this.consume();
      const consequent = this.parseTernary();
      if (this.peek().kind !== "colon") {
        throw new ExpressionError("Expected ':' in ternary expression", this.peek().pos);
      }
      this.consume();
      const alternate = this.parseTernary();
      return { kind: "ternary", test, consequent, alternate };
    }
    return test;
  }

  private parseOr(): ExprNode {
    let left = this.parseAnd();
    while (this.matchOp(["||"])) {
      left = { kind: "binary", op: "||", left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): ExprNode {
    let left = this.parseEquality();
    while (this.matchOp(["&&"])) {
      left = { kind: "binary", op: "&&", left, right: this.parseEquality() };
    }
    return left;
  }

  private parseEquality(): ExprNode {
    let left = this.parseComparison();
    let op: string | null;
    while ((op = this.matchOp(["==", "!="]))) {
      left = { kind: "binary", op, left, right: this.parseComparison() };
    }
    return left;
  }

  private parseComparison(): ExprNode {
    let left = this.parseAdditive();
    let op: string | null;
    while ((op = this.matchOp([">", ">=", "<", "<="]))) {
      left = { kind: "binary", op, left, right: this.parseAdditive() };
    }
    return left;
  }

  private parseAdditive(): ExprNode {
    let left = this.parseMultiplicative();
    let op: string | null;
    while ((op = this.matchOp(["+", "-"]))) {
      left = { kind: "binary", op, left, right: this.parseMultiplicative() };
    }
    return left;
  }

  private parseMultiplicative(): ExprNode {
    let left = this.parseUnary();
    let op: string | null;
    while ((op = this.matchOp(["*", "/", "%"]))) {
      left = { kind: "binary", op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): ExprNode {
    const op = this.matchOp(["!", "-"]);
    if (op === "!" || op === "-") {
      return { kind: "unary", op, arg: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): ExprNode {
    let expr = this.parsePrimary();
    while (true) {
      if (this.peek().kind === "dot") {
        this.consume();
        const prop = this.peek();
        if (prop.kind !== "ident" && prop.kind !== "number") {
          throw new ExpressionError("Expected property name after '.'", prop.pos);
        }
        this.consume();
        expr = { kind: "member", object: expr, property: prop.value };
        continue;
      }
      if (this.peek().kind === "lbracket") {
        this.consume();
        const index = this.parseTernary();
        if (this.peek().kind !== "rbracket") {
          throw new ExpressionError("Expected ']'", this.peek().pos);
        }
        this.consume();
        expr = { kind: "index", object: expr, index };
        continue;
      }
      break;
    }
    return expr;
  }

  private parsePrimary(): ExprNode {
    const tok = this.peek();
    if (tok.kind === "number") {
      this.consume();
      return { kind: "literal", value: Number(tok.value) };
    }
    if (tok.kind === "string") {
      this.consume();
      return { kind: "literal", value: tok.value };
    }
    if (tok.kind === "ident") {
      this.consume();
      if (tok.value === "true") return { kind: "literal", value: true };
      if (tok.value === "false") return { kind: "literal", value: false };
      if (tok.value === "null") return { kind: "literal", value: null };
      if (this.peek().kind === "lparen") {
        this.consume();
        const args: ExprNode[] = [];
        if (this.peek().kind !== "rparen") {
          args.push(this.parseTernary());
          while (this.peek().kind === "comma") {
            this.consume();
            args.push(this.parseTernary());
          }
        }
        if (this.peek().kind !== "rparen") {
          throw new ExpressionError("Expected ')' after function arguments", this.peek().pos);
        }
        this.consume();
        return { kind: "call", callee: tok.value, args };
      }
      return { kind: "ident", name: tok.value };
    }
    if (tok.kind === "lparen") {
      this.consume();
      const inner = this.parseTernary();
      if (this.peek().kind !== "rparen") {
        throw new ExpressionError("Expected ')'", this.peek().pos);
      }
      this.consume();
      return inner;
    }
    if (tok.kind === "lbracket") {
      this.consume();
      const elements: ExprNode[] = [];
      if (this.peek().kind !== "rbracket") {
        elements.push(this.parseTernary());
        while (this.peek().kind === "comma") {
          this.consume();
          elements.push(this.parseTernary());
        }
      }
      if (this.peek().kind !== "rbracket") {
        throw new ExpressionError("Expected ']'", this.peek().pos);
      }
      this.consume();
      return { kind: "array", elements };
    }

    throw new ExpressionError(`Unexpected token "${tok.value || "EOF"}"`, tok.pos);
  }
}

export function parseExpression(source: string): ExprNode {
  return new Parser(tokenizeExpression(source)).parse();
}

export function isTruthy(val: ExprValue): boolean {
  if (val === null || val === false || val === 0 || val === "") return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

const BUILTINS: Record<string, (args: ExprValue[]) => ExprValue> = {
  len: ([v]) => (typeof v === "string" || Array.isArray(v) ? v.length : v && typeof v === "object" ? Object.keys(v).length : 0),
  lower: ([v]) => String(v ?? "").toLowerCase(),
  upper: ([v]) => String(v ?? "").toUpperCase(),
  trim: ([v]) => String(v ?? "").trim(),
  contains: ([haystack, needle]) => {
    if (Array.isArray(haystack)) return haystack.some((item) => item === needle);
    return String(haystack ?? "").toLowerCase().includes(String(needle ?? "").toLowerCase());
  },
  split: ([str, sep]) => String(str ?? "").split(String(sep ?? ",")),
  join: ([arr, sep]) => (Array.isArray(arr) ? arr.map((x) => String(x ?? "")).join(String(sep ?? ",")) : String(arr ?? "")),
  round: ([n]) => Math.round(Number(n ?? 0)),
  floor: ([n]) => Math.floor(Number(n ?? 0)),
  ceil: ([n]) => Math.ceil(Number(n ?? 0)),
  abs: ([n]) => Math.abs(Number(n ?? 0)),
  min: (args) => Math.min(...args.map((a) => Number(a ?? 0))),
  max: (args) => Math.max(...args.map((a) => Number(a ?? 0))),
  coalesce: (args) => args.find((a) => a !== null && a !== "") ?? null,
  if: ([cond, yes, no]) => (isTruthy(cond ?? null) ? (yes ?? null) : (no ?? null)),
  regexMatch: ([str, pat]) => {
    try {
      return new RegExp(String(pat ?? "")).test(String(str ?? ""));
    } catch {
      return false;
    }
  },
  toNumber: ([v]) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  },
  toString: ([v]: ExprValue[]) => (v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v)),
};

function toExprValue(val: unknown): ExprValue {
  if (val === undefined || val === null) return null;
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") return val;
  if (Array.isArray(val)) return val.map(toExprValue);
  if (typeof val === "object") {
    const out: { [key: string]: ExprValue } = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = toExprValue(v);
    }
    return out;
  }
  return String(val);
}

export function evaluateAst(node: ExprNode, scope: Record<string, unknown>, depth = 0): ExprValue {
  if (depth > 64) throw new ExpressionError("Expression evaluation depth limit exceeded");

  switch (node.kind) {
    case "literal":
      return node.value;
    case "ident":
      return toExprValue(scope[node.name]);
    case "array":
      return node.elements.map((el) => evaluateAst(el, scope, depth + 1));
    case "member": {
      const obj = evaluateAst(node.object, scope, depth + 1);
      if (obj === null || typeof obj !== "object") return null;
      if (Array.isArray(obj)) {
        const idx = Number(node.property);
        return Number.isInteger(idx) ? (obj[idx] ?? null) : null;
      }
      return obj[node.property] ?? null;
    }
    case "index": {
      const obj = evaluateAst(node.object, scope, depth + 1);
      const idxVal = evaluateAst(node.index, scope, depth + 1);
      if (Array.isArray(obj) && typeof idxVal === "number") {
        return obj[idxVal] ?? null;
      }
      if (obj && typeof obj === "object" && !Array.isArray(obj) && idxVal !== null) {
        return obj[String(idxVal)] ?? null;
      }
      return null;
    }
    case "call": {
      const fn = BUILTINS[node.callee];
      if (!fn) throw new ExpressionError(`Unknown function "${node.callee}"`);
      const args = node.args.map((a) => evaluateAst(a, scope, depth + 1));
      return fn(args);
    }
    case "unary": {
      const val = evaluateAst(node.arg, scope, depth + 1);
      return node.op === "!" ? !isTruthy(val) : -Number(val ?? 0);
    }
    case "ternary": {
      const cond = evaluateAst(node.test, scope, depth + 1);
      return evaluateAst(isTruthy(cond) ? node.consequent : node.alternate, scope, depth + 1);
    }
    case "binary": {
      if (node.op === "&&") {
        const l = evaluateAst(node.left, scope, depth + 1);
        return isTruthy(l) ? evaluateAst(node.right, scope, depth + 1) : l;
      }
      if (node.op === "||") {
        const l = evaluateAst(node.left, scope, depth + 1);
        return isTruthy(l) ? l : evaluateAst(node.right, scope, depth + 1);
      }
      const l = evaluateAst(node.left, scope, depth + 1);
      const r = evaluateAst(node.right, scope, depth + 1);
      switch (node.op) {
        case "+":
          return typeof l === "string" || typeof r === "string"
            ? `${l ?? ""}${r ?? ""}`
            : Number(l ?? 0) + Number(r ?? 0);
        case "-":
          return Number(l ?? 0) - Number(r ?? 0);
        case "*":
          return Number(l ?? 0) * Number(r ?? 0);
        case "/": {
          const denom = Number(r ?? 0);
          return denom === 0 ? 0 : Number(l ?? 0) / denom;
        }
        case "%": {
          const denom = Number(r ?? 0);
          return denom === 0 ? 0 : Number(l ?? 0) % denom;
        }
        case "==":
          return l === r;
        case "!=":
          return l !== r;
        case ">":
          return Number(l ?? 0) > Number(r ?? 0);
        case ">=":
          return Number(l ?? 0) >= Number(r ?? 0);
        case "<":
          return Number(l ?? 0) < Number(r ?? 0);
        case "<=":
          return Number(l ?? 0) <= Number(r ?? 0);
        default:
          throw new ExpressionError(`Unsupported operator "${node.op}"`);
      }
    }
  }
}

export function evaluateExpression(source: string, scope: Record<string, unknown> = {}): ExprValue {
  return evaluateAst(parseExpression(source), scope);
}
