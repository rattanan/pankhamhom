"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Download, Leaf, Printer } from "lucide-react";
import { categoryName, linkFor, percent, wasteRate, type Filters, type WastePilot } from "@/lib/pankhamhom/model";

const baht = new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amount = (satang: number) => `฿${baht.format(satang / 100)}`;

export function PrintButton() {
  return <button className="pk-button" onClick={() => window.print()}><Printer size={16}/>พิมพ์ข้อเสนอ</button>;
}

export function Scenario({ pilots, filters, period }: { pilots: WastePilot[]; filters: Filters; period: string }) {
  const [selection, setSelection] = useState(0);
  const [allDays, setAllDays] = useState(true);
  const [saved, setSaved] = useState(false);
  const pilot = pilots[selection];
  const avoided = allDays ? pilot.allAvoided : pilot.peakAvoided;
  const remaining = pilot.waste - avoided;
  const beforeRate = percent(wasteRate(pilot.sale, pilot.waste));
  const afterRate = percent(wasteRate(pilot.sale, remaining));
  const reference = percent(pilot.referenceRate);
  const target = `สาขา ${pilot.branch} · ${categoryName(pilot.category)}`;
  const coveredDays = allDays ? pilot.highDays : Math.min(1, pilot.highDays);

  function download() {
    const report = [
      "ปั้นคำหอม — จำลองผลการลดของเสีย",
      `กลุ่มนำร่อง: ${target}`,
      `ช่วงข้อมูล: ${period} (${pilot.observedDays} วันที่มีข้อมูลเข้าเกณฑ์)`,
      `อัตราอ้างอิงจากประวัติ: ${reference}`,
      `ขอบเขตการทดลอง: ${allDays ? "ทุกวันที่เกินฐานอ้างอิง" : "วันที่เสียเกินฐานมากที่สุด"} (${coveredDays} วัน)`,
      `ของเสียจริง: ${amount(pilot.waste)}`,
      `มูลค่าของเสียที่อาจลดได้: ${amount(avoided)}`,
      `ของเสียหลังจำลอง: ${amount(remaining)}`,
      `ของเสียต่อยอดขาย: ${beforeRate} → ${afterRate} (สมมติยอดขายเท่าเดิม)`,
      "จำลองจากมูลค่าในไฟล์ ต้องใช้ต้นทุนสินค้าจริงและผลนำร่องในการประเมินเงินที่ประหยัดได้",
      "ตรวจสต็อกและสาเหตุของเสียก่อนปรับแผนส่ง ติดตามยอดขายและเหตุการณ์สินค้าขาดควบคู่ของเสีย",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([report], {type:"text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "pankhamhom-waste-pilot.txt";
    link.click();
    URL.revokeObjectURL(url);
    setSaved(true);
  }

  return <section className="pk-scenario" aria-labelledby="pk-scenario-title">
    <div className="pk-pilot-controls">
      <span className="pk-tag"><Leaf size={16}/> จำลองแผนลดของเสีย</span>
      <h2 id="pk-scenario-title">ถ้าเข้าไปช่วยปรับแผนส่ง จะลดของเสียได้เท่าไร?</h2>
      <p>เลือกสาขาและประเภทสินค้า แล้วจำลองผลหากทีมลดของเสียในวันที่สูง ให้ใกล้เคียงระดับที่กลุ่มนี้เคยทำได้</p>

      <label htmlFor="pk-pilot-target">กลุ่มนำร่องที่มีโอกาสลดของเสียสูงสุด</label>
      <select id="pk-pilot-target" value={selection} onChange={event => { setSelection(Number(event.target.value)); setSaved(false); }}>
        {pilots.map(({ branch, category }, index) => <option key={JSON.stringify([branch, category])} value={index}>
          สาขา {branch} · {categoryName(category)}
        </option>)}
      </select>
      <fieldset>
        <legend>ขอบเขตการทดลอง</legend>
        <label><input type="radio" name="pilot-days" checked={!allDays} onChange={() => { setAllDays(false); setSaved(false); }}/> วันที่เสียเกินฐานมากที่สุด</label>
        <label><input type="radio" name="pilot-days" checked={allDays} onChange={() => { setAllDays(true); setSaved(false); }}/> ทุกวันที่เกินฐานอ้างอิง</label>
      </fieldset>
      <Link className="pk-text-link" href={`${linkFor(filters, { view: "branches", branch: pilot.branch, category: pilot.category, q: "" })}#branch-drilldown`}>
        ดูสินค้าที่ควรทบทวนในกลุ่มนี้ <ChevronRight size={16}/>
      </Link>
      <details>
        <summary>ฐานอ้างอิงและวิธีคำนวณ</summary>
        <p>ใช้วันที่มียอดขายเป็นบวกและมีบันทึกของเสียสุทธิไม่ติดลบในสาขาและประเภทเดียวกัน อย่างน้อย 3 วัน จัดอันดับอัตราของเสียต่อยอดขายแล้วเลือกค่ากลาง (ค่ากลางตัวบนเมื่อมีวันจำนวนคู่) คูณอัตรานี้กับยอดขายแต่ละวันเพื่อหาเป้าหมาย แล้วรวมเฉพาะส่วนที่ของเสียจริงสูงกว่าเป้าหมาย</p>
      </details>
    </div>

    <div className="pk-scenario-result">
      <div className="pk-pilot-impact" aria-live="polite">
        <p>มูลค่าของเสียที่อาจลดได้</p>
        <strong>{amount(avoided)}</strong>
        <p>{target} · {coveredDays} จาก {pilot.observedDays} วันที่มีข้อมูลเข้าเกณฑ์</p>
        <p className="pk-pilot-period">{period} · อัตราอ้างอิง {reference}</p>
        <dl className="pk-scenario-breakdown">
          <div><dt>ของเสียจริง</dt><dd>{amount(pilot.waste)}</dd></div>
          <div><dt>ของเสียหลังจำลอง</dt><dd>{amount(remaining)}</dd></div>
          <div><dt>ของเสียต่อยอดขาย</dt><dd>{beforeRate} → {afterRate}</dd></div>
        </dl>
      </div>
      <p>ผลจำลองใช้มูลค่าในไฟล์และสมมติว่ายอดขายเท่าเดิม เงินที่ประหยัดจริงต้องวัดร่วมกับต้นทุนสินค้า ยอดขาย และเหตุการณ์สินค้าขาดในช่วงนำร่อง</p>
      <button type="button" className="pk-button pk-button-solid" onClick={download}>
        {saved ? <Check size={16}/> : <Download size={16}/>} {saved ? "ดาวน์โหลดแล้ว" : "ดาวน์โหลดแผนจำลอง"}
      </button>
    </div>
  </section>;
}
