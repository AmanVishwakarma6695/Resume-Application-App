import "server-only";
import { z } from "zod";
import { db } from "@/db";
import { systemSetting } from "@/db/schema";
import { env } from "@/env";

export const settingsSchema = z.object({
  matchThreshold: z.number().int().min(0).max(100),
  maxApplicationsPerBatch: z.number().int().min(1).max(50),
  dailyApplicationLimit: z.number().int().min(1).max(200),
  aiScoredJobsPerRun: z.number().int().min(5).max(200),
  companyCooldownDays: z.number().int().min(0).max(365),
  maxResumeSizeMb: z.number().min(1).max(10),
  aiModelPrimary: z.string().min(1),
  aiModelFast: z.string().min(1),
  emailNotifications: z.boolean(),
  automationEnabled: z.boolean(),
  signupsEnabled: z.boolean(),
});

export type Settings = z.infer<typeof settingsSchema>;

export function defaultSettings(): Settings {
  return {
    matchThreshold: 70,
    maxApplicationsPerBatch: 20,
    dailyApplicationLimit: 30,
    aiScoredJobsPerRun: 50,
    companyCooldownDays: 30,
    maxResumeSizeMb: 4,
    aiModelPrimary: env().AI_MODEL_PRIMARY,
    aiModelFast: env().AI_MODEL_FAST,
    emailNotifications: true,
    automationEnabled: true,
    signupsEnabled: true,
  };
}

/** All settings, with stored values layered over defaults. */
export async function getSettings(): Promise<Settings> {
  const rows = await db.select().from(systemSetting);
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const merged = { ...defaultSettings(), ...stored };
  const parsed = settingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : defaultSettings();
}

export async function updateSettings(patch: Partial<Settings>) {
  const valid = settingsSchema.partial().parse(patch);
  for (const [key, value] of Object.entries(valid)) {
    await db
      .insert(systemSetting)
      .values({ key, value })
      .onConflictDoUpdate({ target: systemSetting.key, set: { value } });
  }
}
