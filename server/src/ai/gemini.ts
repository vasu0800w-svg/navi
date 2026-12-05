import { RecommendationSchema, TutorProposalSchema, type TutorProposal } from "@companion/contracts";
import { coachPrompt, recommendationPrompt } from "./prompt.js";
import type { CoachInput, RecommendInput, TutorModel } from "./types.js";

const PAID_ONLY = [/^gemini-4-neon/i, /^gemini-4-carbon/i, /^gemini-4-argon/i];

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

function parseModelJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(trimmed);
}

export function createGeminiModel(env: { apiKey: string | undefined; model: string }): TutorModel | null {
  if (!env.apiKey) return null;
  if (PAID_ONLY.some((pattern) => pattern.test(env.model))) {
    console.warn(`Refusing paid-only model id ${env.model}. Tutoring will use the labelled fallback.`);
    return null;
  }
  return new GeminiTutor(env.apiKey, env.model);
}

class GeminiTutor implements TutorModel {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async coach(input: CoachInput): Promise<TutorProposal> {
    const prompt = coachPrompt(input);
    const raw = await this.generate(prompt.system, prompt.user);
    return TutorProposalSchema.parse(parseModelJson(raw));
  }

  async recommend(input: RecommendInput): Promise<{ recommendation: string }> {
    const prompt = recommendationPrompt(input);
    const raw = await this.generate(prompt.system, prompt.user);
    return RecommendationSchema.parse(parseModelJson(raw));
  }

  private async generate(system: string, user: string): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 600,
              candidateCount: 1,
              responseMimeType: "application/json",
            },
          }),
        },
      );
      if (!response.ok) {
        throw new GeminiError(`Gemini request failed with ${response.status}`, response.status);
      }
      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
      if (!text.trim()) throw new GeminiError("Gemini returned an empty response", response.status);
      if (text.length > 12_000) throw new GeminiError("Gemini response was too large", response.status);
      return text;
    } catch (error) {
      if (error instanceof GeminiError) throw error;
      if (error instanceof Error && error.name === "AbortError") {
        throw new GeminiError("Gemini request timed out", null);
      }
      throw new GeminiError(error instanceof Error ? error.message : "Gemini request failed", null);
    } finally {
      clearTimeout(timer);
    }
  }
}
