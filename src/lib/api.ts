import { NextResponse } from "next/server";
import { ValidationError } from "./engine/validate";

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleError(err: unknown) {
  if (err instanceof ValidationError) return error(err.message, 400);
  if (err instanceof SyntaxError) return error("Request body is not valid JSON", 400);
  console.error("[flowforge] unhandled API error:", err);
  return error("Something went wrong on the server", 500);
}
