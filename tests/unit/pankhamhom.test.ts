import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { branchTableKind, filterParams, linkFor, listRows, parseFilters, summarize, wastePilots, wasteRate, type Dataset, type Fact } from "../../lib/pankhamhom/model";

const data: Dataset = {
  source:"synthetic-test.xlsx",sha256:"test",period:["2025-08-01","2025-08-08"],sheets:{},sourceTotals:{},duplicateKeys:{},reasons:{},wasteUnits:{},
  products:{A:{name:"สินค้า ก",category:"TEST"},B:{name:"สินค้า ข",category:"OTHER"}},
  rows:[
    ["2025-08-01","801","A",10,10000,1,1000,12,13],
    ["2025-08-02","801","A",2,2000,null,null,null,null],
    ["2025-08-01","802","B",1,1000,1,1000,2,3],
    ["2025-08-08","802","A",null,null,1,500,null,1],
  ],
};
const base=parseFilters({},data);
describe("Pankhamhom source analysis",()=>{
  it("uses ratio of sums and exact satang without averaging row percentages",()=>{
    const s=summarize(data,base);
    expect(s.total.sale).toBe(13000);expect(s.total.waste).toBe(2500);
    expect(s.total.rate).toBe(2500/13000*100);expect(s.branches[0].id).toBe("802");
  });
  it("applies date, branch and product category together, preserving missing values",()=>{
    const s=summarize(data,{...base,branch:"801",category:"TEST",start:"2025-08-02"});
    expect(s.total.sale).toBe(2000);expect(s.total.wasteRows).toBe(0);expect(s.branches).toHaveLength(1);
    const noSale=summarize(data,{...base,start:"2025-08-08"});
    expect(noSale.total.saleRows).toBe(0);expect(noSale.total.rate).toBeNull();
    expect(wasteRate(0,100)).toBeNull();expect(wasteRate(-100,100)).toBeNull();
  });
  it("preserves signed adjustments and handles no matching data",()=>{
    const adjusted={...data,rows:[...data.rows,["2025-08-01","801","A",-1,-100,null,null,null,null] as Fact]};
    expect(summarize(adjusted,base).total.sale).toBe(12900);
    expect(summarize(data,{...base,category:"ABSENT"}).facts).toBe(0);
  });
  it("bounds untrusted parameters and allowlists sort and view",()=>{
    const f=parseFilters({sort:"__proto__",view:"admin",page:"-7",order:"invalid",q:"x".repeat(300),start:"2025-02-30",end:"9999-12-31",branch:"invalid"},data);
    expect(f).toMatchObject({sort:"waste",view:"overview",page:1,order:"desc",start:"2025-08-01",end:"2025-08-08",branch:""});expect(f.q).toHaveLength(100);
    expect(parseFilters({start:"2025-08-07",end:"2025-08-02"},data)).toMatchObject({start:"2025-08-02",end:"2025-08-07"});
  });
  it("searches and sorts on server with deterministic tie break, fixed pages and clamping",()=>{
    const s=summarize(data,base);
    expect(listRows(s.products,{...base,q:"สินค้า ข"}).rows.map(r=>r.id)).toEqual(["B"]);
    expect(listRows(s.branches,{...base,sort:"sale",order:"asc"}).rows[0].id).toBe("802");
    const many=Array.from({length:25},(_,i)=>({...s.branches[0],id:String(i).padStart(2,"0"),name:`สาขา ${i}`}));
    const page=listRows(many,{...base,page:999});expect(page.page).toBe(4);expect(page.rows).toHaveLength(1);
    const empty=listRows(many,{...base,q:"ไม่พบ"});expect(empty.totalPages).toBe(1);expect(empty.rows).toEqual([]);
  });
  it("preserves search/sort/date between navigation and resets page",()=>{
    const f={...base,q:"801",sort:"sale",order:"asc" as const,page:9};
    expect(filterParams(f)).toMatchObject({q:"801",sort:"sale",order:"asc",start:"2025-08-01"});
    expect(filterParams(f)).not.toHaveProperty("page");expect(linkFor(f,{view:"products"})).toContain("view=products");
  });
  it("drills from branch to category rows and then to products within the same date and branch", () => {
    const dataset: Dataset = { ...data, rows: [...data.rows, ["2025-08-01", "801", "B", 1, 2500, 1, 1700, null, null]] };
    const query = { view: "branches", start: "2025-08-01", end: "2025-08-01" };
    const branches = parseFilters(query, dataset);
    expect(branchTableKind(branches)).toBe("branches");
    const categoryFilters = parseFilters({ ...query, branch: "801" }, dataset);
    expect(branchTableKind(categoryFilters)).toBe("categories");
    const summary = summarize(dataset, categoryFilters);
    expect(listRows(summary.categories, { ...categoryFilters, q: "OTHER" }).rows).toMatchObject([
      { id: "OTHER", sale: 2500, waste: 1700 },
    ]);
    expect(listRows(summary.categories, { ...categoryFilters, sort: "waste", order: "asc" }).rows.map(row => row.id)).toEqual(["TEST", "OTHER"]);
    const productFilters = parseFilters({ ...query, branch: "801", category: "OTHER" }, dataset);
    expect(branchTableKind(productFilters)).toBe("products");
    expect(summarize(dataset, productFilters).products).toMatchObject([{ id: "B", sale: 2500, waste: 1700 }]);
  });
  it("compares high-waste days against an observed rate and distinguishes peak from full intervention", () => {
    const dataset: Dataset = { ...data, rows: [
      ["2025-08-01", "801", "A", null, 10000, null, 500, null, null],
      ["2025-08-02", "801", "A", null, 10000, null, 1000, null, null],
      ["2025-08-03", "801", "A", null, 20000, null, 2000, null, null],
      ["2025-08-04", "801", "A", null, 10000, null, 4000, null, null],
      ["2025-08-05", "801", "A", null, 10000, null, 6000, null, null],
      ["2025-08-06", "801", "A", null, 10000, null, null, null, null],
      ["2025-08-07", "801", "A", null, null, null, 3000, null, null],
      ["2025-08-08", "801", "A", null, 10000, null, -100, null, null],
      ["2025-08-01", "801", "B", null, 10000, null, 9000, null, null],
      ["2025-08-01", "802", "A", null, 10000, null, 9000, null, null],
    ] };
    expect(wastePilots(dataset, parseFilters({}, dataset))).toEqual([{
      branch: "801", category: "TEST", sale: 60000, waste: 13500, referenceRate: 10,
      observedDays: 5, highDays: 2, peakAvoided: 5000, allAvoided: 8000,
    }]);
    expect(wastePilots(dataset, parseFilters({ branch: "802" }, dataset))).toEqual([]);
    expect(wastePilots(dataset, parseFilters({ category: "OTHER" }, dataset))).toEqual([]);
    expect(wastePilots(dataset, parseFilters({ start: "2025-08-04" }, dataset))).toEqual([]);
  });
  it("rounds the daily target in satang and leaves zero or already-low waste days alone", () => {
    const dataset: Dataset = { ...data, rows: [
      ["2025-08-01", "801", "A", null, 3, null, 0, null, null],
      ["2025-08-02", "801", "A", null, 4, null, 1, null, null],
      ["2025-08-03", "801", "A", null, 2, null, 1, null, null],
      ["2025-08-04", "801", "A", null, 3, null, 3, null, null],
    ] };
    expect(wastePilots(dataset, parseFilters({}, dataset))).toMatchObject([
      { referenceRate: 50, observedDays: 4, highDays: 1, peakAvoided: 1, allAvoided: 1 },
    ]);
  });
});
describe.skipIf(!existsSync(".data/pankhamhom.json"))("local source reconciliation",()=>{
  it("matches independent workbook footer controls and source totals",()=>{
    const source=JSON.parse(readFileSync(".data/pankhamhom.json","utf8")) as Dataset & {controlTotalsSatang:Record<string,number>};
    const summary=summarize(source,parseFilters({},source));
    expect(summary.total.sale).toBe(source.controlTotalsSatang.SALE);
    expect(summary.total.waste).toBe(source.controlTotalsSatang.WASTE);
    expect(summary.total.sale).toBe(source.sourceTotals.SALE[1]);expect(summary.total.waste).toBe(source.sourceTotals.WASTE[1]);
    expect(source.period).toEqual(["2025-08-01","2025-08-08"]);expect(summary.branches).toHaveLength(58);
    expect(summary.products).toHaveLength(687);
  });
});
