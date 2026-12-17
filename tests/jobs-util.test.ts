import { describe, expect, it } from "vitest";
import { dedupeHash, htmlToText, matchesKeywords } from "@/lib/jobs/util";
import { profileCompletion } from "@/lib/profile-completion";

describe("job utilities", () => {
  it("treats the same role at the same company and city as a duplicate", () => {
    expect(dedupeHash("Acme Inc.", "Senior QA Engineer", "Bangalore, India")).toBe(dedupeHash("ACME INC", "QA Engineer", "Bangalore"));
    expect(dedupeHash("Acme", "QA Engineer", "Pune")).not.toBe(dedupeHash("Acme", "QA Engineer", "Bangalore"));
  });

  it("turns Greenhouse's escaped HTML into text", () => {
    expect(htmlToText("&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;ul&gt;&lt;li&gt;C#&lt;/li&gt;&lt;/ul&gt;")).toBe("Hello & welcome\n• C#");
  });

  it("matches keywords by word", () => {
    expect(matchesKeywords("Software Development Engineer in Test", ["SDET", "Test Engineer"])).toBe(true);
    expect(matchesKeywords("Sales Manager", ["QA Engineer"])).toBe(false);
  });

  it("computes profile completion", () => {
    const empty = profileCompletion({ user: {}, profile: null, preference: null, hasConfirmedResume: false });
    expect(empty.percent).toBe(0);
    expect(empty.missing).toContain("Upload and confirm a resume");
  });
});
