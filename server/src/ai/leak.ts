import type { ActionKind } from "@companion/contracts";

const ANSWER_LEAK = [
  /\b(final\s+index|the\s+answer|the\s+index|found\s+at)\s*(is|=|:)?\s*5\b/i,
  /\bindex\s*(is|=|:)\s*5\b/i,
  /array\s*\[\s*5\s*\]/i,
];

export function hasMidSequence(text: string): boolean {
  const mids = [...text.matchAll(/\bmid\b\s*(?:=|is|:)\s*(\d+)/gi)].map((match) => match[1]);
  const first = mids.indexOf("4");
  if (first === -1) return false;
  const second = mids.indexOf("6", first + 1);
  if (second === -1) return false;
  return mids.indexOf("5", second + 1) !== -1;
}

export function leaks(text: string, action: ActionKind): boolean {
  if (hasMidSequence(text)) return true;
  if (action === "summary" || action === "reveal") return false;
  return ANSWER_LEAK.some((pattern) => pattern.test(text));
}
