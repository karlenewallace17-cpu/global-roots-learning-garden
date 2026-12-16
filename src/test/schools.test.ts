import { describe, expect, it } from "vitest";
import { licenceIsCurrent, makeInviteCode, normaliseCode, todayISO } from "@/lib/schools";

describe("school licences", () => {
  it("is current through its end date and not after", () => {
    expect(licenceIsCurrent(true, "2027-06-30", "2027-06-30")).toBe(true);
    expect(licenceIsCurrent(true, "2027-06-30", "2027-07-01")).toBe(false);
  });
  it("is not current when switched off", () => {
    expect(licenceIsCurrent(false, "2030-01-01", "2027-01-01")).toBe(false);
  });
  it("makes readable invite codes that pass the database check", () => {
    const code = makeInviteCode("St. Mary's Prep School, Mandeville", 42);
    expect(code).toBe("ST-MARY-0042");
    expect(code).toMatch(/^[A-Z0-9-]{4,40}$/);
    expect(makeInviteCode("!!!", 7)).toBe("SCHOOL-0007");
  });
  it("normalises typed codes", () => {
    expect(normaliseCode("  mandeville-prep-4821 ")).toBe("MANDEVILLE-PREP-4821");
  });
  it("formats today as YYYY-MM-DD", () => {
    expect(todayISO(new Date(2027, 0, 5))).toBe("2027-01-05");
  });
});
