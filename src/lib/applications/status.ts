import type { ApplicationStatus } from "@/db/schema";

/** Allowed status changes. Anything not listed is rejected, so data can't drift into impossible states. */
export const TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  DISCOVERED: ["MATCHED", "WITHDRAWN"],
  MATCHED: ["AWAITING_APPROVAL", "WITHDRAWN"],
  AWAITING_APPROVAL: ["IN_PROGRESS", "WITHDRAWN"],
  IN_PROGRESS: ["SUBMITTED", "FAILED", "ACTION_REQUIRED", "WITHDRAWN"],
  ACTION_REQUIRED: ["IN_PROGRESS", "SUBMITTED", "FAILED", "WITHDRAWN"],
  FAILED: ["IN_PROGRESS", "WITHDRAWN"],
  SUBMITTED: ["UNDER_REVIEW", "INTERVIEW", "REJECTED", "WITHDRAWN"],
  UNDER_REVIEW: ["INTERVIEW", "REJECTED", "WITHDRAWN"],
  INTERVIEW: ["REJECTED", "WITHDRAWN"],
  REJECTED: [],
  WITHDRAWN: [],
};

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Statuses a user may set by hand after an application is submitted. */
export const USER_SETTABLE: ApplicationStatus[] = ["UNDER_REVIEW", "INTERVIEW", "REJECTED", "WITHDRAWN"];

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  DISCOVERED: "Discovered",
  MATCHED: "Matched",
  AWAITING_APPROVAL: "Awaiting approval",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
  FAILED: "Failed",
  ACTION_REQUIRED: "Action required",
  UNDER_REVIEW: "Under review",
  INTERVIEW: "Interview",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const STATUS_TONE: Record<ApplicationStatus, "neutral" | "info" | "good" | "warn" | "bad"> = {
  DISCOVERED: "neutral",
  MATCHED: "info",
  AWAITING_APPROVAL: "info",
  IN_PROGRESS: "info",
  SUBMITTED: "good",
  FAILED: "bad",
  ACTION_REQUIRED: "warn",
  UNDER_REVIEW: "info",
  INTERVIEW: "good",
  REJECTED: "neutral",
  WITHDRAWN: "neutral",
};

/** Counted as "successfully submitted" in dashboards: only states that required proof to reach. */
export const SUBMITTED_STATES: ApplicationStatus[] = ["SUBMITTED", "UNDER_REVIEW", "INTERVIEW", "REJECTED"];
