import { describe, expect, it } from "vitest";
import { fitsIn, overallResult, runChecks, type CheckedItem } from "./checks";
import { DEFAULT_REQUIREMENTS, parseRequirements, type Requirements } from "./requirements";

const trunk = { lengthCm: 68, widthCm: 95, heightCm: 60 };
const req: Requirements = { ...DEFAULT_REQUIREMENTS, trunk };

function stroller(specs: CheckedItem["specs"], price: number | null = 800): CheckedItem {
  return { category: "stroller", price, currency: "EUR", specs };
}

describe("fitsIn", () => {
  it("accepts a box in any orientation", () => {
    expect(fitsIn({ lengthCm: 90, widthCm: 55, heightCm: 30 }, trunk)).toBe(true);
    expect(fitsIn({ lengthCm: 30, widthCm: 90, heightCm: 55 }, trunk)).toBe(true);
  });

  it("rejects a box with a side longer than the largest side of the space", () => {
    expect(fitsIn({ lengthCm: 100, widthCm: 40, heightCm: 30 }, trunk)).toBe(false);
  });

  it("applies the margin to every side", () => {
    const box = { lengthCm: 94, widthCm: 50, heightCm: 30 };
    expect(fitsIn(box, trunk, 0)).toBe(true);
    expect(fitsIn(box, trunk, 2)).toBe(false);
  });
});

describe("runChecks", () => {
  it("asks for the trunk size when it is incomplete", () => {
    const checks = runChecks(stroller({}), DEFAULT_REQUIREMENTS);
    expect(checks.find((c) => c.key === "trunkFit")?.result).toBe("setup");
  });

  it("reports unknown when the folded size is missing", () => {
    const checks = runChecks(stroller({}), req);
    expect(checks.find((c) => c.key === "trunkFit")?.result).toBe("unknown");
  });

  it("passes and fails the trunk fit from the folded size", () => {
    const small = runChecks(stroller({ foldedDimensions: { lengthCm: 60, widthCm: 50, heightCm: 30 } }), req);
    const large = runChecks(stroller({ foldedDimensions: { lengthCm: 105, widthCm: 60, heightCm: 45 } }), req);
    expect(small.find((c) => c.key === "trunkFit")?.result).toBe("pass");
    expect(large.find((c) => c.key === "trunkFit")?.result).toBe("fail");
  });

  it("warns about a two-piece fold and checks the included car seat", () => {
    const checks = runChecks(stroller({ onePieceFold: false, carSeatIncluded: true, carSeatStandard: "R44" }), req);
    expect(checks.find((c) => c.key === "onePieceFold")?.result).toBe("warn");
    expect(checks.find((c) => c.key === "iSize")?.result).toBe("fail");
  });

  it("checks the budget only when the currency matches", () => {
    const withBudget = { ...req, budgets: { stroller: 700 } };
    expect(runChecks(stroller({}, 650), withBudget).find((c) => c.key === "budget")?.result).toBe("pass");
    expect(runChecks(stroller({}, 800), withBudget).find((c) => c.key === "budget")?.result).toBe("fail");
    const otherCurrency = { ...stroller({}, 650), currency: "GBP" };
    expect(runChecks(otherCurrency, withBudget).find((c) => c.key === "budget")?.result).toBe("unknown");
  });

  it("checks car seats for i-Size and ISOFIX", () => {
    const seat: CheckedItem = { category: "car_seat", price: 200, currency: "EUR", specs: { carSeatStandard: "i-Size" } };
    const checks = runChecks(seat, { ...req, requireIsofix: true });
    expect(checks).toEqual([
      { key: "iSize", result: "pass" },
      { key: "isofix", result: "unknown" },
    ]);
  });

  it("does not check other categories without a budget", () => {
    expect(runChecks({ category: "bathing", price: 30, currency: "EUR", specs: {} }, req)).toEqual([]);
  });
});

describe("overallResult", () => {
  it("returns the worst result", () => {
    expect(overallResult([])).toBeNull();
    expect(
      overallResult([
        { key: "budget", result: "pass" },
        { key: "onePieceFold", result: "warn" },
        { key: "trunkFit", result: "unknown" },
      ]),
    ).toBe("warn");
  });
});

describe("parseRequirements", () => {
  it("falls back to defaults for invalid fields", () => {
    const parsed = parseRequirements({ trunk: { lengthCm: "x" }, requireISize: false, currency: "eur" });
    expect(parsed.trunk).toEqual({});
    expect(parsed.requireISize).toBe(false);
    expect(parsed.currency).toBe("EUR");
  });
});
