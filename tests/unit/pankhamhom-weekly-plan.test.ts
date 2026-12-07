import { describe, expect, it } from "vitest";
import { scopeDataset, type PkhAccount } from "../../lib/pankhamhom/access-policy";
import { parseFilters, type Dataset, type Fact } from "../../lib/pankhamhom/model";
import { currentPlanningWeek, simulateWeek, weeklyDemand } from "../../lib/pankhamhom/weekly-plan";

const week = [5, 6, 7, 8, 9, 10, 11];
const rows: Fact[] = week.map((quantity, index) => [
  `2025-08-${String(4 + index).padStart(2, "0")}`, "801", "SB1", quantity, null, null, 100, null, null,
]);
const data: Dataset = {
  source: "weekly-fixture.xlsx",
  sha256: "a".repeat(64),
  period: ["2025-08-04", "2025-08-11"],
  sheets: {}, sourceTotals: {}, duplicateKeys: {}, reasons: {}, wasteUnits: {},
  products: {
    SB1: { name: "Bread", category: "SB" },
    CK1: { name: "Cake", category: "CK" },
    SB2: { name: "Other branch", category: "SB" },
  },
  rows: [
    ...rows,
    ["2025-08-11", "801", "SB1", 9, null, null, null, null, null],
    ["2025-08-04", "801", "CK1", 0, null, null, null, null, null],
    ["2025-08-05", "801", "CK1", -1, null, null, null, null, null],
    ["2025-08-06", "801", "CK1", 1.5, null, null, null, null, null],
    ...rows.map((row): Fact => [row[0], "802", "SB2", 100, null, null, 900, null, null]),
  ],
};
const settings = { shelfLife: 2, schedule: "daily", bufferDays: 0.5 } as const;

describe("weekly demand profiles", () => {
  it("defaults to the next Monday using Bangkok time, including the current Monday", () => {
    expect(currentPlanningWeek(new Date("2026-12-06T17:00:00Z"))).toBe("2026-12-07");
    expect(currentPlanningWeek(new Date("2026-12-07T17:00:00Z"))).toBe("2026-12-14");
  });
  it("uses the matching weekday for the same branch and SKU and averages multiple observations", () => {
    const profile = weeklyDemand(data, parseFilters({ branch: "801", category: "SB" }, data));
    expect(profile?.items[0].days.map(day => day.quantity)).toEqual([7, 6, 7, 8, 9, 10, 11]);
    expect(profile?.items[0].days[0]?.observations).toBe(2);
    expect(profile?.items[0]).toMatchObject({ firstSaleDate: "2025-08-04", lastSaleDate: "2025-08-11" });
    const dateFiltered = weeklyDemand(data, parseFilters({ branch: "801", end: "2025-08-10" }, data));
    expect(dateFiltered?.items[0].days[0]?.quantity).toBe(5);
  });

  it("keeps explicit zero and withholds the plan for missing, negative, or fractional observations", () => {
    const profile = weeklyDemand(data, parseFilters({ branch: "801", category: "CK" }, data))!;
    expect(profile.items[0].days.map(day => day.quantity)).toEqual([0, null, null, null, null, null, null]);
    expect(simulateWeek(profile.items[0].days.map(day => day.quantity), settings)).toBeNull();
  });

  it("chooses the default within the authorized branch scope even when another branch has higher waste", () => {
    const account: PkhAccount = {
      id: "test", username: "test", name: "test", passwordHash: "unused", version: "test-version-0001",
      active: true, permissions: ["analytics.read"], datasetSha256: data.sha256, branches: ["801"],
    };
    const scoped = scopeDataset(data, account)!;
    expect(weeklyDemand(data, parseFilters({}, data))?.branch).toBe("802");
    const forged = weeklyDemand(scoped, parseFilters({ branch: "802" }, scoped));
    expect(forged).toMatchObject({ branch: "801", items: [{ id: "SB1" }] });
    expect(JSON.stringify(forged)).not.toContain("SB2");
  });
});

describe("weekly stock simulation", () => {
  const steady = Array<number>(7).fill(10);

  it("uses older lots first, avoids replenishing usable stock twice and carries Sunday inventory", () => {
    const result = simulateWeek(steady, settings)!;
    expect(result.planned.days.map(day => day.received)).toEqual([15, 10, 10, 10, 10, 10, 10]);
    expect(result.reference.totals).toMatchObject({ received: 105, sold: 70, expired: 20, short: 0, closing: 15 });
    expect(result.planned.totals).toEqual({ received: 75, sold: 70, expired: 0, short: 0, closing: 5 });
  });

  it("expires a lot after its final sellable day and reports stockouts on days outside its life", () => {
    const result = simulateWeek(steady, { shelfLife: 1, schedule: "three", bufferDays: 0.5 })!;
    expect(result.planned.days.map(day => day.expired)).toEqual([5, 0, 5, 0, 5, 0, 0]);
    expect(result.planned.days.map(day => day.short)).toEqual([0, 10, 0, 10, 0, 10, 10]);
    expect(result.planned.totals).toMatchObject({ received: 45, sold: 30, expired: 15, short: 40, closing: 0 });
  });

  it("balances inventory and demand for each comparison across all variable combinations", () => {
    for (const schedule of ["daily", "three", "two"] as const) {
      for (const shelfLife of [1, 2, 7]) {
        for (const bufferDays of [0, 0.5, 1]) {
          const { demand, reference, planned } = simulateWeek(week, { schedule, shelfLife, bufferDays })!;
          for (const { totals } of [reference, planned]) {
            expect(totals.received).toBe(totals.sold + totals.expired + totals.closing);
            expect(demand).toBe(totals.sold + totals.short);
          }
        }
      }
    }
  });

  it("rejects invalid horizons and assumptions instead of projecting them", () => {
    expect(simulateWeek([10, 5], settings)).toBeNull();
    expect(simulateWeek(steady, { ...settings, shelfLife: 8 })).toBeNull();
    expect(simulateWeek(steady, { ...settings, bufferDays: -1 })).toBeNull();
  });
});
