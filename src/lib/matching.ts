/**
 * Fast, deterministic pre-filter that runs before any AI call.
 * It removes obviously unsuitable jobs and ranks the rest so only the most
 * promising N are sent to Claude for scoring (keeps cost and latency low).
 */
export type PrefilterJob = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  remote: boolean;
  description: string;
  salaryMax: number | null;
};

export type PrefilterProfile = {
  titles: string[];
  suggestedRoles: string[];
  skills: string[];
  locations: string[];
  workModes: string[]; // REMOTE | HYBRID | ONSITE
  minSalary: number | null;
  excludedCompanies: string[];
};

const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((t) => t.length > 1),
  );

export function titleSimilarity(a: string, b: string): number {
  const A = tokens(a);
  const B = tokens(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.min(A.size, B.size);
}

export function locationOk(job: Pick<PrefilterJob, "location" | "remote">, p: Pick<PrefilterProfile, "locations" | "workModes">): boolean {
  const wantsRemote = p.workModes.includes("REMOTE");
  const wantsOnsite = p.workModes.length === 0 || p.workModes.some((m) => m !== "REMOTE");
  if (job.remote && (wantsRemote || p.workModes.length === 0)) return true;
  if (!wantsOnsite) return job.remote;
  if (p.locations.length === 0 || !job.location) return true;
  const loc = job.location.toLowerCase();
  return p.locations.some((l) => {
    const want = l.toLowerCase().trim();
    return want === "remote" ? job.remote : loc.includes(want);
  });
}

export function prefilterScore(job: PrefilterJob, p: PrefilterProfile): number {
  const targets = [...p.titles, ...p.suggestedRoles];
  const titleScore = targets.length ? Math.max(...targets.map((t) => titleSimilarity(t, job.title))) : 0.5;
  const text = `${job.title} ${job.description}`.toLowerCase();
  const skillHits = p.skills.filter((s) => s.length > 1 && text.includes(s.toLowerCase())).length;
  const skillScore = p.skills.length ? Math.min(1, skillHits / Math.min(8, p.skills.length)) : 0.5;
  return Math.round((titleScore * 0.6 + skillScore * 0.4) * 100);
}

export function prefilter<T extends PrefilterJob>(jobs: T[], p: PrefilterProfile, limit: number): T[] {
  const excluded = new Set(p.excludedCompanies.map((c) => c.toLowerCase()));
  return jobs
    .filter((j) => !excluded.has(j.company.toLowerCase()))
    .filter((j) => locationOk(j, p))
    .filter((j) => !(p.minSalary && j.salaryMax && j.salaryMax < p.minSalary))
    .map((j) => ({ j, s: prefilterScore(j, p) }))
    .filter((x) => x.s >= 25)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.j);
}
