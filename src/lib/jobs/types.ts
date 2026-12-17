import type { IntegrationTier, PortalType } from "@/db/schema";

export type NormalizedJob = {
  externalId: string;
  title: string;
  company: string;
  location: string | null;
  remote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  description: string;
  applyUrl: string;
  postedAt: Date | null;
};

export type SearchQuery = {
  keywords: string[]; // preferred titles / roles
  locations: string[];
  limit: number;
};

export type PortalRecord = {
  id: string;
  name: string;
  type: PortalType;
  config: Record<string, unknown>;
  tier: IntegrationTier;
};

export type ApplyPacket = {
  candidate: { name: string; email: string; phone: string | null; location: string | null; linkedinUrl: string | null };
  resumePdf: Uint8Array | null;
  coverLetter: string;
  answers: { question: string; answer: string }[];
};

export type ApplyResult =
  | { outcome: "SUBMITTED"; proof: Record<string, unknown> }
  | { outcome: "ACTION_REQUIRED"; reason: string }
  | { outcome: "FAILED"; reason: string; retryable: boolean };

/**
 * Every job source implements this. Adding a portal = one file + one entry
 * in the registry; no other part of the app changes.
 */
export interface JobConnector {
  type: PortalType;
  /** Human description of the config the admin must provide. */
  configHelp: string;
  validateConfig(config: Record<string, unknown>): string | null;
  search(portal: PortalRecord, q: SearchQuery): Promise<NormalizedJob[]>;
  /** Optional: true if the posting is still accepting applications. */
  isOpen?(portal: PortalRecord, externalId: string, applyUrl: string): Promise<boolean>;
  /** Only implemented for portals with an authorized submission API (Tier A). */
  apply?(portal: PortalRecord, job: NormalizedJob, packet: ApplyPacket): Promise<ApplyResult>;
}
