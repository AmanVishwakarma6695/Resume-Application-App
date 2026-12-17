"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { jobPreference, profile, user } from "@/db/schema";
import { assertUser } from "@/lib/session";
import { run } from "./action";

const list = z
  .string()
  .optional()
  .transform((s) =>
    (s ?? "")
      .split(/[,\n]/)
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 20),
  );
const optInt = z
  .string()
  .optional()
  .transform((s) => (s && s.trim() !== "" ? Number(s) : null))
  .pipe(z.number().int().min(0).max(1_000_000_000).nullable());
const optUrl = z
  .string()
  .optional()
  .transform((s) => (s && s.trim() ? s.trim() : null))
  .pipe(z.url("Enter a full URL starting with https://").nullable());

const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional(),
  location: z.string().trim().max(120).optional(),
  linkedinUrl: optUrl,
  portfolioUrl: optUrl,
  totalExperienceYears: z
    .string()
    .optional()
    .transform((s) => (s && s.trim() ? Number(s) : null))
    .pipe(z.number().min(0).max(60).nullable()),
  currentTitle: z.string().trim().max(120).optional(),
  previousTitle: z.string().trim().max(120).optional(),
  currentCompany: z.string().trim().max(120).optional(),
  currentSalary: optInt,
  expectedSalary: optInt,
  salaryCurrency: z.string().trim().length(3).default("INR"),
  noticePeriodDays: optInt,
  employmentTypes: z.array(z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"])).default([]),
});

export async function saveProfile(form: FormData) {
  return run(async () => {
    const u = await assertUser();
    const data = profileSchema.parse({ ...Object.fromEntries(form), employmentTypes: form.getAll("employmentTypes") });
    await db.update(user).set({ name: data.name, phone: data.phone || null, location: data.location || null }).where(eq(user.id, u.id));
    const values = {
      currentCity: data.location || null,
      linkedinUrl: data.linkedinUrl,
      portfolioUrl: data.portfolioUrl,
      totalExperienceYears: data.totalExperienceYears,
      currentTitle: data.currentTitle || null,
      previousTitle: data.previousTitle || null,
      currentCompany: data.currentCompany || null,
      currentSalary: data.currentSalary,
      expectedSalary: data.expectedSalary,
      salaryCurrency: data.salaryCurrency.toUpperCase(),
      noticePeriodDays: data.noticePeriodDays,
      employmentTypes: data.employmentTypes,
    };
    await db.insert(profile).values({ userId: u.id, ...values }).onConflictDoUpdate({ target: profile.userId, set: values });
    revalidatePath("/dashboard", "layout");
  });
}

const prefSchema = z.object({
  titles: list,
  industries: list,
  locations: list,
  companies: list,
  workModes: z.array(z.enum(["REMOTE", "HYBRID", "ONSITE"])).default([]),
  portalIds: z.array(z.string()).default([]),
  minSalary: optInt,
  experienceLevel: z.string().trim().max(40).optional(),
});

export async function savePreferences(form: FormData) {
  return run(async () => {
    const u = await assertUser();
    const data = prefSchema.parse({ ...Object.fromEntries(form), workModes: form.getAll("workModes"), portalIds: form.getAll("portalIds") });
    const values = { ...data, experienceLevel: data.experienceLevel || null };
    await db.insert(jobPreference).values({ userId: u.id, ...values }).onConflictDoUpdate({ target: jobPreference.userId, set: values });
    revalidatePath("/dashboard", "layout");
  });
}
