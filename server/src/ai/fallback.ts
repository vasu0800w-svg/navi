import type { ActionKind, Misconception, Outcome } from "@companion/contracts";

export const FALLBACK_LABEL = "Rule-based fallback — the tutor model is unavailable.";

const HINTS: Record<1 | 2, string> = {
  1: "Keep an inclusive low and high. The middle index is the floor of (low + high) / 2. Compare the target with the value there, then discard the half that cannot contain it.",
  2: "Stay inside the half you kept. Recompute the middle from those bounds, and move only the bound the comparison rules out.",
};

export function fallbackCoach(action: ActionKind, hintLevel: 1 | 2 | null): {
  message: string;
  hint: { level: 1 | 2; text: string } | null;
  clarification: string | null;
} {
  if (action === "hint" && hintLevel) {
    return {
      message: HINTS[hintLevel],
      hint: { level: hintLevel, text: HINTS[hintLevel] },
      clarification: null,
    };
  }
  if (action === "clarify") {
    const clarification =
      "The index alone does not show the search. What low and high did you start from, and for each inspection what mid, value, and bound change did you get?";
    return { message: clarification, hint: null, clarification };
  }
  if (action === "redirect") {
    return {
      message:
        "This run only covers binary search for 31 in the array shown. Use the next turn to give your low, high, and the mids you inspect.",
      hint: null,
      clarification: null,
    };
  }
  if (action === "reveal") {
    return {
      message: "The worked solution is now on the array. Replay each bound change before you try another target.",
      hint: null,
      clarification: null,
    };
  }
  return {
    message: "Your trace includes the starting bounds, the three inspections, and the final index.",
    hint: null,
    clarification: null,
  };
}

export function fallbackRecommendation(outcome: Outcome, misconception: Misconception): string {
  if (outcome === "demonstrated_understanding") {
    return "On a new sorted array, write each bound change before you name the index.";
  }
  if (outcome === "developing") {
    return "Repeat this search from memory and justify every bound change without a hint.";
  }
  if (misconception === "off_topic" || misconception === "injection") {
    return "Restart on this array and write the first mid, its value, and which half you discard.";
  }
  return "Replay these three inspections on paper, then predict the next mid before you look.";
}

export function oneSentence(text: string): string {
  const line = text
    .split(/\n+/)
    .map((part) => part.replace(/^[-*\d.)\s]+/, "").trim())
    .find(Boolean);
  if (!line) return "";
  const sentence = line.split(/(?<=[.!?])\s+/)[0] ?? line;
  return sentence.slice(0, 280).trim();
}
