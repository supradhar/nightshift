/**
 * Composable runtime schema validation library with full TypeScript inference
 * and structured path-level error reporting. Zero external dependencies.
 */

export interface ValidationIssue {
  path: string[];
  code: string;
  message: string;
}

export class SchemaValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    const summary = issues
      .map((issue) => `${issue.path.length ? issue.path.join(".") : "<root>"}: ${issue.message}`)
      .join("; ");
    super(`Validation failed: ${summary}`);
    this.name = "SchemaValidationError";
    this.issues = issues;
  }
}

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; issues: ValidationIssue[] };

export interface Validator<T> {
  readonly kind: string;
  _parse(input: unknown, path: string[]): ParseResult<T>;
  parse(input: unknown): T;
  safeParse(input: unknown): ParseResult<T>;
  optional(): Validator<T | undefined>;
  nullable(): Validator<T | null>;
  default(fallback: T | (() => T)): Validator<T>;
  refine(predicate: (value: T) => boolean, message: string, code?: string): Validator<T>;
  transform<U>(fn: (value: T) => U): Validator<U>;
}

export type InferSchema<V> = V extends Validator<infer T> ? T : never;

function fail<T>(path: string[], code: string, message: string): ParseResult<T> {
  return { ok: false, issues: [{ path, code, message }] };
}

abstract class BaseValidator<T> implements Validator<T> {
  abstract readonly kind: string;
  abstract _parse(input: unknown, path: string[]): ParseResult<T>;

  safeParse(input: unknown): ParseResult<T> {
    return this._parse(input, []);
  }

  parse(input: unknown): T {
    const res = this._parse(input, []);
    if (!res.ok) throw new SchemaValidationError(res.issues);
    return res.data;
  }

  optional(): Validator<T | undefined> {
    return new OptionalValidator(this);
  }

  nullable(): Validator<T | null> {
    return new NullableValidator(this);
  }

  default(fallback: T | (() => T)): Validator<T> {
    return new DefaultValidator(this, fallback);
  }

  refine(predicate: (value: T) => boolean, message: string, code = "custom"): Validator<T> {
    return new RefineValidator(this, predicate, message, code);
  }

  transform<U>(fn: (value: T) => U): Validator<U> {
    return new TransformValidator(this, fn);
  }
}

class OptionalValidator<T> extends BaseValidator<T | undefined> {
  readonly kind = "optional";
  constructor(private readonly inner: Validator<T>) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<T | undefined> {
    if (input === undefined) return { ok: true, data: undefined };
    return this.inner._parse(input, path);
  }
}

class NullableValidator<T> extends BaseValidator<T | null> {
  readonly kind = "nullable";
  constructor(private readonly inner: Validator<T>) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<T | null> {
    if (input === null) return { ok: true, data: null };
    return this.inner._parse(input, path);
  }
}

class DefaultValidator<T> extends BaseValidator<T> {
  readonly kind = "default";
  constructor(
    private readonly inner: Validator<T>,
    private readonly fallback: T | (() => T),
  ) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<T> {
    if (input === undefined) {
      const value = typeof this.fallback === "function" ? (this.fallback as () => T)() : this.fallback;
      return { ok: true, data: value };
    }
    return this.inner._parse(input, path);
  }
}

class RefineValidator<T> extends BaseValidator<T> {
  readonly kind = "refine";
  constructor(
    private readonly inner: Validator<T>,
    private readonly predicate: (value: T) => boolean,
    private readonly message: string,
    private readonly code: string,
  ) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<T> {
    const res = this.inner._parse(input, path);
    if (!res.ok) return res;
    if (!this.predicate(res.data)) return fail(path, this.code, this.message);
    return res;
  }
}

class TransformValidator<T, U> extends BaseValidator<U> {
  readonly kind = "transform";
  constructor(
    private readonly inner: Validator<T>,
    private readonly fn: (value: T) => U,
  ) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<U> {
    const res = this.inner._parse(input, path);
    if (!res.ok) return res;
    try {
      return { ok: true, data: this.fn(res.data) };
    } catch (err) {
      return fail(path, "transform_error", err instanceof Error ? err.message : "Transform failed");
    }
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class StringValidator extends BaseValidator<string> {
  readonly kind = "string";
  private readonly checks: Array<(val: string, path: string[]) => ValidationIssue | null> = [];
  private shouldTrim = false;
  private caseTransform: "lower" | "upper" | null = null;

  private cloneWith(check: (val: string, path: string[]) => ValidationIssue | null): StringValidator {
    const next = new StringValidator();
    next.shouldTrim = this.shouldTrim;
    next.caseTransform = this.caseTransform;
    next.checks.push(...this.checks, check);
    return next;
  }

  trim(): StringValidator {
    const next = new StringValidator();
    next.shouldTrim = true;
    next.caseTransform = this.caseTransform;
    next.checks.push(...this.checks);
    return next;
  }

  toLowerCase(): StringValidator {
    const next = new StringValidator();
    next.shouldTrim = this.shouldTrim;
    next.caseTransform = "lower";
    next.checks.push(...this.checks);
    return next;
  }

  min(length: number, message = `Must be at least ${length} characters`): StringValidator {
    return this.cloneWith((val, path) => (val.length < length ? { path, code: "too_small", message } : null));
  }

  max(length: number, message = `Must be at most ${length} characters`): StringValidator {
    return this.cloneWith((val, path) => (val.length > length ? { path, code: "too_big", message } : null));
  }

  nonEmpty(message = "Cannot be empty"): StringValidator {
    return this.min(1, message);
  }

  regex(pattern: RegExp, message = "Invalid format"): StringValidator {
    return this.cloneWith((val, path) => {
      pattern.lastIndex = 0;
      return pattern.test(val) ? null : { path, code: "invalid_string", message };
    });
  }

  email(message = "Invalid email address"): StringValidator {
    return this.regex(EMAIL_RE, message);
  }

  uuid(message = "Invalid UUID"): StringValidator {
    return this.regex(UUID_RE, message);
  }

  slug(message = "Must be a lowercase hyphenated slug"): StringValidator {
    return this.regex(SLUG_RE, message);
  }

  url(protocols: string[] = ["http:", "https:"], message = "Invalid URL"): StringValidator {
    return this.cloneWith((val, path) => {
      try {
        const parsed = new URL(val);
        if (!protocols.includes(parsed.protocol)) {
          return { path, code: "invalid_url_protocol", message: `URL protocol must be one of ${protocols.join(", ")}` };
        }
        return null;
      } catch {
        return { path, code: "invalid_url", message };
      }
    });
  }

  isoDate(message = "Invalid ISO-8601 date string"): StringValidator {
    return this.cloneWith((val, path) => {
      const ts = Date.parse(val);
      return Number.isFinite(ts) ? null : { path, code: "invalid_date", message };
    });
  }

  _parse(input: unknown, path: string[]): ParseResult<string> {
    if (typeof input !== "string") return fail(path, "invalid_type", "Expected a string");
    let value = this.shouldTrim ? input.trim() : input;
    if (this.caseTransform === "lower") value = value.toLowerCase();
    if (this.caseTransform === "upper") value = value.toUpperCase();
    const issues: ValidationIssue[] = [];
    for (const check of this.checks) {
      const issue = check(value, path);
      if (issue) issues.push(issue);
    }
    return issues.length ? { ok: false, issues } : { ok: true, data: value };
  }
}

export class NumberValidator extends BaseValidator<number> {
  readonly kind = "number";
  private readonly checks: Array<(val: number, path: string[]) => ValidationIssue | null> = [];
  private coerceInput = false;

  private cloneWith(check: (val: number, path: string[]) => ValidationIssue | null): NumberValidator {
    const next = new NumberValidator();
    next.coerceInput = this.coerceInput;
    next.checks.push(...this.checks, check);
    return next;
  }

  coerce(): NumberValidator {
    const next = new NumberValidator();
    next.coerceInput = true;
    next.checks.push(...this.checks);
    return next;
  }

  int(message = "Expected an integer"): NumberValidator {
    return this.cloneWith((val, path) => (Number.isInteger(val) ? null : { path, code: "not_integer", message }));
  }

  min(limit: number, message = `Must be >= ${limit}`): NumberValidator {
    return this.cloneWith((val, path) => (val < limit ? { path, code: "too_small", message } : null));
  }

  max(limit: number, message = `Must be <= ${limit}`): NumberValidator {
    return this.cloneWith((val, path) => (val > limit ? { path, code: "too_big", message } : null));
  }

  positive(message = "Must be > 0"): NumberValidator {
    return this.cloneWith((val, path) => (val <= 0 ? { path, code: "not_positive", message } : null));
  }

  nonNegative(message = "Must be >= 0"): NumberValidator {
    return this.min(0, message);
  }

  _parse(input: unknown, path: string[]): ParseResult<number> {
    let val = input;
    if (this.coerceInput && typeof input === "string" && input.trim() !== "") {
      val = Number(input);
    }
    if (typeof val !== "number" || !Number.isFinite(val)) {
      return fail(path, "invalid_type", "Expected a finite number");
    }
    const issues: ValidationIssue[] = [];
    for (const check of this.checks) {
      const issue = check(val, path);
      if (issue) issues.push(issue);
    }
    return issues.length ? { ok: false, issues } : { ok: true, data: val };
  }
}

class BooleanValidator extends BaseValidator<boolean> {
  readonly kind = "boolean";
  constructor(private readonly coerceInput = false) {
    super();
  }
  coerce(): BooleanValidator {
    return new BooleanValidator(true);
  }
  _parse(input: unknown, path: string[]): ParseResult<boolean> {
    if (typeof input === "boolean") return { ok: true, data: input };
    if (this.coerceInput) {
      if (input === "true" || input === "1" || input === 1) return { ok: true, data: true };
      if (input === "false" || input === "0" || input === 0) return { ok: true, data: false };
    }
    return fail(path, "invalid_type", "Expected a boolean");
  }
}

class LiteralValidator<T extends string | number | boolean> extends BaseValidator<T> {
  readonly kind = "literal";
  constructor(private readonly expected: T) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<T> {
    return input === this.expected
      ? { ok: true, data: this.expected }
      : fail(path, "invalid_literal", `Expected literal ${JSON.stringify(this.expected)}`);
  }
}

class EnumValidator<T extends string> extends BaseValidator<T> {
  readonly kind = "enum";
  private readonly allowed: Set<string>;
  constructor(private readonly values: readonly T[]) {
    super();
    this.allowed = new Set(values);
  }
  _parse(input: unknown, path: string[]): ParseResult<T> {
    if (typeof input === "string" && this.allowed.has(input)) {
      return { ok: true, data: input as T };
    }
    return fail(path, "invalid_enum", `Expected one of: ${this.values.join(", ")}`);
  }
}

export class ArrayValidator<T> extends BaseValidator<T[]> {
  readonly kind = "array";
  private minLen?: number;
  private maxLen?: number;

  constructor(private readonly item: Validator<T>) {
    super();
  }

  min(len: number): ArrayValidator<T> {
    const next = new ArrayValidator(this.item);
    next.minLen = len;
    next.maxLen = this.maxLen;
    return next;
  }

  max(len: number): ArrayValidator<T> {
    const next = new ArrayValidator(this.item);
    next.minLen = this.minLen;
    next.maxLen = len;
    return next;
  }

  _parse(input: unknown, path: string[]): ParseResult<T[]> {
    if (!Array.isArray(input)) return fail(path, "invalid_type", "Expected an array");
    const issues: ValidationIssue[] = [];
    if (this.minLen !== undefined && input.length < this.minLen) {
      issues.push({ path, code: "too_small", message: `Array must have at least ${this.minLen} items` });
    }
    if (this.maxLen !== undefined && input.length > this.maxLen) {
      issues.push({ path, code: "too_big", message: `Array must have at most ${this.maxLen} items` });
    }
    const out: T[] = [];
    for (let i = 0; i < input.length; i++) {
      const res = this.item._parse(input[i], [...path, String(i)]);
      if (res.ok) out.push(res.data);
      else issues.push(...res.issues);
    }
    return issues.length ? { ok: false, issues } : { ok: true, data: out };
  }
}

type ShapeOutput<S extends Record<string, Validator<unknown>>> = {
  [K in keyof S]: InferSchema<S[K]>;
};

export class ObjectValidator<S extends Record<string, Validator<unknown>>> extends BaseValidator<ShapeOutput<S>> {
  readonly kind = "object";
  private strictMode = false;

  constructor(private readonly shape: S) {
    super();
  }

  strict(): ObjectValidator<S> {
    const next = new ObjectValidator(this.shape);
    next.strictMode = true;
    return next;
  }

  _parse(input: unknown, path: string[]): ParseResult<ShapeOutput<S>> {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return fail(path, "invalid_type", "Expected an object");
    }
    const record = input as Record<string, unknown>;
    const issues: ValidationIssue[] = [];
    const out: Record<string, unknown> = {};

    for (const [key, validator] of Object.entries(this.shape)) {
      const res = validator._parse(record[key], [...path, key]);
      if (res.ok) {
        if (res.data !== undefined) out[key] = res.data;
      } else {
        issues.push(...res.issues);
      }
    }

    if (this.strictMode) {
      const known = new Set(Object.keys(this.shape));
      for (const key of Object.keys(record)) {
        if (!known.has(key)) {
          issues.push({ path: [...path, key], code: "unrecognized_key", message: `Unexpected field "${key}"` });
        }
      }
    }

    return issues.length ? { ok: false, issues } : { ok: true, data: out as ShapeOutput<S> };
  }
}

class RecordValidator<V> extends BaseValidator<Record<string, V>> {
  readonly kind = "record";
  constructor(private readonly valueValidator: Validator<V>) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<Record<string, V>> {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return fail(path, "invalid_type", "Expected a plain key-value record");
    }
    const issues: ValidationIssue[] = [];
    const out: Record<string, V> = {};
    for (const [k, raw] of Object.entries(input)) {
      const res = this.valueValidator._parse(raw, [...path, k]);
      if (res.ok) out[k] = res.data;
      else issues.push(...res.issues);
    }
    return issues.length ? { ok: false, issues } : { ok: true, data: out };
  }
}

class UnionValidator<T extends Validator<unknown>[]> extends BaseValidator<InferSchema<T[number]>> {
  readonly kind = "union";
  constructor(private readonly options: T) {
    super();
  }
  _parse(input: unknown, path: string[]): ParseResult<InferSchema<T[number]>> {
    const collected: ValidationIssue[] = [];
    for (const option of this.options) {
      const res = option._parse(input, path);
      if (res.ok) return res as ParseResult<InferSchema<T[number]>>;
      collected.push(...res.issues);
    }
    return fail(path, "invalid_union", `Input did not match any union variant (${collected[0]?.message ?? "invalid"})`);
  }
}

class UnknownValidator extends BaseValidator<unknown> {
  readonly kind = "unknown";
  _parse(input: unknown): ParseResult<unknown> {
    return { ok: true, data: input };
  }
}

export const v = {
  string: () => new StringValidator(),
  number: () => new NumberValidator(),
  boolean: () => new BooleanValidator(),
  literal: <T extends string | number | boolean>(value: T) => new LiteralValidator(value),
  enumOf: <const T extends readonly string[]>(values: T) => new EnumValidator<T[number]>(values),
  array: <T>(item: Validator<T>) => new ArrayValidator(item),
  object: <S extends Record<string, Validator<unknown>>>(shape: S) => new ObjectValidator(shape),
  record: <V>(value: Validator<V>) => new RecordValidator(value),
  union: <T extends Validator<unknown>[]>(...options: T) => new UnionValidator(options),
  unknown: () => new UnknownValidator(),
};
