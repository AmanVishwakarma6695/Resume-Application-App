import { z } from "zod";
import type { JobConnector } from "../types";
import { fetchJson, isRemoteText } from "../util";
import { env } from "@/env";

const resp = z.object({
  results: z.array(
    z.object({
      id: z.union([z.string(), z.number()]),
      title: z.string(),
      description: z.string().nullish(),
      redirect_url: z.string(),
      created: z.string().nullish(),
      salary_min: z.number().nullish(),
      salary_max: z.number().nullish(),
      company: z.object({ display_name: z.string().nullish() }).nullish(),
      location: z.object({ display_name: z.string().nullish() }).nullish(),
    }),
  ),
});

/** Adzuna search API (free key). Discovery only. */
export const adzuna: JobConnector = {
  type: "ADZUNA",
  configHelp: 'Needs ADZUNA_APP_ID and ADZUNA_APP_KEY env vars. Optional JSON: {"country":"in"}',
  validateConfig: () => (env().ADZUNA_APP_ID && env().ADZUNA_APP_KEY ? null : "Set ADZUNA_APP_ID and ADZUNA_APP_KEY first."),
  async search(portal, q) {
    const e = env();
    if (!e.ADZUNA_APP_ID || !e.ADZUNA_APP_KEY) return [];
    const country = typeof portal.config.country === "string" ? portal.config.country : e.ADZUNA_COUNTRY;
    const where = q.locations.find((l) => l.toLowerCase() !== "remote");
    const out = new Map<string, Awaited<ReturnType<JobConnector["search"]>>[number]>();
    for (const what of (q.keywords.length ? q.keywords : [""]).slice(0, 3)) {
      const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/1`);
      url.searchParams.set("app_id", e.ADZUNA_APP_ID);
      url.searchParams.set("app_key", e.ADZUNA_APP_KEY);
      url.searchParams.set("results_per_page", String(Math.min(q.limit, 50)));
      if (what) url.searchParams.set("what", what);
      if (where) url.searchParams.set("where", where);
      const data = resp.parse(await fetchJson(url.toString()));
      for (const r of data.results) {
        const location = r.location?.display_name ?? null;
        out.set(String(r.id), {
          externalId: String(r.id),
          title: r.title.replace(/<[^>]+>/g, ""),
          company: r.company?.display_name ?? "Unknown company",
          location,
          remote: isRemoteText(`${location} ${r.title}`),
          salaryMin: r.salary_min ? Math.round(r.salary_min) : null,
          salaryMax: r.salary_max ? Math.round(r.salary_max) : null,
          salaryCurrency: null,
          description: (r.description ?? "").replace(/<[^>]+>/g, ""),
          applyUrl: r.redirect_url,
          postedAt: r.created ? new Date(r.created) : null,
        });
      }
    }
    return [...out.values()].slice(0, q.limit);
  },
};
