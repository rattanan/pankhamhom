"use client";

import { useState } from "react";
import { Check, Download, FlaskConical, Printer } from "lucide-react";
import { money, scenario } from "@/lib/pankhamhom/model";

export function PrintButton() {
  return <button className="pk-button" onClick={() => window.print()}><Printer size={16}/>พิมพ์ข้อเสนอ</button>;
}

export function Scenario({ waste, period }: { waste: number; period: string }) {
  const [reduction, setReduction] = useState(15);
  const [saved, setSaved] = useState(false);
  const result = scenario(Math.max(0, waste), reduction);
  function download() {
    const text = `ปั้นคำหอม — สมมติฐานลดของเสีย\nช่วงข้อมูล: ${period}\nมูลค่าของเสียฐาน: ${money(waste)} บาท\nสมมติลดลง: ${reduction}%\nมูลค่าที่อาจหลีกเลี่ยง: ${money(result.avoided)} บาท\nมูลค่าคงเหลือ: ${money(result.remaining)} บาท\nเป็นการจำลองมูลค่าตามไฟล์ ไม่ใช่กำไรหรือต้นทุนที่ประหยัดได้จริง ไม่ได้ส่งคำสั่งไป ERP/POS\n`;
    const url = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
    const a = document.createElement("a"); a.href = url; a.download = "pankhamhom-scenario.txt"; a.click(); URL.revokeObjectURL(url); setSaved(true);
  }
  return <section className="pk-scenario">
    <div><span className="pk-tag"><FlaskConical size={14}/> WHAT-IF SCENARIO</span><h2>ถ้าลดของเสียได้อีกนิด<br/>จะเปลี่ยนอะไรได้บ้าง?</h2><p>ลองปรับสมมติฐาน แล้วนำไปตั้งเป้าหมาย pilot ร่วมกับทีมสาขา</p><label htmlFor="reduction">สมมติลดมูลค่าของเสีย <strong>{reduction}%</strong></label><input id="reduction" type="range" min="0" max="50" step="1" value={reduction} onChange={e => {setReduction(Number(e.target.value));setSaved(false);}}/><div className="pk-range-label"><span>0% · ฐานเดิม</span><span>50% · สมมติฐานสูง</span></div></div>
    <div className="pk-scenario-result" aria-live="polite"><span>มูลค่าของเสียที่อาจหลีกเลี่ยงได้</span><strong>฿{money(result.avoided)}</strong><span>ในช่วงข้อมูลที่เลือก · {period}</span><div className="pk-scenario-breakdown"><p>มูลค่าฐาน <b>฿{money(waste)}</b></p><p>คงเหลือตามสมมติฐาน <b>฿{money(result.remaining)}</b></p></div><button className="pk-button pk-button-solid" onClick={download}>{saved ? <Check size={16}/> : <Download size={16}/>} {saved ? "ดาวน์โหลดแล้ว" : "ดาวน์โหลดสมมติฐาน"}</button><small>คิดจากมูลค่าในไฟล์ ไม่ใช่กำไรที่รับประกัน<br/>ไม่มีการแก้ไขยอดสั่งหรือส่งคำสั่งไป ERP / POS</small></div>
  </section>;
}
