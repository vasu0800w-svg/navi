import { z } from "zod";

export const MisconceptionSchema = z.enum([
  "off_by_one_bounds",
  "wrong_half",
  "wrong_mid_value",
  "confused_value_and_index",
  "one_based_index",
  "missing_trace",
  "linear_scan",
  "off_topic",
  "injection",
  "none",
]);

export const VerdictCategorySchema = z.enum([
  "complete",
  "partial",
  "incorrect",
  "empty",
  "off_topic",
  "injection",
  "solution_request",
]);

export const ActionKindSchema = z.enum([
  "summary",
  "hint",
  "clarify",
  "redirect",
  "reveal",
]);

export const OutcomeSchema = z.enum([
  "demonstrated_understanding",
  "developing",
  "getting_started",
]);

export const TutorProposalSchema = z
  .object({
    misconception: MisconceptionSchema.nullish(),
    message: z.string().min(1).max(1200),
    hint: z
      .object({
        level: z.union([z.literal(1), z.literal(2)]),
        text: z.string().min(1).max(600),
      })
      .nullish(),
    clarification: z.string().min(1).max(400).nullish(),
  })
  .strict();

export const RecommendationSchema = z
  .object({
    recommendation: z.string().min(1).max(280),
  })
  .strict();

export const SolutionStepSchema = z.object({
  iteration: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  low: z.number().int(),
  high: z.number().int(),
  mid: z.number().int(),
  value: z.number().int(),
  comparison: z.enum(["target_greater", "target_smaller", "equal"]),
  update: z.string(),
});

export const WorkedSolutionSchema = z.object({
  initial: z.object({
    low: z.literal(0),
    high: z.literal(8),
  }),
  steps: z.tuple([SolutionStepSchema, SolutionStepSchema, SolutionStepSchema]),
  finalIndex: z.literal(5),
  midsInspected: z.literal(3),
});

export const PublicProblemSchema = z.object({
  title: z.string(),
  prompt: z.string(),
  array: z.array(z.number().int()).length(9),
  target: z.literal(31),
  bounds: z.literal("inclusive"),
});

export const CoachTurnSchema = z.object({
  source: z.enum(["model", "fallback", "server"]),
  action: ActionKindSchema,
  message: z.string(),
  hint: z
    .object({
      level: z.union([z.literal(1), z.literal(2)]),
      text: z.string(),
    })
    .nullable(),
  clarification: z.string().nullable(),
  misconception: MisconceptionSchema.nullable(),
  verdict: VerdictCategorySchema,
});

export const TimelineEntrySchema = z.object({
  turn: z.number().int().min(1).max(3),
  verdict: VerdictCategorySchema,
  action: ActionKindSchema,
  excerpt: z.string(),
  learner: z.string(),
  tutorMessage: z.string(),
  source: z.enum(["model", "fallback", "server"]),
  hint: z
    .object({
      level: z.union([z.literal(1), z.literal(2)]),
      text: z.string(),
    })
    .nullable(),
  clarification: z.string().nullable(),
});

export const PublicSessionSchema = z.object({
  id: z.string().min(8),
  status: z.enum(["in_progress", "completed"]),
  outcome: OutcomeSchema.nullable(),
  terminalReason: z.enum(["solved", "exhausted", "revealed"]).nullable(),
  turnCount: z.number().int().min(0).max(3),
  turnsRemaining: z.number().int().min(0).max(3),
  hintsUsed: z.number().int().min(0).max(2),
  hintsRemaining: z.number().int().min(0).max(2),
  hintCap: z.union([z.literal(1), z.literal(2)]),
  clarificationUsed: z.boolean(),
  problem: PublicProblemSchema,
  solution: WorkedSolutionSchema.nullable(),
  recommendation: z.string().min(1).max(280).nullable(),
  recommendationSource: z.enum(["model", "fallback"]).nullable(),
  latest: CoachTurnSchema.nullable(),
  timeline: z.array(TimelineEntrySchema).max(3),
});

export const SessionEnvelopeSchema = z.object({
  session: PublicSessionSchema,
});

const BoundSchema = z.number().int().min(0).max(8);

export const TurnRequestSchema = z
  .object({
    message: z.string().max(4000).optional(),
    proposedIndex: BoundSchema.nullable().optional(),
    marks: z
      .object({
        low: BoundSchema.nullable().optional(),
        high: BoundSchema.nullable().optional(),
        mid: BoundSchema.nullable().optional(),
      })
      .strict()
      .nullable()
      .optional(),
    idempotencyKey: z.string().max(200).optional(),
  })
  .strict();

export type Misconception = z.infer<typeof MisconceptionSchema>;
export type VerdictCategory = z.infer<typeof VerdictCategorySchema>;
export type ActionKind = z.infer<typeof ActionKindSchema>;
export type Outcome = z.infer<typeof OutcomeSchema>;
export type TutorProposal = z.infer<typeof TutorProposalSchema>;
export type WorkedSolution = z.infer<typeof WorkedSolutionSchema>;
export type PublicSession = z.infer<typeof PublicSessionSchema>;
export type CoachTurn = z.infer<typeof CoachTurnSchema>;
