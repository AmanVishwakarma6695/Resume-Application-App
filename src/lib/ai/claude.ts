import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/env";

let client: Anthropic | undefined;

export function claude(): Anthropic {
  if (!env().ANTHROPIC_API_KEY) throw new AIUnavailableError("ANTHROPIC_API_KEY is not configured.");
  client ??= new Anthropic({ apiKey: env().ANTHROPIC_API_KEY, maxRetries: 3, timeout: 120_000 });
  return client;
}

export class AIUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIUnavailableError";
  }
}

export class AIRefusalError extends Error {
  constructor(public category: string | null) {
    super(`The AI declined this request${category ? ` (${category})` : ""}.`);
    this.name = "AIRefusalError";
  }
}

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);

type DocumentBlock = Anthropic.Beta.BetaBase64PDFBlock;
type Content = string | Array<Anthropic.Beta.BetaTextBlockParam | DocumentBlock>;

export type StructuredRequest<S extends z.ZodType> = {
  model: string;
  schema: S;
  system: string;
  content: Content;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
  maxTokens?: number;
};

/**
 * One Claude call that returns JSON validated against a Zod schema.
 * Uses structured outputs, so the response always matches the schema or the
 * call fails loudly — callers never get half-parsed data.
 */
export async function structured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  const withFallback = FALLBACK_MODELS.has(req.model);
  const res = await claude().beta.messages.parse({
    model: req.model,
    max_tokens: req.maxTokens ?? 16_000,
    system: req.system,
    messages: [{ role: "user", content: req.content }],
    output_config: { effort: req.effort ?? "medium", format: betaZodOutputFormat(req.schema) },
    ...(withFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });

  if (res.stop_reason === "refusal") {
    throw new AIRefusalError(res.stop_details?.category ?? null);
  }
  if (res.stop_reason === "max_tokens") {
    throw new Error("AI response was cut off (max_tokens). Try a shorter input.");
  }
  if (res.parsed_output == null) {
    throw new Error("AI response did not match the expected format.");
  }
  return res.parsed_output as z.infer<S>;
}

export function pdfBlock(bytes: Uint8Array): DocumentBlock {
  return {
    type: "document",
    source: { type: "base64", media_type: "application/pdf", data: Buffer.from(bytes).toString("base64") },
  };
}
