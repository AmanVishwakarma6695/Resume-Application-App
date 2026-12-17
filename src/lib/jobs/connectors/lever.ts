import { z } from "zod";
import type { JobConnector } from "../types";
import { fetchJson, isRemoteText, matchesKeywords } from "../util";

const cfg = z.object({ company: z.string().regex(/^[a-z0-9_-]+$/i), companyName: z.string().optional(), region: z.enum(["global", "eu"]).optional() });
const posting = z.object({
  id: z.string(),
  text: z.string(),
  hostedUrl: z.string(),
  applyUrl: z.string().nullish(),
  createdAt: z.number().nullish(),
  workplaceType: z.string().nullish(),
  descriptionPlain: z.string().nullish(),
  additionalPlain: z.string().nullish(),
  lists: z.array(z.object({ text: z.string(), content: z.string() })).nullish(),
  categories: z.object({ location: z.string().nullish(), commitment: z.string().nullish() }).nullish(),
  salaryRange: z.object({ min: z.number().nullish(), max: z.number().nullish(), currency: z.string().nullish() }).nullish(),
});

/** Public Lever Postings API — no key needed to read jobs. */
export const lever: JobConnector = {
  type: "LEVER",
  configHelp: 'Company slug from jobs.lever.co/<company>. JSON: {"company":"netflix","companyName":"Netflix"}',
  validateConfig: (c) => (cfg.safeParse(c).success ? null : "company slug is required."),
  async search(portal, q) {
    const c = cfg.parse(portal.config);
    const host = c.region === "eu" ? "api.eu.lever.co" : "api.lever.co";
    const data = z.array(posting).parse(await fetchJson(`https://${host}/v0/postings/${c.company}?mode=json`));
    return data
      .filter((p) => matchesKeywords(p.text, q.keywords))
      .slice(0, q.limit)
      .map((p) => {
        const location = p.categories?.location ?? null;
        const lists = (p.lists ?? []).map((l) => `${l.text}\n${l.content.replace(/<[^>]+>/g, "\n")}`).join("\n\n");
        return {
          externalId: p.id,
          title: p.text,
          company: c.companyName ?? portal.name,
          location,
          remote: p.workplaceType === "remote" || isRemoteText(location),
          salaryMin: p.salaryRange?.min ?? null,
          salaryMax: p.salaryRange?.max ?? null,
          salaryCurrency: p.salaryRange?.currency ?? null,
          description: [p.descriptionPlain, lists, p.additionalPlain].filter(Boolean).join("\n\n").trim(),
          applyUrl: p.applyUrl ?? `${p.hostedUrl}/apply`,
          postedAt: p.createdAt ? new Date(p.createdAt) : null,
        };
      });
  },
};
