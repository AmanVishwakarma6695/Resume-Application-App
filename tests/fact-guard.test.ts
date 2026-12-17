import { describe, expect, it } from "vitest";
import { factGuard } from "@/lib/ai/fact-guard";
import type { ParsedResume, Tailored } from "@/lib/ai/schemas";

const resume: ParsedResume = {
  fullName: "A",
  email: "",
  phone: "",
  location: "",
  summary: "",
  totalExperienceYears: 3,
  skills: ["C#", "Selenium", "API Testing", "NUnit", "Azure"],
  experience: [{ company: "Acme", title: "QA Engineer", startDate: "2021", endDate: "Present", highlights: ["Built suite"] }],
  education: [],
  certifications: [],
  suggestedRoles: [],
  links: [],
};

const out = (patch: Partial<Tailored>): Tailored => ({
  summary: "",
  skills: [],
  experience: [],
  coverLetter: "",
  screeningAnswers: [],
  ...patch,
});

describe("factGuard", () => {
  it("drops skills that are not in the resume", () => {
    const { cleaned, warnings } = factGuard(resume, out({ skills: ["selenium", "Kubernetes", "C#"] }));
    expect(cleaned.skills).toEqual(["Selenium", "C#"]);
    expect(warnings.join()).toContain("Kubernetes");
  });

  it("drops invented employers and restores original titles and dates", () => {
    const { cleaned } = factGuard(
      resume,
      out({
        experience: [
          { company: "acme", title: "Senior SDET", startDate: "2019", endDate: "Present", highlights: ["x"] },
          { company: "Google", title: "SDET", startDate: "2018", endDate: "2019", highlights: [] },
        ],
      }),
    );
    expect(cleaned.experience).toHaveLength(1);
    expect(cleaned.experience[0]).toMatchObject({ company: "Acme", title: "QA Engineer", startDate: "2021" });
  });
});
