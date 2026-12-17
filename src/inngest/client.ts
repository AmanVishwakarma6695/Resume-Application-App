import { Inngest } from "inngest";

/**
 * Event names used across the app. Keeping them in one place avoids typos
 * between the code that sends an event and the function that handles it.
 */
export const EVENTS = {
  resumeUploaded: "resume/uploaded",
  batchCreated: "batch/created",
  batchApproved: "batch/approved",
  batchStopped: "batch/stopped",
  applicationRun: "application/run",
} as const;

export const inngest = new Inngest({ id: "job-assistant" });
