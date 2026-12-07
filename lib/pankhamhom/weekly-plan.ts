import type { Dataset, Filters } from "./model";

export const weekdays = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"] as const;
export const schedules = {
  daily: { label: "ทุกวัน", days: [0, 1, 2, 3, 4, 5, 6] },
  three: { label: "จันทร์ / พุธ / ศุกร์", days: [0, 2, 4] },
  two: { label: "จันทร์ / พฤหัสบดี", days: [0, 3] },
};
export type Schedule = keyof typeof schedules;

export function currentPlanningWeek(now = new Date()) {
  const bangkokDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const daysToMonday = (8 - bangkokDate.getUTCDay()) % 7;
  bangkokDate.setUTCDate(bangkokDate.getUTCDate() + daysToMonday);
  return bangkokDate.toISOString().slice(0, 10);
}

type DemandDay = { quantity: number | null; observations: number };
type DemandItem = { id: string; name: string; firstSaleDate: string; lastSaleDate: string; days: DemandDay[] };
export type WeeklyDemand = { branch: string; category: string; items: DemandItem[] };

/** Called on the server with the authenticated account's already-scoped dataset. */
export function weeklyDemand(data: Dataset, filters: Filters): WeeklyDemand | null {
  type Profile = {
    item: string; branch: string; category: string; waste: number;
    firstSaleDate: string; lastSaleDate: string;
    days: { total: number; observations: number }[];
  };
  const profiles = new Map<string, Profile>();
  for (const [date, branch, item, sale, , , waste] of data.rows) {
    const { category } = data.products[item];
    if (date < filters.start || date > filters.end || (filters.branch && branch !== filters.branch)
      || (filters.category && category !== filters.category)) continue;

    const key = JSON.stringify([branch, item]);
    let profile = profiles.get(key);
    if (!profile) {
      profile = {
        item, branch, category, waste: 0, firstSaleDate: "", lastSaleDate: "",
        days: weekdays.map(() => ({ total: 0, observations: 0 })),
      };
      profiles.set(key, profile);
    }
    profile.waste += waste ?? 0;
    // Preserve explicit zero, exclude missing quantities, adjustments and fractional sales units.
    if (sale === null || !Number.isSafeInteger(sale) || sale < 0) continue;
    if (!profile.firstSaleDate || date < profile.firstSaleDate) profile.firstSaleDate = date;
    if (date > profile.lastSaleDate) profile.lastSaleDate = date;
    const weekday = (new Date(date).getUTCDay() + 6) % 7;
    profile.days[weekday].total += sale;
    profile.days[weekday].observations++;
  }

  const candidates = [...profiles.values()]
    .map(profile => ({ ...profile, coverage: profile.days.filter(day => day.observations > 0).length }))
    .filter(profile => profile.coverage > 0)
    .sort((a, b) => b.coverage - a.coverage || b.waste - a.waste
      || a.branch.localeCompare(b.branch) || a.item.localeCompare(b.item));

  if (!candidates.length) return null;
  const { branch, category } = candidates[0];
  return {
    branch, category,
    items: candidates.filter(profile => profile.branch === branch && profile.category === category).map(profile => ({
      id: profile.item,
      name: data.products[profile.item].name,
      firstSaleDate: profile.firstSaleDate,
      lastSaleDate: profile.lastSaleDate,
      days: profile.days.map(({ total, observations }) => ({ quantity: observations ? Math.round(total / observations) : null, observations })),
    })),
  };
}

type Lot = { quantity: number; lastSaleDay: number };
type PlanDay = { received: number; sold: number; expired: number; short: number; closing: number };
type Plan = { days: PlanDay[]; totals: PlanDay };
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function sell(lots: Lot[], demand: number) {
  let unmet = demand;
  // Lots arrive in expiry order because the remaining shelf life at receipt is fixed per scenario.
  for (const lot of lots) {
    const quantity = Math.min(lot.quantity, unmet);
    lot.quantity -= quantity;
    unmet -= quantity;
  }
  return unmet;
}

export function simulateWeek(
  demand: (number | null)[], { shelfLife, schedule, bufferDays }: { shelfLife: number; schedule: Schedule; bufferDays: number },
) {
  if (demand.length !== weekdays.length || !demand.every((value): value is number => value !== null && Number.isSafeInteger(value) && value >= 0)) return null;
  if (!Number.isInteger(shelfLife) || shelfLife < 1 || shelfLife > 7 || ![0, 0.5, 1].includes(bufferDays)
    || !Object.hasOwn(schedules, schedule)) return null;

  const weeklySales = demand;
  const deliveryDays = schedules[schedule].days;
  const buffer = Math.ceil(sum(weeklySales) * bufferDays / weekdays.length);
  function run(useStock: boolean): Plan {
    let lots: Lot[] = [];
    const days = weeklySales.map((quantity, day) => {
      let received = 0;
      const delivery = deliveryDays.indexOf(day);
      if (delivery >= 0) {
        const until = Math.min(deliveryDays[delivery + 1] ?? weekdays.length, day + shelfLife);
        const cycle = weeklySales.slice(day, until);
        received = sum(cycle) + buffer;

        if (useStock) {
          let projected = lots.map(lot => ({ ...lot }));
          const uncovered = cycle.map((need, offset) => {
            projected = projected.filter(lot => lot.lastSaleDay >= day + offset);
            return sell(projected, need);
          });
          const remaining = sum(projected.map(lot => lot.quantity));
          received = sum(uncovered) + Math.max(0, buffer - remaining);
        }

        if (received > 0) lots.push({ quantity: received, lastSaleDay: day + shelfLife - 1 });
      }
      const short = sell(lots, quantity);
      const expired = sum(lots.filter(lot => lot.lastSaleDay === day).map(lot => lot.quantity));
      lots = lots.filter(lot => lot.quantity > 0 && lot.lastSaleDay > day);
      return { received, sold: quantity - short, expired, short, closing: sum(lots.map(lot => lot.quantity)) };
    });
    return {
      days,
      totals: {
        received: sum(days.map(day => day.received)),
        sold: sum(days.map(day => day.sold)),
        expired: sum(days.map(day => day.expired)),
        short: sum(days.map(day => day.short)),
        closing: days[days.length - 1].closing,
      },
    };
  }

  return { demand: sum(weeklySales), reference: run(false), planned: run(true) };
}
