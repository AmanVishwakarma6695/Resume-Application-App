import { z } from "zod";
import type { JobConnector } from "../types";
import { fetchJson, matchesKeywords } from "../util";

const cfg = z.object({ board: z.string().regex(/^[a-z0-9_.-]+$/i), companyName: z.string().optional() });
const resp = z.object({
  jobs: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      location: z.string().nullish(),
      isRemote: z.boolean().nullish(),
      isListed: z.boolean().nullish(),
      descriptionPlain: z.string().nullish(),
      jobUrl: z.string(),
      applyUrl: z.string().nullish(),
      publishedAt: z.string().nullish(),
    }),
  ),
});

/** Public Ashby Job Posting API — no key needed to read jobs. */
export const ashby: JobConnector = {
  type: "ASHBY",
  configHelp: 'Board name from jobs.ashbyhq.com/<board>. JSON: {"board":"ramp","companyName":"Ramp"}',
  validateConfig: (c) => (cfg.safeParse(c).success ? null : "board is required."),
  async search(portal, q) {
    const c = cfg.parse(portal.config);
    const data = resp.parse(await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${c.board}`));
    return data.jobs
      .filter((j) => j.isListed !== false && matchesKeywords(j.title, q.keywords))
      .slice(0, q.limit)
      .map((j) => ({
        externalId: j.id,
        title: j.title,
        company: c.companyName ?? portal.name,
        location: j.location ?? null,
        remote: Boolean(j.isRemote),
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: null,
        description: j.descriptionPlain ?? "",
        applyUrl: j.applyUrl ?? j.jobUrl,
        postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
      }));
  },
};
