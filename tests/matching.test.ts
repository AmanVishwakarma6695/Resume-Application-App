import { describe, expect, it } from "vitest";
import { locationOk, prefilter, titleSimilarity } from "@/lib/matching";

const base = { salaryMax: null, description: "" };
const profile = {
  titles: ["QA Automation Engineer"],
  suggestedRoles: ["SDET"],
  skills: ["Selenium", "C#", "API Testing"],
  locations: ["Bangalore", "Ahmedabad"],
  workModes: ["ONSITE", "REMOTE"],
  minSalary: null,
  excludedCompanies: ["Spam Co"],
};

describe("matching prefilter", () => {
  it("scores similar titles higher", () => {
    expect(titleSimilarity("QA Automation Engineer", "Senior QA Automation Engineer")).toBeGreaterThan(0.9);
    expect(titleSimilarity("QA Automation Engineer", "Backend Developer")).toBe(0);
  });

  it("respects location and remote preferences", () => {
    expect(locationOk({ location: "Bangalore, India", remote: false }, profile)).toBe(true);
    expect(locationOk({ location: "Berlin", remote: false }, profile)).toBe(false);
    expect(locationOk({ location: "Berlin", remote: true }, profile)).toBe(true);
    expect(locationOk({ location: "Berlin", remote: false }, { locations: [], workModes: ["REMOTE"] })).toBe(false);
  });

  it("keeps relevant jobs, drops irrelevant and excluded ones", () => {
    const jobs = [
      { id: "1", title: "QA Automation Engineer", company: "A", location: "Bangalore", remote: false, ...base, description: "Selenium C#" },
      { id: "2", title: "Backend Developer", company: "B", location: "Bangalore", remote: false, ...base, description: "Node.js" },
      { id: "3", title: "SDET", company: "Spam Co", location: "Bangalore", remote: false, ...base },
      { id: "4", title: "SDET", company: "C", location: "Paris", remote: false, ...base },
    ];
    expect(prefilter(jobs, profile, 10).map((j) => j.id)).toEqual(["1"]);
  });
});
