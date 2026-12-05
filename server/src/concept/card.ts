import type { WorkedSolution } from "@companion/contracts";

export const conceptCard = {
  title: "Binary search",
  prompt:
    "31 is in this sorted array. Find its zero-based index with binary search. Start from inclusive ends, inspect a middle index, compare, and discard the half that cannot hold the target. Submit the bounds, every inspection, and the final index.",
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56] as const,
  target: 31,
  initialLow: 0,
  initialHigh: 8,
  steps: [
    {
      iteration: 1 as const,
      low: 0,
      high: 8,
      mid: 4,
      value: 23,
      comparison: "target_greater" as const,
      update: "low = 5",
      updateBound: "low" as const,
      updateValue: 5,
    },
    {
      iteration: 2 as const,
      low: 5,
      high: 8,
      mid: 6,
      value: 38,
      comparison: "target_smaller" as const,
      update: "high = 5",
      updateBound: "high" as const,
      updateValue: 5,
    },
    {
      iteration: 3 as const,
      low: 5,
      high: 5,
      mid: 5,
      value: 31,
      comparison: "equal" as const,
      update: "found",
      updateBound: null,
      updateValue: null,
    },
  ],
  finalIndex: 5,
  midsInspected: 3,
};

export function publicProblem() {
  return {
    title: conceptCard.title,
    prompt: conceptCard.prompt,
    array: [...conceptCard.array],
    target: conceptCard.target as 31,
    bounds: "inclusive" as const,
  };
}

export function workedSolution(): WorkedSolution {
  return {
    initial: { low: 0, high: 8 },
    steps: [
      {
        iteration: 1,
        low: 0,
        high: 8,
        mid: 4,
        value: 23,
        comparison: "target_greater",
        update: "low = 5",
      },
      {
        iteration: 2,
        low: 5,
        high: 8,
        mid: 6,
        value: 38,
        comparison: "target_smaller",
        update: "high = 5",
      },
      {
        iteration: 3,
        low: 5,
        high: 5,
        mid: 5,
        value: 31,
        comparison: "equal",
        update: "found",
      },
    ],
    finalIndex: 5,
    midsInspected: 3,
  };
}
