import { TurnRequestSchema } from "@companion/contracts";
import type { Request } from "express";
import { randomBytes } from "node:crypto";
import type { Marks } from "../assess/claims.js";
import type { TurnInput } from "../session/service.js";

function integerInRange(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 8 ? value : null;
}

function marksFrom(value: unknown): Marks | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const marks = {
    low: integerInRange(record.low),
    high: integerInRange(record.high),
    mid: integerInRange(record.mid),
  };
  return marks.low === null && marks.high === null && marks.mid === null ? null : marks;
}

function cleanMessage(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, 1000);
}

function cleanKey(value: string): string {
  return value.replace(/[^\w.:-]/g, "").slice(0, 80);
}

export function readTurn(req: Request): TurnInput | null {
  const parsed = TurnRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) return null;
  const body = parsed.data;
  const header = cleanKey(req.get("Idempotency-Key") ?? "");
  const fromBody = body.idempotencyKey ? cleanKey(body.idempotencyKey) : "";
  return {
    message: cleanMessage(body.message ?? ""),
    proposedIndex: body.proposedIndex ?? null,
    marks: marksFrom(body.marks),
    idempotencyKey: header || fromBody || randomBytes(16).toString("hex"),
  };
}
