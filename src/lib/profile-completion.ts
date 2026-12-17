type Input = {
  user: { name?: string | null; phone?: string | null; location?: string | null; emailVerified?: boolean };
  profile: {
    totalExperienceYears?: number | null;
    currentTitle?: string | null;
    expectedSalary?: number | null;
    noticePeriodDays?: number | null;
    employmentTypes?: string[] | null;
    linkedinUrl?: string | null;
  } | null;
  preference: { titles?: string[]; locations?: string[]; workModes?: string[] } | null;
  hasConfirmedResume: boolean;
};

/** Weighted checklist. Weights sum to 100; the missing items are shown to the user as next steps. */
export function profileCompletion(i: Input): { percent: number; missing: string[] } {
  const items: [string, number, boolean][] = [
    ["Verify your email", 10, Boolean(i.user.emailVerified)],
    ["Add your mobile number", 5, Boolean(i.user.phone)],
    ["Add your current city", 5, Boolean(i.user.location)],
    ["Upload and confirm a resume", 25, i.hasConfirmedResume],
    ["Add your total experience", 10, i.profile?.totalExperienceYears != null],
    ["Add your current job title", 10, Boolean(i.profile?.currentTitle)],
    ["Add expected salary", 5, i.profile?.expectedSalary != null],
    ["Add notice period", 5, i.profile?.noticePeriodDays != null],
    ["Choose employment types", 5, Boolean(i.profile?.employmentTypes?.length)],
    ["Add preferred job titles", 10, Boolean(i.preference?.titles?.length)],
    ["Add preferred locations or remote", 10, Boolean(i.preference?.locations?.length || i.preference?.workModes?.includes("REMOTE"))],
  ];
  const percent = items.reduce((sum, [, w, done]) => sum + (done ? w : 0), 0);
  return { percent, missing: items.filter(([, , done]) => !done).map(([label]) => label) };
}
