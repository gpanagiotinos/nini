import type { Category } from "./catalog";
import type { Requirements } from "./requirements";
import type { Dimensions, Specs } from "./specs";

/**
 * Compares an item with the requirements of its list. This is plain code and
 * not the AI, so a result is always the same for the same values and costs
 * nothing. The AI only fills in the specifications that the checks read.
 */

export type CheckKey = "budget" | "trunkFit" | "strollerWeight" | "onePieceFold" | "iSize" | "isofix";

/**
 * - pass and fail: the requirement is met or not.
 * - warn: a preference is not met.
 * - unknown: the item lacks the value, for example the folded size.
 * - setup: the requirement itself is incomplete, for example the trunk is not measured.
 */
export type CheckResult = "pass" | "fail" | "warn" | "unknown" | "setup";

export type Check = { key: CheckKey; result: CheckResult };

/** The item fields that the checks read. */
export type CheckedItem = {
  category: Category;
  price: number | null;
  currency: string | null;
  specs: Specs;
};

/** Space in centimetres left around a folded stroller, so it can be lifted in and out. */
export const TRUNK_MARGIN_CM = 2;

/**
 * Whether a box fits into a space in any orientation with its edges parallel
 * to the walls. Sorting both sides from long to short and comparing them pair
 * by pair decides this exactly.
 */
export function fitsIn(box: Dimensions, space: Dimensions, marginCm = 0): boolean {
  const sides = (d: Dimensions) => [d.lengthCm, d.widthCm, d.heightCm].sort((a, b) => b - a);
  const b = sides(box);
  const s = sides(space);
  return b.every((side, i) => side + marginCm <= s[i]);
}

function completeTrunk(trunk: Requirements["trunk"]): Dimensions | null {
  const { lengthCm, widthCm, heightCm } = trunk;
  return lengthCm && widthCm && heightCm ? { lengthCm, widthCm, heightCm } : null;
}

function yesNo(value: boolean | undefined, failResult: CheckResult): CheckResult {
  return value === undefined ? "unknown" : value ? "pass" : failResult;
}

function iSizeResult(specs: Specs): CheckResult {
  if (!specs.carSeatStandard) return "unknown";
  return specs.carSeatStandard === "i-Size" ? "pass" : "fail";
}

export function runChecks(item: CheckedItem, req: Requirements): Check[] {
  const checks: Check[] = [];
  const { specs } = item;

  const budget = req.budgets[item.category];
  if (budget !== undefined) {
    const comparable = item.price !== null && (item.currency === null || item.currency === req.currency);
    checks.push({ key: "budget", result: !comparable ? "unknown" : item.price! <= budget ? "pass" : "fail" });
  }

  if (item.category === "stroller") {
    const trunk = completeTrunk(req.trunk);
    checks.push({
      key: "trunkFit",
      result: !trunk
        ? "setup"
        : !specs.foldedDimensions
          ? "unknown"
          : fitsIn(specs.foldedDimensions, trunk, TRUNK_MARGIN_CM)
            ? "pass"
            : "fail",
    });
    if (req.strollerMaxWeightKg !== undefined) {
      checks.push({
        key: "strollerWeight",
        result: specs.weightKg === undefined ? "unknown" : specs.weightKg <= req.strollerMaxWeightKg ? "pass" : "fail",
      });
    }
    if (req.preferOnePieceFold) checks.push({ key: "onePieceFold", result: yesNo(specs.onePieceFold, "warn") });
    if (req.requireISize && specs.carSeatIncluded) checks.push({ key: "iSize", result: iSizeResult(specs) });
  }

  if (item.category === "car_seat") {
    if (req.requireISize) checks.push({ key: "iSize", result: iSizeResult(specs) });
    if (req.requireIsofix) checks.push({ key: "isofix", result: yesNo(specs.isofix, "fail") });
  }

  return checks;
}

const SEVERITY: Record<CheckResult, number> = { pass: 0, unknown: 1, setup: 1, warn: 2, fail: 3 };

/** The worst result of an item's checks, for the list view. Null when nothing was checked. */
export function overallResult(checks: Check[]): CheckResult | null {
  if (checks.length === 0) return null;
  return checks.reduce((worst, c) => (SEVERITY[c.result] > SEVERITY[worst] ? c.result : worst), "pass" as CheckResult);
}
