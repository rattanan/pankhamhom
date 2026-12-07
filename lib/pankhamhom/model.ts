export type Fact = [string, string, string, number | null, number | null, number | null, number | null, number | null, number | null];
export type Dataset = {
  source: string; sha256: string; period: string[];
  sheets: Record<string, number>; sourcePeriods?: Record<string, string[]>; sourceTotals: Record<string, number[]>;
  duplicateKeys: Record<string, number>; reasons: Record<string, number>; wasteUnits: Record<string, number>;
  products: Record<string, { name: string; category: string }>; rows: Fact[];
};
export type Query = Record<string, string | string[] | undefined>;
export const views = ["overview", "branches", "products", "planning", "connections", "proposal"] as const;
export type View = typeof views[number];
export type Filters = { view: View; start: string; end: string; branch: string; category: string; q: string; sort: string; order: "asc" | "desc"; page: number };
export type TableKind = "branches" | "categories" | "products";
export function branchTableKind({ branch, category }: Filters): TableKind {
  return !branch ? "branches" : category ? "products" : "categories";
}
export const categoryNames: Record<string, string> = { SB: "เบเกอรี่", SC: "เค้กชิ้น", CA: "อุปกรณ์ / เทียน", TD: "ขนมไทย", CK: "เค้ก", DR: "เครื่องดื่ม" };
export const categoryName = (code: string) => categoryNames[code] ? `${categoryNames[code]} (${code})` : `หมวด ${code}`;
const sortKeys = ["name", "sale", "waste", "rate", "delivery", "forecast"];
const dateOK = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

export function parseFilters(query: Query, data: Dataset): Filters {
  const get = (key: string) => typeof query[key] === "string" ? (query[key] as string).slice(0, 100) : "";
  const clampDate = (value: string, fallback: string) => dateOK(value) ? value < data.period[0] ? data.period[0] : value > data.period[1] ? data.period[1] : value : fallback;
  let start = clampDate(get("start"), data.period[0]);
  let end = clampDate(get("end"), data.period[1]);
  if (start > end) [start, end] = [end, start];
  const branches = new Set(data.rows.map(r => r[1]));
  const categories = new Set(Object.values(data.products).map(p => p.category));
  return {
    view: views.includes(get("view") as View) ? get("view") as View : "overview", start, end,
    branch: branches.has(get("branch")) ? get("branch") : "",
    category: categories.has(get("category")) ? get("category") : "",
    q: get("q").trim(), sort: sortKeys.includes(get("sort")) ? get("sort") : "waste",
    order: get("order") === "asc" ? "asc" : "desc",
    page: /^\d+$/.test(get("page")) ? Math.min(10000, Math.max(1, Number(get("page")))) : 1,
  };
}
export function filterParams(filters: Filters): Record<string, string> {
  return Object.fromEntries(Object.entries(filters).filter(([k, v]) => k !== "page" && v !== "").map(([k, v]) => [k, String(v)]));
}
export function linkFor(filters: Filters, changes: Partial<Filters>) {
  const params = filterParams({ ...filters, ...changes });
  return `/?${new URLSearchParams(params)}`;
}
export const percent = (value: number | null) => value === null ? "ไม่มีฐานยอดขาย" : `${value.toLocaleString("th-TH", {maximumFractionDigits: 2})}%`;
export const money = (satang: number) => (satang / 100).toLocaleString("th-TH", {maximumFractionDigits: 0});
export const shortMoney = (satang: number) => Math.abs(satang) >= 100_000_000 ? `${(satang / 100_000_000).toFixed(2)} ล้าน` : `${(satang / 100_000).toFixed(1)}k`;
export const wasteRate = (sale: number, waste: number) => sale > 0 ? waste / sale * 100 : null;

export type Aggregate = { id: string; name: string; category: string; sale: number; waste: number; delivery: number; forecast: number; saleQty: number; wasteQty: number; saleRows: number; wasteRows: number; deliveryRows: number; forecastRows: number; rate: number | null };
function empty(id: string, name: string, category = ""): Aggregate {
  return {id, name, category, sale:0, waste:0, delivery:0, forecast:0, saleQty:0, wasteQty:0, saleRows:0, wasteRows:0, deliveryRows:0, forecastRows:0, rate:null};
}
function add(target: Aggregate, r: Fact) {
  target.sale += r[4] ?? 0; target.waste += r[6] ?? 0;
  target.saleQty += r[3] ?? 0; target.wasteQty += r[5] ?? 0;
  target.delivery += r[7] ?? 0; target.forecast += r[8] ?? 0;
  target.saleRows += r[4] === null ? 0 : 1; target.wasteRows += r[6] === null ? 0 : 1;
  target.deliveryRows += r[7] === null ? 0 : 1; target.forecastRows += r[8] === null ? 0 : 1;
  target.rate = wasteRate(target.sale, target.waste);
}
function inScope(filters: Filters, [date, branch]: Fact, category: string) {
  return date >= filters.start && date <= filters.end
    && (!filters.branch || branch === filters.branch)
    && (!filters.category || category === filters.category);
}
export function summarize(data: Dataset, filters: Filters) {
  const branches = new Map<string, Aggregate>(), products = new Map<string, Aggregate>(), daily = new Map<string, Aggregate>(), categories = new Map<string, Aggregate>();
  const total = empty("total", "รวม");
  let facts = 0;
  for (const r of data.rows) {
    const p = data.products[r[2]];
    if (!inScope(filters, r, p.category)) continue;
    facts++; add(total, r);
    for (const [map, key, name, category] of [[branches, r[1], `สาขา ${r[1]}`, ""], [products, r[2], p.name, p.category], [daily, r[0], r[0], ""], [categories, p.category, categoryName(p.category), p.category]] as const) {
      if (!map.has(key)) map.set(key, empty(key, name, category));
      add(map.get(key)!, r);
    }
  }
  const byWaste = (a: Aggregate, b: Aggregate) => b.waste - a.waste || a.id.localeCompare(b.id);
  return { total, facts, branches: [...branches.values()].sort(byWaste), products: [...products.values()].sort(byWaste), daily: [...daily.values()].sort((a,b) => a.id.localeCompare(b.id)), categories: [...categories.values()].sort(byWaste) };
}
export function listRows(rows: Aggregate[], filters: Filters) {
  const matched = rows.filter(r => `${r.id} ${r.name} ${r.category}`.toLocaleLowerCase().includes(filters.q.toLocaleLowerCase()));
  matched.sort((a, b) => {
    const key = filters.sort as "name" | "sale" | "waste" | "rate" | "delivery" | "forecast";
    const av = a[key], bv = b[key];
    if (av === null || bv === null) return av === bv ? a.id.localeCompare(b.id) : av === null ? 1 : -1;
    const result = typeof av === "string" ? av.localeCompare(String(bv), "th") : av - Number(bv);
    return result * (filters.order === "asc" ? 1 : -1) || a.id.localeCompare(b.id);
  });
  const pageSize = 8, totalPages = Math.max(1, Math.ceil(matched.length / pageSize));
  const page = Math.min(filters.page, totalPages);
  return { rows: matched.slice((page - 1) * pageSize, page * pageSize), page, total: matched.length, totalPages };
}
export type WastePilot = {
  branch: string; category: string; sale: number; waste: number;
  referenceRate: number; observedDays: number; highDays: number;
  peakAvoided: number; allAvoided: number;
};

export function wastePilots(data: Dataset, filters: Filters): WastePilot[] {
  const groups = new Map<string, { branch: string; category: string; days: Map<string, Aggregate> }>();
  for (const row of data.rows) {
    const [date, branch, item] = row;
    const { category } = data.products[item];
    if (!inScope(filters, row, category)) continue;

    const key = JSON.stringify([branch, category]);
    let group = groups.get(key);
    if (!group) {
      group = { branch, category, days: new Map() };
      groups.set(key, group);
    }
    let day = group.days.get(date);
    if (!day) {
      day = empty(date, date);
      group.days.set(date, day);
    }
    add(day, row);
  }

  const pilots: WastePilot[] = [];
  for (const { branch, category, days } of groups.values()) {
    const observed = [...days.values()].filter(day => day.sale > 0 && day.wasteRows > 0 && day.waste >= 0);
    if (observed.length < 3) continue;

    observed.sort((a, b) => {
      const difference = BigInt(a.waste) * BigInt(b.sale) - BigInt(b.waste) * BigInt(a.sale);
      return difference < BigInt(0) ? -1 : difference > BigInt(0) ? 1 : a.id.localeCompare(b.id);
    });
    // The upper middle observation gives a conservative reference for an even number of days.
    const reference = observed[Math.floor(observed.length / 2)];
    const denominator = BigInt(reference.sale);
    const excess = observed.map(day => {
      const target = (BigInt(day.sale) * BigInt(reference.waste) + denominator / BigInt(2)) / denominator;
      // Keep amounts in whole satang and leave days already at or below the reference alone.
      return target < BigInt(day.waste) ? day.waste - Number(target) : 0;
    });
    pilots.push({
      branch, category,
      sale: observed.reduce((sum, day) => sum + day.sale, 0),
      waste: observed.reduce((sum, day) => sum + day.waste, 0),
      referenceRate: reference.waste / reference.sale * 100,
      observedDays: observed.length,
      highDays: excess.filter(value => value > 0).length,
      peakAvoided: Math.max(...excess),
      allAvoided: excess.reduce((sum, value) => sum + value, 0),
    });
  }
  return pilots.sort((a, b) => b.allAvoided - a.allAvoided || a.branch.localeCompare(b.branch) || a.category.localeCompare(b.category));
}
