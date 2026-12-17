import { createHash } from "node:crypto";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+|#39);/gi, (m, e: string) => {
    if (ENTITIES[e]) return ENTITIES[e];
    if (e.startsWith("#x")) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith("#")) return String.fromCodePoint(parseInt(e.slice(1), 10));
    return m;
  });
}

/** HTML → readable plain text (job descriptions are stored and shown as text, never as HTML). */
export function htmlToText(html: string): string {
  return decodeEntities(
    decodeEntities(html)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/<\s*(br|\/p|\/div|\/li|\/h\d)\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

export function normalizeTitle(t: string): string {
  return t
    .toLowerCase()
    .replace(/\b(sr|senior|jr|junior|lead|principal|staff|ii|iii|iv|i)\b\.?/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();
}

/** Cross-portal duplicate key: same company + same normalized title + same city. */
export function dedupeHash(company: string, title: string, location: string | null): string {
  const city = (location ?? "").toLowerCase().split(/[,/|-]/)[0]?.trim() ?? "";
  return createHash("sha256")
    .update(`${company.toLowerCase().replace(/[^a-z0-9]/g, "")}|${normalizeTitle(title)}|${city}`)
    .digest("hex")
    .slice(0, 32);
}

export const isRemoteText = (s: string | null | undefined) => !!s && /\b(remote|anywhere|work from home|wfh)\b/i.test(s);

export async function fetchJson(url: string, init?: RequestInit, timeoutMs = 20_000): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: { Accept: "application/json", "User-Agent": "JobAssistantBot/1.0", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return res.json();
}

export function matchesKeywords(title: string, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  const t = title.toLowerCase();
  return keywords.some((k) =>
    k
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .some((w) => t.includes(w)),
  );
}
