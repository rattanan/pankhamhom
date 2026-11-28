import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { filterParams, linkFor, listRows, parseFilters, scenario, summarize, wasteRate, type Dataset, type Fact } from "../../lib/pankhamhom/model";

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
  it("calculates scenario in integer satang with explicit boundaries",()=>{
    expect(scenario(47071600,15)).toEqual({avoided:7060740,remaining:40010860});
    expect(scenario(101,50).avoided).toBe(51);expect(scenario(100,0).avoided).toBe(0);
    expect(()=>scenario(100,101)).toThrow();expect(()=>scenario(100,1.5)).toThrow();expect(()=>scenario(-1,15)).toThrow();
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
