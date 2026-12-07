"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, Download, Package, TriangleAlert } from "lucide-react";
import { categoryName, linkFor, type Filters } from "@/lib/pankhamhom/model";
import { schedules, simulateWeek, weekdays, type Schedule, type WeeklyDemand } from "@/lib/pankhamhom/weekly-plan";

const quantity = new Intl.NumberFormat("th-TH");
const dateLabel = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "UTC" });
const historicalDate = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function weekDate(date: string, offset: number) {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() + offset);
  return day;
}

export function WeeklyPlanner({ data, filters, initialWeek }: {
  data: WeeklyDemand; filters: Filters; initialWeek: string;
}) {
  const [sku, setSku] = useState(data.items[0].id);
  const [week, setWeek] = useState(initialWeek);
  const [shelfLife, setShelfLife] = useState(2);
  const [schedule, setSchedule] = useState<Schedule>("daily");
  const [bufferDays, setBufferDays] = useState(0.5);

  const item = data.items.find(candidate => candidate.id === sku) ?? data.items[0];
  const dates = weekdays.map((_, index) => weekDate(week, index));
  const period = historicalDate.formatRange(new Date(item.firstSaleDate), new Date(item.lastSaleDate));
  const demand = item.days.map(day => day.quantity);
  const result = simulateWeek(demand, { shelfLife, schedule, bufferDays });
  const maximum = Math.max(1, ...demand.map(value => value ?? 0), ...(result?.planned.days.map(day => day.received) ?? []));
  const target = `สาขา ${data.branch} · ${categoryName(data.category)}`;

  function download() {
    if (!result) return;
    const { reference, planned } = result;
    const lines = [
      "ปั้นคำหอม — แผนความต้องการสินค้ารายสัปดาห์ (จำลอง)",
      `${target} · ${item.id} ${item.name}`,
      `สัปดาห์แผน ${week} ถึง ${dates[6].toISOString().slice(0, 10)} | ฐานยอดขาย ${period}`,
      `อายุขายที่เหลือ ${shelfLife} วัน | รอบส่ง ${schedules[schedule].label} | สต็อกเผื่อ ${bufferDays} วันขายเฉลี่ย`,
      `ยอดส่ง ${reference.totals.received} → ${planned.totals.received} | หมดอายุ ${reference.totals.expired} → ${planned.totals.expired} | ขาดสินค้า ${reference.totals.short} → ${planned.totals.short} | คงเหลือ ${planned.totals.closing}`,
      "วัน\tฐานความต้องการ\tแผนส่ง\tขายได้\tหมดอายุ\tขาด\tคงเหลือ",
      ...planned.days.map((day, index) => [
        weekdays[index], demand[index], day.received, day.sold, day.expired, day.short, day.closing,
      ].join("\t")),
      "หน่วยตาม SALE ราย SKU เริ่มสัปดาห์ด้วยสต็อก 0 และใช้ยอดขายย้อนหลังวันเดียวกันของสัปดาห์เป็นฐาน เกณฑ์อายุเป็นสมมติฐานเพื่อทดลองแผนส่ง",
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `pankhamhom-weekly-plan-${week}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <section className="pk-panel pk-weekly" aria-labelledby="pk-weekly-title">
    <header>
      <div><h2 id="pk-weekly-title">แผนความต้องการสินค้ารายสัปดาห์</h2><p>{target} · ฐานยอดขาย {period}</p></div>
      <span className="pk-pill"><CalendarDays size={14}/> จันทร์–อาทิตย์</span>
    </header>
    <div className="pk-weekly-body">
      <div className="pk-weekly-context">
        <label>สินค้า (SKU)
          <select value={item.id} onChange={event => setSku(event.target.value)}>
            {data.items.map(candidate => <option key={candidate.id} value={candidate.id}>
              {candidate.id} · {candidate.name} ({candidate.days.filter(day => day.quantity !== null).length}/7 วัน)
            </option>)}
          </select>
        </label>
        <label>สัปดาห์ที่จะวางแผน
          <input type="date" value={week} min="1900-01-01" max="9998-12-31" onChange={event => {
            const date = event.target.value;
            if (date >= "1900-01-01" && date <= "9998-12-31" && !Number.isNaN(Date.parse(date))) {
              setWeek(weekDate(date, -((new Date(date).getUTCDay() + 6) % 7)).toISOString().slice(0, 10));
            }
          }}/>
        </label>
      </div>
      <p className="pk-weekly-basis">จำลองจากรูปแบบยอดขายย้อนหลัง 1 รอบสัปดาห์ · เริ่มสต็อกที่ 0 · การเลือกสัปดาห์เปลี่ยนวันที่บนแผน</p>
      <fieldset className="pk-weekly-controls">
        <legend>ตัวแปรจำลอง</legend>
        <label>อายุขายที่เหลือเมื่อรับเข้า
          <select value={shelfLife} onChange={event => setShelfLife(Number(event.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map(days => <option key={days} value={days}>{days} วัน</option>)}
          </select>
          <small>นับวันรับเข้าเป็นวันแรก ใช้อายุที่ฝ่ายคุณภาพยืนยันก่อนทำแผนจริง</small>
        </label>
        <label>รอบส่งสินค้า
          <select value={schedule} onChange={event => setSchedule(event.target.value as Schedule)}>
            {Object.entries(schedules).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
          </select>
          <small>สมมติว่าของมาถึงก่อนเปิดร้าน</small>
        </label>
        <label>สต็อกเผื่อต่อรอบ
          <select value={bufferDays} onChange={event => setBufferDays(Number(event.target.value))}>
            <option value={0}>ไม่เผื่อ</option><option value={0.5}>ครึ่งวันขายเฉลี่ย</option><option value={1}>หนึ่งวันขายเฉลี่ย</option>
          </select>
          <small>คิดจากยอดขายเฉลี่ยรายวันของ SKU</small>
        </label>
      </fieldset>

      {result ? <>
        <div className="pk-weekly-summary" aria-live="polite">
          <dl>
            <div><dt>ความต้องการตลอดสัปดาห์</dt><dd>{quantity.format(result.demand)}</dd></div>
            <div><dt>ยอดส่ง</dt><dd>{quantity.format(result.reference.totals.received)} → {quantity.format(result.planned.totals.received)}</dd></div>
            <div><dt>หมดอายุในสัปดาห์</dt><dd>{quantity.format(result.reference.totals.expired)} → {quantity.format(result.planned.totals.expired)}</dd></div>
            <div><dt>ความต้องการที่เติมไม่ทัน</dt><dd>{quantity.format(result.reference.totals.short)} → {quantity.format(result.planned.totals.short)}</dd></div>
          </dl>
          <p>หน่วยตาม SALE ของ SKU นี้ · เทียบส่งตามความต้องการและสต็อกเผื่อกับแผนที่หักของเดิมที่ยังขายได้ · คงเหลือวันอาทิตย์ {quantity.format(result.planned.totals.closing)} หน่วย</p>
        </div>
        {result.planned.totals.short > 0 && <p className="pk-weekly-alert"><TriangleAlert size={17}/> มีวันที่สินค้าไม่พอในแบบจำลอง ลองเพิ่มรอบส่งแล้วเทียบของหมดอายุอีกครั้ง</p>}
        <ul className="pk-weekly-days" aria-label="แผนส่งและของเสีย จันทร์ถึงอาทิตย์">
          {result.planned.days.map((day, index) => <li key={weekdays[index]}>
            <h3>{weekdays[index]} <small>{dateLabel.format(dates[index])}</small></h3>
            <div className="pk-weekly-bars" aria-hidden="true">
              <i style={{ width: `${(demand[index] ?? 0) / maximum * 100}%` }}/>
              <i style={{ width: `${day.received / maximum * 100}%` }}/>
            </div>
            <dl>
              <div><dt>ความต้องการ</dt><dd>{quantity.format(demand[index] ?? 0)}</dd></div>
              <div><dt>ส่ง</dt><dd>{quantity.format(day.received)}</dd></div>
              <div><dt>หมดอายุ</dt><dd>{quantity.format(day.expired)}</dd></div>
              <div><dt>ขาด</dt><dd>{quantity.format(day.short)}</dd></div>
              <div><dt>เหลือ</dt><dd>{quantity.format(day.closing)}</dd></div>
            </dl>
          </li>)}
        </ul>
      </> : <div className="pk-inline-notice" role="status"><Package size={18}/>
        <p>ยอดขายย้อนหลังไม่ครบ 7 วันสำหรับ SKU นี้ ขาดข้อมูลวัน{weekdays.filter((_, index) => demand[index] === null).join(" / ")} เลือก SKU หรือช่วงข้อมูลอื่นเพื่อจำลองสัปดาห์เต็ม</p>
      </div>}

      <div className="pk-weekly-actions">
        {result && <button type="button" className="pk-button pk-button-solid" onClick={download}><Download size={16}/>ดาวน์โหลดแผนรายสัปดาห์</button>}
        <Link className="pk-text-link" href={`${linkFor(filters, { view: "branches", branch: data.branch, category: data.category, q: "" })}#branch-drilldown`}>
          ดูภาพรวมสินค้าในสาขานี้ <ChevronRight size={16}/>
        </Link>
      </div>
      <details className="pk-weekly-method">
        <summary>ฐานข้อมูล วิธีจำลอง และแหล่งอ้างอิง</summary>
        <p>ใช้ยอดขายสุทธิที่บันทึกเป็นจำนวนเต็มของ SKU เดียวกัน เฉลี่ยแยกตามวันในสัปดาห์ วันไม่มีรายการจะไม่ถูกนับเป็นศูนย์ ข้อมูลปัจจุบันมีเพียงหนึ่งรอบสัปดาห์ การเลือกสัปดาห์ในปฏิทินเปลี่ยนวันที่ของแผน แต่ยังใช้ฐานวันเดิม และยังไม่สะท้อนวันหยุด โปรโมชัน หรือช่วงที่สินค้าขาดจริง</p>
        <p>เริ่มจากสต็อกศูนย์ ส่งให้พอถึงรอบถัดไปภายในช่วงที่ล็อตยังขายได้ เลือกขายล็อตที่หมดอายุก่อน (FEFO) และตัดของที่หมดอายุหลังปิดร้าน สินค้าที่ยังขายได้ปลายสัปดาห์แสดงเป็นคงเหลือ</p>
        <p>แนวทางนำมาจากงานวิจัยเรื่องการคาดการณ์รายวันและการเติมสินค้าในร้านเบเกอรี่ รวมถึงแนวทางป้องกันของเสียด้วยการสำรวจสต็อกก่อนสั่งเพิ่ม <a href="https://madoc.bib.uni-mannheim.de/52366/" target="_blank" rel="noreferrer">งานวิจัยร้านเบเกอรี่ มหาวิทยาลัย Mannheim</a> · <a href="https://www.epa.gov/sustainable-management-food/prevent-wasted-food-through-source-reduction" target="_blank" rel="noreferrer">แนวทาง US EPA</a></p>
      </details>
    </div>
  </section>;
}
