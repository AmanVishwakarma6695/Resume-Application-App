import "server-only";
import { z } from "zod";
import { AuthError } from "@/lib/session";
import { RateLimitError } from "@/lib/ratelimit";
import { TransitionError } from "@/lib/applications/transition";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

/** Runs a server action body and converts known errors to messages the UI can show. Unknown errors are logged, not leaked. */
export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err) {
    if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Invalid input." };
    if (err instanceof UserError || err instanceof AuthError || err instanceof RateLimitError || err instanceof TransitionError) {
      return { ok: false, error: err.message };
    }
    console.error("[action] unexpected error", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
