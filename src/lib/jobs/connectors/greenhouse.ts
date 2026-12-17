import { z } from "zod";
import type { JobConnector } from "../types";
import { fetchJson, htmlToText, isRemoteText, matchesKeywords } from "../util";

const cfg = z.object({ boardToken: z.string().regex(/^[a-z0-9_-]+$/i), companyName: z.string().optional() });
const resp = z.object({
  jobs: z.array(
    z.object({
      id: z.union([z.number(), z.string()]),
      title: z.string(),
      absolute_url: z.string(),
      updated_at: z.string().nullish(),
      location: z.object({ name: z.string().nullish() }).nullish(),
      content: z.string().nullish(),
      company_name: z.string().nullish(),
    }),
  ),
});

/** Public Greenhouse Job Board API — no key needed to read jobs. */
export const greenhouse: JobConnector = {
  type: "GREENHOUSE",
  configHelp: 'Board token from the careers URL, e.g. boards.greenhouse.io/<token>. JSON: {"boardToken":"stripe","companyName":"Stripe"}',
  validateConfig: (c) => (cfg.safeParse(c).success ? null : "boardToken is required (letters, numbers, - or _)."),
  async search(portal, q) {
    const c = cfg.parse(portal.config);
    const data = resp.parse(await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${c.boardToken}/jobs?content=true`));
    return data.jobs
      .filter((j) => matchesKeywords(j.title, q.keywords))
      .slice(0, q.limit)
      .map((j) => {
        const location = j.location?.name ?? null;
        return {
          externalId: String(j.id),
          title: j.title,
          company: c.companyName ?? j.company_name ?? portal.name,
          location,
          remote: isRemoteText(location),
          salaryMin: null,
          salaryMax: null,
          salaryCurrency: null,
          description: htmlToText(j.content ?? ""),
          applyUrl: j.absolute_url,
          postedAt: j.updated_at ? new Date(j.updated_at) : null,
        };
      });
  },
  async isOpen(portal, externalId) {
    const c = cfg.parse(portal.config);
    const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${c.boardToken}/jobs/${externalId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  },
};
