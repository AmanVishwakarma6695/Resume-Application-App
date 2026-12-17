import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ───────────────────────── Auth (Better Auth) ───────────────────────── */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  phone: text("phone"),
  location: text("location"),
  // admin plugin
  role: text("role").notNull().default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ───────────────────────── Enums ───────────────────────── */

export const workModeEnum = pgEnum("work_mode", ["REMOTE", "HYBRID", "ONSITE"]);
export const employmentTypeEnum = pgEnum("employment_type", ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP"]);
export const parseStatusEnum = pgEnum("parse_status", ["PENDING", "PROCESSING", "DONE", "FAILED"]);
export const portalTypeEnum = pgEnum("portal_type", ["GREENHOUSE", "LEVER", "ASHBY", "REMOTIVE", "ADZUNA"]);
export const integrationTierEnum = pgEnum("integration_tier", ["API", "BROWSER", "ASSISTED"]);
export const batchStatusEnum = pgEnum("batch_status", [
  "DISCOVERING",
  "AWAITING_APPROVAL",
  "RUNNING",
  "PAUSED",
  "STOPPED",
  "DONE",
  "FAILED",
]);
export const applicationStatusEnum = pgEnum("application_status", [
  "DISCOVERED",
  "MATCHED",
  "AWAITING_APPROVAL",
  "IN_PROGRESS",
  "SUBMITTED",
  "FAILED",
  "ACTION_REQUIRED",
  "UNDER_REVIEW",
  "INTERVIEW",
  "REJECTED",
  "WITHDRAWN",
]);
export const actorEnum = pgEnum("actor", ["SYSTEM", "USER", "ADMIN"]);

/* ───────────────────────── Profile ───────────────────────── */

export const profile = pgTable("profile", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  currentCity: text("current_city"),
  linkedinUrl: text("linkedin_url"),
  portfolioUrl: text("portfolio_url"),
  totalExperienceYears: real("total_experience_years"),
  currentTitle: text("current_title"),
  previousTitle: text("previous_title"),
  currentCompany: text("current_company"),
  currentSalary: integer("current_salary"),
  expectedSalary: integer("expected_salary"),
  salaryCurrency: text("salary_currency").notNull().default("INR"),
  noticePeriodDays: integer("notice_period_days"),
  employmentTypes: employmentTypeEnum("employment_types").array().notNull().default(sql`'{}'`),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const jobPreference = pgTable("job_preference", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  titles: text("titles").array().notNull().default(sql`'{}'`),
  industries: text("industries").array().notNull().default(sql`'{}'`),
  locations: text("locations").array().notNull().default(sql`'{}'`),
  workModes: workModeEnum("work_modes").array().notNull().default(sql`'{}'`),
  minSalary: integer("min_salary"),
  experienceLevel: text("experience_level"),
  companies: text("companies").array().notNull().default(sql`'{}'`),
  portalIds: text("portal_ids").array().notNull().default(sql`'{}'`),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ───────────────────────── Resumes ───────────────────────── */

export const resume = pgTable(
  "resume",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    parseStatus: parseStatusEnum("parse_status").notNull().default("PENDING"),
    parseError: text("parse_error"),
    /** AI extraction, edited and confirmed by the user. Shape: ParsedResume. */
    parsed: jsonb("parsed"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    score: integer("score"),
    scoreNotes: jsonb("score_notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("resume_user_idx").on(t.userId)],
);

/* ───────────────────────── Portals & jobs ───────────────────────── */

export const portal = pgTable("portal", {
  id: id(),
  name: text("name").notNull(),
  type: portalTypeEnum("type").notNull(),
  /** Connector config, e.g. { boardToken: "stripe" } or { company: "netflix" }. */
  config: jsonb("config").notNull().default({}),
  tier: integrationTierEnum("tier").notNull().default("ASSISTED"),
  enabled: boolean("enabled").notNull().default(true),
  rateLimitPerMin: integer("rate_limit_per_min").notNull().default(30),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  lastError: text("last_error"),
  errorCount: integer("error_count").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const job = pgTable(
  "job",
  {
    id: id(),
    portalId: text("portal_id")
      .notNull()
      .references(() => portal.id, { onDelete: "cascade" }),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    company: text("company").notNull(),
    location: text("location"),
    remote: boolean("remote").notNull().default(false),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    salaryCurrency: text("salary_currency"),
    description: text("description").notNull().default(""),
    applyUrl: text("apply_url").notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    dedupeHash: text("dedupe_hash").notNull(),
    open: boolean("open").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("job_portal_external_uq").on(t.portalId, t.externalId),
    index("job_dedupe_idx").on(t.dedupeHash),
  ],
);

export const jobMatch = pgTable(
  "job_match",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    jobId: text("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    /** { matchedSkills, missingSkills, experienceFit, locationFit } */
    breakdown: jsonb("breakdown"),
    reason: text("reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("job_match_user_job_uq").on(t.userId, t.jobId), index("job_match_user_idx").on(t.userId)],
);

/* ───────────────────────── Applications ───────────────────────── */

export const applicationBatch = pgTable(
  "application_batch",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    requestedCount: integer("requested_count").notNull(),
    resumeId: text("resume_id").references(() => resume.id, { onDelete: "set null" }),
    status: batchStatusEnum("status").notNull().default("DISCOVERING"),
    error: text("error"),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("batch_user_idx").on(t.userId)],
);

export const application = pgTable(
  "application",
  {
    id: id(),
    batchId: text("batch_id").references(() => applicationBatch.id, { onDelete: "set null" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    jobId: text("job_id")
      .notNull()
      .references(() => job.id, { onDelete: "cascade" }),
    resumeId: text("resume_id").references(() => resume.id, { onDelete: "set null" }),
    matchScore: integer("match_score"),
    status: applicationStatusEnum("status").notNull().default("MATCHED"),
    tier: integrationTierEnum("tier").notNull().default("ASSISTED"),
    selected: boolean("selected").notNull().default(true),
    tailoredResume: jsonb("tailored_resume"),
    coverLetter: text("cover_letter"),
    attempts: integer("attempts").notNull().default(0),
    /** Evidence that the application really reached the employer. */
    proof: jsonb("proof"),
    lastError: text("last_error"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("application_user_job_uq").on(t.userId, t.jobId),
    index("application_user_status_idx").on(t.userId, t.status),
    index("application_batch_idx").on(t.batchId),
  ],
);

export const applicationEvent = pgTable(
  "application_event",
  {
    id: id(),
    applicationId: text("application_id")
      .notNull()
      .references(() => application.id, { onDelete: "cascade" }),
    fromStatus: applicationStatusEnum("from_status"),
    toStatus: applicationStatusEnum("to_status").notNull(),
    actor: actorEnum("actor").notNull(),
    message: text("message"),
    meta: jsonb("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("application_event_app_idx").on(t.applicationId)],
);

/* ───────────────────────── Platform ───────────────────────── */

export const notification = pgTable(
  "notification",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.readAt)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    ip: text("ip"),
    meta: jsonb("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const systemSetting = pgTable("system_setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

/* ───────────────────────── Relations ───────────────────────── */

export const userRelations = relations(user, ({ one, many }) => ({
  profile: one(profile, { fields: [user.id], references: [profile.userId] }),
  preference: one(jobPreference, { fields: [user.id], references: [jobPreference.userId] }),
  resumes: many(resume),
  applications: many(application),
}));

export const resumeRelations = relations(resume, ({ one }) => ({
  user: one(user, { fields: [resume.userId], references: [user.id] }),
}));

export const jobRelations = relations(job, ({ one, many }) => ({
  portal: one(portal, { fields: [job.portalId], references: [portal.id] }),
  matches: many(jobMatch),
}));

export const jobMatchRelations = relations(jobMatch, ({ one }) => ({
  job: one(job, { fields: [jobMatch.jobId], references: [job.id] }),
  user: one(user, { fields: [jobMatch.userId], references: [user.id] }),
}));

export const applicationRelations = relations(application, ({ one, many }) => ({
  job: one(job, { fields: [application.jobId], references: [job.id] }),
  user: one(user, { fields: [application.userId], references: [user.id] }),
  batch: one(applicationBatch, { fields: [application.batchId], references: [applicationBatch.id] }),
  resume: one(resume, { fields: [application.resumeId], references: [resume.id] }),
  events: many(applicationEvent),
}));

export const applicationEventRelations = relations(applicationEvent, ({ one }) => ({
  application: one(application, { fields: [applicationEvent.applicationId], references: [application.id] }),
}));

export const batchRelations = relations(applicationBatch, ({ many }) => ({
  applications: many(application),
}));

export type ApplicationStatus = (typeof applicationStatusEnum.enumValues)[number];
export type IntegrationTier = (typeof integrationTierEnum.enumValues)[number];
export type PortalType = (typeof portalTypeEnum.enumValues)[number];
export type WorkMode = (typeof workModeEnum.enumValues)[number];

/** Better Auth stores rate-limit counters here when `rateLimit.storage = "database"`. */
export const rateLimitTable = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
