import { Workspace } from "@/components/pankhamhom/workspace";
import { loadDataset } from "@/lib/pankhamhom/data";
import { parseFilters, type Query } from "@/lib/pankhamhom/model";
import { requirePkhAccount } from "@/lib/pankhamhom/auth";
import { scopeDataset } from "@/lib/pankhamhom/access-policy";

export const dynamic = "force-dynamic";

export default async function Home({searchParams}: {searchParams: Promise<Query>}) {
  const account=await requirePkhAccount();
  const raw=loadDataset();
  const data=raw?scopeDataset(raw,account):null;
  if(raw&&!data)return <main className="pk-setup"><h1>ไม่มีสิทธิ์เข้าถึงชุดข้อมูลนี้</h1><p>กรุณาติดต่อผู้ดูแลบัญชีทดสอบ</p></main>;
  if (!data) return <main className="pk-setup"><h1>ปั้นคำหอม Intelligence</h1><p>ยังไม่ได้เตรียมข้อมูลตัวอย่าง กรุณารันคำสั่งจากโฟลเดอร์โครงการ แล้วเริ่ม server ใหม่</p><code>npm run data:pankhamhom</code><p>ไฟล์ต้นฉบับ: data/Sale_Waste_2025.08.xlsx</p></main>;
  const query = await searchParams;
  return <Workspace data={data} filters={parseFilters(query,data)} item={typeof query.item==="string"?query.item.slice(0,100):undefined} accountName={account.name} fullSourceAccess={new Set(data.rows.map(r=>r[1])).size===new Set(raw!.rows.map(r=>r[1])).size}/>;
}
