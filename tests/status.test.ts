import { describe, expect, it } from "vitest";
import { canTransition, TRANSITIONS } from "@/lib/applications/status";

describe("application status machine", () => {
  it("cannot reach Submitted without being in progress or waiting on the user", () => {
    const into = Object.entries(TRANSITIONS)
      .filter(([, to]) => to.includes("SUBMITTED"))
      .map(([from]) => from)
      .sort();
    expect(into).toEqual(["ACTION_REQUIRED", "IN_PROGRESS"]);
  });

  it("treats rejected and withdrawn as final", () => {
    expect(TRANSITIONS.REJECTED).toHaveLength(0);
    expect(TRANSITIONS.WITHDRAWN).toHaveLength(0);
    expect(canTransition("MATCHED", "SUBMITTED")).toBe(false);
  });
});
