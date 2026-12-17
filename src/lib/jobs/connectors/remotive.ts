import { z } from "zod";
import type { JobConnector } from "../types";
import { fetchJson, htmlToText } from "../util";

const resp = z.object({
  jobs: z.array(
    z.object({
      id: z.union([z.number(), z.string()]),
      url: z.string(),
      title: z.string(),
      company_name: z.string(),
      candidate_required_location: z.string().nullish(),
      description: z.string().nullish(),
      publication_date: z.string().nullish(),
    }),
  ),
});

/** Remotive public API (remote jobs). Discovery only; users apply on the employer's page. */
export const remotive: JobConnector = {
  type: "REMOTIVE",
  configHelp: 'Optional category filter. JSON: {} or {"category":"qa"}',
  validateConfig: () => null,
  async search(portal, q) {
    const category = typeof portal.config.category === "string" ? portal.config.category : undefined;
    const terms = q.keywords.length ? q.keywords.slice(0, 3) : [""];
    const seen = new Map<string, Awaited<ReturnType<JobConnector["search"]>>[number]>();
    for (const term of terms) {
      const url = new URL("https://remotive.com/api/remote-jobs");
      if (term) url.searchParams.set("search", term);
      if (category) url.searchParams.set("category", category);
      url.searchParams.set("limit", String(Math.min(q.limit, 50)));
      const data = resp.parse(await fetchJson(url.toString()));
      for (const j of data.jobs) {
        seen.set(String(j.id), {
          externalId: String(j.id),
          title: j.title,
          company: j.company_name,
          location: j.candidate_required_location ?? "Remote",
          remote: true,
          salaryMin: null,
          salaryMax: null,
          salaryCurrency: null,
          description: htmlToText(j.description ?? ""),
          applyUrl: j.url,
          postedAt: j.publication_date ? new Date(j.publication_date) : null,
        });
      }
    }
    return [...seen.values()].slice(0, q.limit);
  },
};
