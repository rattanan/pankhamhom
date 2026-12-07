import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowDownRight, BarChart3, BookOpen, CalendarDays, CheckCheck, ChevronRight, CircleHelp, Database, FileSpreadsheet, Filter, FlaskConical, LayoutDashboard, Leaf, Link2, Package, PanelLeft, Search, ShieldCheck, ShoppingBag, Store, TriangleAlert, TrendingUp, Unplug, Wallet } from "lucide-react";
import { PageNumberNavigation } from "@/components/page-number-navigation";
import { SortableTableHeader } from "@/components/sortable-table-header";
import { type Aggregate, type Dataset, type Filters, type View, type TableKind, branchTableKind, categoryName, filterParams, linkFor, listRows, money, percent, shortMoney, summarize, wastePilots } from "@/lib/pankhamhom/model";
import { PrintButton, Scenario } from "./scenario";
import { WeeklyPlanner } from "./weekly-planner";
import { currentPlanningWeek, weeklyDemand } from "@/lib/pankhamhom/weekly-plan";
import { signOutPkh } from "@/app/sign-in/actions";
import { AiChatBalloon } from "@/components/ai-chat-balloon";
import { askPankhamhomAssistant } from "@/app/actions/pankhamhom-assistant";

const navigation = [
  {id:"overview", label:"ภาพรวมธุรกิจ", en:"Business overview", icon:LayoutDashboard},
  {id:"branches", label:"เจาะลึกสาขา", en:"Branch performance", icon:Store},
  {id:"products", label:"สินค้าและของเสีย", en:"Product intelligence", icon:Package},
  {id:"planning", label:"วางแผนลดของเสีย", en:"Weekly demand plan", icon:Leaf},
  {id:"connections", label:"ศูนย์ข้อมูล", en:"Data connections", icon:Database},
  {id:"proposal", label:"แนวทางและข้อเสนอ", en:"Our proposal", icon:BookOpen},
] as const;
const titles: Record<View, [string, string]> = {
  overview:["ภาพรวมธุรกิจ", "มองเห็นทุกยอดขาย เข้าใจทุกของเสีย"], branches:["เจาะลึกสาขา", "เริ่มจากสาขาที่มีโอกาสปรับปรุงมากที่สุด"],
  products:["สินค้าและของเสีย", "รู้ว่าสินค้าไหนขายดี สินค้าไหนควรทบทวน"], planning:["วางแผนลดของเสีย", "จำลองแผนส่งรายสัปดาห์ตามอายุสินค้าและยอดขายของแต่ละสาขา"],
  connections:["ศูนย์ข้อมูล", "เชื่อมความหมายของข้อมูล ก่อนเชื่อมระบบ"], proposal:["แนวทางและข้อเสนอ", "จากรายงานย้อนหลัง สู่การตัดสินใจหน้าร้าน"],
};
export function dateLabel(value: string) { return new Date(`${value}T00:00:00+07:00`).toLocaleDateString("th-TH", {day:"numeric", month:"short", year:"numeric", timeZone:"Asia/Bangkok"}); }

function Stat({ label, value, foot, icon: Icon, accent = false }: {label: string; value:string; foot:string; icon:typeof Wallet; accent?:boolean}) {
  return <article className={`pk-stat ${accent ? "pk-stat-accent" : ""}`}><div><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><p>{foot}</p></article>;
}
function DailyChart({ rows }: {rows: Aggregate[]}) {
  const max = Math.max(...rows.map(r => r.sale), 1);
  return <section className="pk-panel pk-trend"><header><div><h2>ยอดขายและของเสียรายวัน</h2><p>มูลค่าจากข้อมูลจริง · หน่วยบาท</p></div><span className="pk-legend"><i/>ยอดขาย <i/>ของเสีย</span></header><div className="pk-chart" role="img" aria-label="กราฟยอดขายและของเสียรายวัน"><div className="pk-chart-axis">{[1,.75,.5,.25,0].map(r => <span key={r}>{shortMoney(Math.round(max * r))}</span>)}</div><div className="pk-chart-plot"><div className="pk-grid-lines">{[1,2,3,4,5].map(v => <i key={v}/>)}</div><div className="pk-chart-bars">{rows.map(r => <div className="pk-chart-day" key={r.id}><div className="pk-bar-pair"><div className="pk-sale-bar" style={{height:`${Math.max(0,r.sale) / max * 100}%`}} tabIndex={0} aria-label={`${dateLabel(r.id)} ยอดขาย ${money(r.sale)} บาท`}><span>ยอดขาย ฿{money(r.sale)}</span></div><div className="pk-waste-bar" style={{height:`${Math.max(0,r.waste) / max * 100}%`}} tabIndex={0} aria-label={`${dateLabel(r.id)} ของเสีย ${money(r.waste)} บาท`}><span>ของเสีย ฿{money(r.waste)}</span></div></div><small>{Number(r.id.slice(-2))} ส.ค.{!r.saleRows&&<b className="pk-no-sale">ไม่มีข้อมูลขาย</b>}</small></div>)}</div></div></div><footer><CalendarDays size={14}/>วันที่ไม่มีรายการขายอาจเป็นข้อมูลไม่ครบ ไม่ได้หมายถึงยอดขายเป็นศูนย์</footer></section>;
}
function CategoryChart({rows, total, filters, available}: {rows:Aggregate[]; total:number; filters:Filters; available:boolean}) {
  const top = rows.slice(0,4);
  const colors = ["#255c47", "#74a58c", "#b4cbb5", "#d2b580"];
  let current = 0;
  const stops = top.map((r,i) => {const before=current; current+=total>0?r.waste/total*100:0;return `${colors[i]} ${before}% ${current}%`;});
  return <section className="pk-panel pk-categories"><header><div><h2>ของเสียมาจากหมวดไหน?</h2><p>สัดส่วนมูลค่าของเสียตามรหัสหมวดสินค้า</p></div><Package size={19}/></header><div className="pk-donut" style={{background:total>0?`conic-gradient(${[...stops, `#eceee7 ${current}% 100%`].join(",")})`:"#eceee7"}} role="img" aria-label={`ของเสียรวม ${money(total)} บาท`}><div><span>ของเสียรวม</span><strong>{available?`฿${shortMoney(total)}`:"ไม่มีข้อมูล"}</strong></div></div><div className="pk-category-list">{top.map((r,i) => <Link href={linkFor(filters,{category:r.id})} key={r.id}><i style={{background:colors[i]}}/><span>{r.name}</span><strong>{percent(total>0?r.waste/total*100:0)}</strong></Link>)}{rows.length>4&&<div><i style={{background:"#eceee7"}}/><span>หมวดอื่น ๆ</span><strong>{percent(Math.max(0,100-current))}</strong></div>}</div></section>;
}
const tableLabels = {
  branches: { title: "สาขาที่ควรเริ่มทบทวน", label: "สาขา", search: "ค้นหารหัสสาขา", placeholder: "เช่น 801", action: "ดูประเภทสินค้า" },
  categories: { title: "ของเสียตามประเภทสินค้า", label: "ประเภทสินค้า", search: "ค้นหารหัสหรือชื่อประเภทสินค้า", placeholder: "เช่น เบเกอรี่", action: "ดูสินค้าในประเภทนี้" },
  products: { title: "สินค้าที่ควรเริ่มทบทวน", label: "สินค้า", search: "ค้นหารหัสหรือชื่อสินค้า", placeholder: "รหัสหรือชื่อสินค้า", action: "ดูรายละเอียดสินค้า" },
};

function DataTable({rows, filters, kind}: { rows: Aggregate[]; filters: Filters; kind: TableKind }) {
  const result = listRows(rows, filters);
  const params = filterParams(filters);
  const labels = tableLabels[kind];
  const overviewBranches = kind === "branches" && filters.view === "overview";
  const detailLabel = overviewBranches ? "ดูรายละเอียดสาขา" : labels.action;
  const maxWaste = Math.max(1, ...rows.map(row => row.waste));

  function detailHref(id: string) {
    if (overviewBranches) return linkFor(filters, { branch: id, q: "" });
    if (kind === "branches") return `${linkFor(filters, { view: "branches", branch: id, q: "" })}#branch-drilldown`;
    if (kind === "categories") return `${linkFor(filters, { category: id, q: "" })}#branch-drilldown`;
    const view = filters.view === "branches" ? "branches" : "products";
    return `/?${new URLSearchParams({ ...params, view, ...(view === "branches" ? { page: String(result.page) } : {}), item: id })}#product-detail`;
  }

  return <section className="pk-panel pk-table-panel">
    <header><div><h2>{labels.title}</h2><p>ตรวจสอบสาเหตุกับทีมก่อนปรับแผนส่ง</p></div><span className="pk-pill">{result.total} {labels.label}</span></header>
    <form key={`${filters.view}-${filters.q}-${filters.branch}-${filters.category}`} className="pk-table-search" action="/">
      <Search size={17}/>
      <label className="pk-sr" htmlFor="pk-search">{labels.search}</label>
      <input id="pk-search" name="q" maxLength={100} defaultValue={filters.q} placeholder={labels.placeholder}/>
      {Object.entries(params).filter(([key]) => key !== "q").map(([key, value]) => <input type="hidden" name={key} value={value} key={key}/>)}
      <button className="pk-button" type="submit">ค้นหา</button>
      {filters.q && <Link className="pk-text-link" href={linkFor(filters, { q: "" })}>ล้างการค้นหา</Link>}
    </form>
    <div className="pk-table-scroll"><table className="pk-table">
      <thead><tr>
        {[["name", labels.label], ["sale", "ยอดขาย (บาท)"], ["waste", "ของเสีย (บาท)"], ["rate", "ของเสีย / ยอดขาย"]].map(([column, label]) =>
          <SortableTableHeader key={column} basePath="/" column={column} label={label} currentSort={filters.sort} currentOrder={filters.order} params={params}/>
        )}
        <th>มูลค่าเทียบรายการสูงสุด</th><th>รายละเอียด</th>
      </tr></thead>
      <tbody>{result.rows.map(row => <tr key={row.id}>
        <td><div className="pk-table-name">
          {kind === "branches" && <span className="pk-store-icon"><Store size={17}/></span>}
          {kind === "products" && <span className="pk-product-code">{row.id}</span>}
          <div><strong>{row.name}</strong>
            {kind === "branches" && <small>รหัส {row.id} · {row.saleRows} คู่วัน–สินค้าใน SALE</small>}
            {kind === "products" && <small>{categoryName(row.category)}</small>}
          </div>
        </div></td>
        <td>{row.saleRows ? money(row.sale) : "ไม่มีรายการ"}</td>
        <td className="pk-waste-number">{row.wasteRows ? money(row.waste) : "ไม่มีรายการ"}</td>
        <td><span className="pk-rate">{percent(row.rate)}</span></td>
        <td><div className="pk-mini-bar" aria-hidden="true"><i style={{width: `${Math.max(0, row.waste) / maxWaste * 100}%`, background: row.waste === maxWaste ? "#c49b59" : undefined}}/></div></td>
        <td><Link className="pk-detail-link" aria-label={`${detailLabel} ${row.name}`} href={detailHref(row.id)}>
          {detailLabel} <ChevronRight size={16} aria-hidden="true"/>
        </Link></td>
      </tr>)}
      {result.rows.length === 0 && <tr><td colSpan={6}><div className="pk-empty">
        <Search size={28}/><h3>ไม่พบรายการในมุมมองนี้</h3><p>ลองใช้คำค้นอื่น หรือรีเซ็ตตัวกรอง</p>
        <Link className="pk-button" href={filters.q ? linkFor(filters, { q: "" }) : `/?view=${filters.view}`}>รีเซ็ตตัวกรอง</Link>
      </div></td></tr>}</tbody>
    </table></div>
    <PageNumberNavigation ariaLabel={`หน้ารายการ${labels.label}`} basePath="/" params={params} page={result.page} total={result.total} totalPages={result.totalPages} itemCount={result.rows.length} unit={labels.label} previousLabel="ก่อนหน้า" nextLabel="ถัดไป"/>
  </section>;
}

export function Workspace({data, filters, item, accountName, fullSourceAccess}: {data:Dataset;filters:Filters;item?:string;accountName:string;fullSourceAccess:boolean}) {
  const summary = summarize(data, filters), t=summary.total;
  const branches=[...new Set(data.rows.map(r=>r[1]))].sort();
  const categories=[...new Set(Object.values(data.products).map(p=>p.category))].sort();
  const branchKind = branchTableKind(filters);
  const showProductDetail = filters.view === "products" || (filters.view === "branches" && branchKind === "products");
  const selectedItem = item && showProductDetail ? summary.products.find(product => product.id === item) : undefined;
  const period=`${dateLabel(filters.start)} – ${dateLabel(filters.end)}`;
  const wholePeriod=`${dateLabel(data.period[0])} – ${dateLabel(data.period[1])}`;
  const title=titles[filters.view];
  const weekly = filters.view === "planning" ? weeklyDemand(data, filters) : null;
  const pilots = filters.view === "planning" ? wastePilots(data, filters).filter(pilot => pilot.allAvoided > 0).slice(0, 12) : [];
  const chatQuery = { ...filterParams(filters), page: String(filters.page), ...(selectedItem ? { item: selectedItem.id } : {}) };
  const chat = <AiChatBalloon
    key={JSON.stringify(chatQuery)}
    pageLabel={title[0]}
    askAction={askPankhamhomAssistant.bind(null, chatQuery)}
    workspace={{
      name: "ปั้นคำหอม AI Assistant",
      welcome: `สวัสดีครับ ผมช่วยสรุปมุมมอง “${title[0]}” และตอบคำถามจากข้อมูลตามตัวกรองที่เลือกได้`,
      questions: ["สรุปข้อมูลหน้านี้", filters.view === "proposal" || filters.view === "connections" ? "มีอะไรที่ต้องยืนยันเพิ่มเติม" : "มีอะไรที่ควรติดตาม", "หน้านี้ใช้งานอย่างไร"],
    }}
  />;
  return <div className="pk-app"><a className="pk-skip" href="#pk-main">ข้ามไปเนื้อหา</a><aside className="pk-sidebar"><Link className="pk-brand" href="/"><Image src="/pankhamhom/logo.png" alt="ปั้นคำหอม PAN KHAM HOM" width={197} height={72} priority/></Link><div className="pk-workspace-label">BUSINESS WORKSPACE</div><nav aria-label="เมนูหลัก">{navigation.map(n=><Link key={n.id} href={linkFor(filters,{view:n.id,q:""})} className={filters.view===n.id?"is-active":""} aria-current={filters.view===n.id?"page":undefined}><n.icon size={19}/><span>{n.label}<small>{n.en}</small></span>{filters.view===n.id&&<i/>}</Link>)}</nav><div className="pk-sidebar-bottom"><div className="pk-pilot-note"><Leaf size={22}/><strong>ปั้นโอกาส ลดของเสีย</strong><p>ทุกการตัดสินใจ เริ่มต้นจาก<br/>ข้อมูลชุดเดียวกัน</p><Link href={linkFor(filters,{view:"proposal"})}>ทำความรู้จักโครงการ <ChevronRight size={14}/></Link></div><div className="pk-local-label"><ShieldCheck size={15}/> เดโมภายใน · ข้อมูลย้อนหลัง</div><a className="pk-help-link" href={linkFor(filters,{view:"connections"})}><CircleHelp size={17}/>ที่มาข้อมูลและข้อจำกัด</a></div></aside><div className="pk-main-wrap"><header className="pk-topbar"><span className="pk-breadcrumb"><PanelLeft size={18}/><span>ปั้นคำหอม</span><ChevronRight size={14}/><b>{title[0]}</b></span><div className="pk-topbar-right"><span className="pk-poc">POC WORKSPACE</span><span className="pk-user-name">{accountName}</span><form action={signOutPkh}><button className="pk-button" type="submit">ออกจากระบบ</button></form></div></header><main id="pk-main" className="pk-main"><div className="pk-page-title"><div><span className="pk-overline">PAN KHAM HOM INTELLIGENCE</span><h1>{title[0]}</h1><p>{title[1]}</p></div><Link className="pk-button" href={linkFor(filters,{view:filters.view==="proposal"?"overview":"proposal"})}>{filters.view==="proposal"?<LayoutDashboard size={16}/>:<BookOpen size={16}/>} {filters.view==="proposal"?"กลับสู่ภาพรวม":"ดูข้อเสนอโครงการ"}</Link></div>
  {!["proposal","connections"].includes(filters.view)&&<>{(filters.view === "overview" || filters.view === "products") && <section className="pk-hero"><div><span><Leaf size={16}/> FRESHER DECISIONS. LESS WASTE.</span><h2>ความสดใหม่ที่พอดี<br/><em>เริ่มที่ข้อมูลที่เข้าใจ</em></h2><p>เชื่อมยอดขาย ของเสีย และแผนส่งสินค้า<br/>เพื่อให้ทุกสาขาเติบโตอย่างมีคุณภาพ</p><Link href={linkFor(filters,{view:"planning"})}>สำรวจโอกาสลดของเสีย <ChevronRight size={16}/></Link></div><div className="pk-hero-photo"><Image src="/pankhamhom/banner.jpg" alt="ขนมไทย เค้ก และเบเกอรี่ปั้นคำหอม" fill sizes="(max-width: 760px) 100vw, 45vw" priority/></div><span className="pk-hero-caption">THAI DESSERT & BAKERY<br/><b>หอมความสุขในทุกคำ</b></span></section>}<form key={`${filters.view}-${filters.start}-${filters.end}-${filters.branch}-${filters.category}`} className="pk-filters" action="/"><input type="hidden" name="view" value={filters.view}/><div className="pk-filter-intro"><Filter size={18}/><strong>{filters.view === "planning" ? "เลือกสาขาและฐานยอดขาย" : "มุมมองข้อมูล"}</strong></div><label><span>ตั้งแต่วันที่</span><input type="date" name="start" defaultValue={filters.start} min={data.period[0]} max={data.period[1]}/></label><label><span>ถึงวันที่</span><input type="date" name="end" defaultValue={filters.end} min={data.period[0]} max={data.period[1]}/></label><label><span>สาขา</span><select name="branch" defaultValue={filters.branch}><option value="">{filters.view === "planning" ? "เลือกสาขาอัตโนมัติ" : `ทุกสาขา (${branches.length})`}</option>{branches.map(b=><option key={b} value={b}>สาขา {b}</option>)}</select></label><label><span>หมวดสินค้า</span><select name="category" defaultValue={filters.category}><option value="">{filters.view === "planning" ? "เลือกประเภทอัตโนมัติ" : "ทุกหมวดสินค้า"}</option>{categories.map(c=><option key={c} value={c}>{categoryName(c)}</option>)}</select></label><button className="pk-button pk-button-solid" type="submit">แสดงผล</button><Link className="pk-reset" href={`/?view=${filters.view}`} aria-label="รีเซ็ตตัวกรอง">รีเซ็ต</Link></form><div className="pk-coverage-note"><CalendarDays size={14}/><span>ยอดขายและของเสียมีวันที่ 1–7 ส.ค. 2568 · แผนส่งและ forecast มีถึง 8 ส.ค. 2568</span></div><div className="pk-data-caption"><span><FileSpreadsheet size={14}/>ข้อมูลจริง {period} · {summary.branches.length} สาขา · {summary.products.length} รหัสสินค้า</span><Link href={linkFor(filters,{view:"connections"})}>ตรวจที่มาข้อมูล <ChevronRight size={14}/></Link></div>{filters.view !== "planning" && <div className="pk-stats"><Stat label="ยอดขายรวม" value={t.saleRows?`฿${money(t.sale)}`:"ไม่มีข้อมูล"} foot="ยอด SaleAmt ตามไฟล์ต้นฉบับ" icon={Wallet}/><Stat label="มูลค่าของเสีย" value={t.wasteRows?`฿${money(t.waste)}`:"ไม่มีข้อมูล"} foot="มูลค่าตามไฟล์ · ยังไม่ใช่ต้นทุนจริง" icon={ShoppingBag}/><Stat label="ของเสียต่อยอดขาย" value={percent(t.rate)} foot="WasteAmt ÷ SaleAmt × 100" icon={ArrowDownRight} accent/><Stat label="สาขาในข้อมูลที่เลือก" value={`${summary.branches.length} สาขา`} foot={`จาก ${branches.length} รหัสสาขาที่มีในไฟล์`} icon={Store}/></div>}</>}
  {filters.view==="overview"&&<><div className="pk-chart-grid"><DailyChart rows={summary.daily}/><CategoryChart rows={summary.categories} total={t.waste} filters={filters} available={t.wasteRows>0}/></div><section className="pk-insight-strip"><span className="pk-insight-icon"><Activity size={20}/></span><div><strong>เริ่มทบทวนจากสาขาที่เสียสูง</strong><p>{summary.branches[0]?`สาขา ${summary.branches[0].id} มีมูลค่าของเสียสูงสุดในชุดที่เลือก ฿${money(summary.branches[0].waste)} ควรตรวจแผนส่งและสาเหตุร่วมกับหน้าร้าน`:"ไม่มีข้อมูลในตัวกรองที่เลือก"}</p></div><Link href={linkFor(filters,{view:"planning"})}>วางแผนทดลอง <ChevronRight size={16}/></Link></section><DataTable rows={filters.branch?summary.products:summary.branches} filters={filters} kind={filters.branch?"products":"branches"}/></>}
  {filters.view === "branches" && <div id="branch-drilldown" className="pk-drilldown">
    <nav aria-label="ระดับการเจาะข้อมูลสาขา">
      {filters.branch ? <Link href={`${linkFor(filters, { branch: "", category: "", q: "" })}#branch-drilldown`}>ทุกสาขา</Link> : <span aria-current="page">ทุกสาขา</span>}
      {filters.branch && <><ChevronRight size={15} aria-hidden="true"/>{filters.category
        ? <Link href={`${linkFor(filters, { category: "", q: "" })}#branch-drilldown`}>สาขา {filters.branch}</Link>
        : <span aria-current="page">สาขา {filters.branch}</span>}</>}
      {filters.branch && filters.category && <><ChevronRight size={15} aria-hidden="true"/><span aria-current="page">{categoryName(filters.category)}</span></>}
    </nav>
    <DataTable rows={summary[branchKind]} filters={filters} kind={branchKind}/>
  </div>}
  {filters.view==="products"&&<><div className="pk-inline-notice"><Package size={18}/><p>เปรียบเทียบด้วยมูลค่า ไม่รวมจำนวนสินค้าต่างหน่วยเข้าด้วยกัน ชื่อหมวดที่ยังไม่ได้ยืนยันจะแสดงเป็นรหัสเดิม</p></div><DataTable rows={summary.products} filters={filters} kind="products"/></>}
  {selectedItem&&<section id="product-detail" className="pk-panel pk-product-detail"><header><div><span className="pk-overline">PRODUCT DETAIL · {selectedItem.id}</span><h2>{selectedItem.name}</h2></div><Link className="pk-button" href={filters.view === "branches" ? `/?${new URLSearchParams({ ...filterParams(filters), page: String(filters.page) })}#branch-drilldown` : linkFor(filters,{})}>ปิดรายละเอียด</Link></header><div className="pk-stats"><Stat label="ยอดขาย" value={selectedItem.saleRows?`฿${money(selectedItem.sale)}`:"ไม่มีข้อมูล"} foot={period} icon={Wallet}/><Stat label="ของเสีย" value={selectedItem.wasteRows?`฿${money(selectedItem.waste)}`:"ไม่มีข้อมูล"} foot="มูลค่าตามไฟล์" icon={Package}/><Stat label="ของเสีย / ยอดขาย" value={percent(selectedItem.rate)} foot="คำนวณในช่วงข้อมูลเดียวกัน" icon={BarChart3}/><Stat label="จำนวนที่ส่ง / forecast" value={`${selectedItem.deliveryRows?selectedItem.delivery.toLocaleString("th-TH"):"ไม่มี"} / ${selectedItem.forecastRows?selectedItem.forecast.toLocaleString("th-TH"):"ไม่มี"}`} foot="ตามหน่วยต้นฉบับ · ต้องยืนยันหน่วยก่อนเทียบ" icon={TrendingUp}/></div></section>}
  {filters.view==="planning"&&<>
    {weekly ? <WeeklyPlanner key={JSON.stringify([filters.start, filters.end, weekly.branch, weekly.category])} data={weekly}
      filters={filters} initialWeek={currentPlanningWeek()}/> : <div className="pk-inline-notice"><CircleHelp size={18}/>
      <p>ไม่พบยอดขายที่ใช้สร้างแผนรายสัปดาห์สำหรับสาขาและประเภทที่เลือก ลองขยายช่วงย้อนหลังหรือเลือกกลุ่มอื่น</p>
    </div>}
    <details className="pk-weekly-history"><summary>ดูผลจำลองจากมูลค่าของเสียย้อนหลัง</summary>
    {pilots.length > 0 ? <Scenario key={JSON.stringify([filters.branch, filters.category, filters.start, filters.end])} pilots={pilots} filters={filters} period={period}/> : <div className="pk-inline-notice"><CircleHelp size={18}/><p>ยังไม่พบกลุ่มที่มีข้อมูลเข้าเกณฑ์อย่างน้อย 3 วันและมีมูลค่าของเสียสูงกว่าฐานอ้างอิง ลองขยายช่วงวันที่หรือเลือกสาขาและประเภทสินค้าอื่น</p></div>}
    </details><div className="pk-section-heading"><div><span className="pk-overline">A PRACTICAL NEXT STEP</span><h2>ทดลองให้เล็ก วัดผลให้ชัด</h2></div><span className="pk-pill">ข้อเสนอ pilot · ยังไม่ได้ดำเนินการ</span></div><div className="pk-action-grid">{[{icon:Search,title:"ตรวจรายการที่เสียสูง",text:"เลือกสินค้าและสาขาจากข้อมูลจริง ตรวจสาเหตุ TR07 / TR06 ร่วมกับผู้รับผิดชอบก่อนสรุป",link:"products",label:"ดูสินค้า"},{icon:Store,title:"ทบทวนแผนส่งรายสาขา",text:"เทียบยอดส่งและ forecast ระดับวัน–สาขา–สินค้า ขอข้อมูลคงเหลือ อายุสินค้า และเวลาขายเพิ่ม",link:"branches",label:"เลือกสาขา"},{icon:CheckCheck,title:"วัดผลหลังทีมอนุมัติ",text:"ทดลองกับสาขานำร่องและกลุ่มเปรียบเทียบ ติดตามของเสียควบคู่สินค้าขาดและยอดขาย",link:"proposal",label:"ดูแผน pilot"}].map(a=><article className="pk-panel pk-action-card" key={a.title}><a.icon size={24}/><h3>{a.title}</h3><p>{a.text}</p><Link href={linkFor(filters,{view:a.link as View})}>{a.label}<ChevronRight size={16}/></Link></article>)}</div><div className="pk-inline-notice"><FlaskConical size={18}/><p>ข้อมูลเพียง 8 วันยังไม่พอสร้าง forecast ที่น่าเชื่อถือ หรือคำนวณยอดสั่งที่เหมาะสม ต้องมีประวัติหลายรอบสัปดาห์และข้อมูลสต็อก / อายุสินค้า</p></div></>}
  {filters.view==="connections"&&(fullSourceAccess?<Connections data={data} branches={branches.length} period={wholePeriod}/>:<div className="pk-inline-notice"><ShieldCheck size={18}/><p>บัญชีนี้เห็นเฉพาะสาขาที่ได้รับสิทธิ์ รายละเอียดและยอดรวมไฟล์ต้นฉบับเปิดให้บัญชีที่ได้รับสิทธิ์ครบชุดข้อมูลเท่านั้น</p></div>)}
  {filters.view==="proposal"&&<Proposal/>}
  <footer className="pk-footer"><span>ปั้นคำหอม Intelligence <i/>ออกแบบเพื่อความสดใหม่ที่พอดี</span><span>Local POC · ข้อมูลย้อนหลัง ส.ค. 2568</span></footer></main></div>{chat}</div>;
}

function Connections({data,branches,period}: {data:Dataset;branches:number;period:string}) {
  return <><section className="pk-proposal-hero"><span className="pk-tag"><Database size={15}/> ONE SHARED VIEW</span><h2>ข้อมูลชุดเดียว<br/>ที่ทุกทีมตรวจสอบได้</h2><p>เดโมอ่านจากไฟล์ Excel ที่ได้รับ ยังไม่ได้เชื่อมต่อระบบจริง</p></section><div className="pk-action-grid">{[{name:"Microsoft ERP",icon:Database,state:"ยังไม่เชื่อมต่อ",text:"รอยืนยันผลิตภัณฑ์ รุ่น API และสิทธิ์เข้าถึง เพื่อรับข้อมูลสินค้า ต้นทุน สต็อก และใบส่ง"},{name:"POS หน้าร้าน",icon:ShoppingBag,state:"ยังไม่เชื่อมต่อ",text:"รอยืนยันผู้ให้บริการและ data contract เพื่อรับยอดขาย ยกเลิก คืนสินค้า และเวลารายการ"},{name:"Excel หน้าร้าน",icon:FileSpreadsheet,state:"อ่านไฟล์ตัวอย่างแล้ว",text:`${data.source} · ${period} · ${branches} รหัสสาขา`}].map(c=><article className="pk-panel pk-action-card" key={c.name}><c.icon size={27}/><h3>{c.name}</h3><span className="pk-pill">{c.state}</span><p>{c.text}</p></article>)}</div><section className="pk-panel pk-source-panel"><header><div><h2>หลักฐานจากไฟล์ต้นฉบับ</h2><p>ใช้เฉพาะแท็บข้อมูล ไม่รวมซ้ำกับ pivot หรือแท็บ Compare</p></div><ShieldCheck size={22}/></header><div className="pk-source-grid">{Object.entries(data.sheets).map(([name,count])=><div key={name}><FileSpreadsheet size={18}/><strong>{name}</strong><span>{count.toLocaleString("th-TH")} แถว</span><small>{data.sourcePeriods?.[name]?.map(dateLabel).join(" – ")}</small><small>{name==="SALE"?`ยอดขาย ฿${money(data.sourceTotals.SALE[1])}`:name==="WASTE"?`ของเสีย ฿${money(data.sourceTotals.WASTE[1])}`:"จำนวนตามหน่วยต้นฉบับ"}</small></div>)}</div><div className="pk-reconciled"><CheckCheck size={18}/>ยอดเงิน SALE และ WASTE ตรงกับแถวรวมในไฟล์ต้นฉบับ</div><details><summary>ดูวิธีคำนวณและ fingerprint ไฟล์</summary><p>จับคู่ด้วยวันที่ + รหัสสาขา + รหัสสินค้า แล้วรวมรายการในแท็บเดียวกัน ยอดเงินแปลงด้วย Decimal เป็นสตางค์ก่อนรวม ของเสีย / ยอดขาย = WasteAmt ÷ SaleAmt × 100 ถ้าไม่มียอดขาย จะแสดงว่าไม่มีฐานคำนวณ ไม่ใช้ค่าเฉลี่ยเปอร์เซ็นต์รายแถว</p><code>SHA-256: {data.sha256}</code></details></section><div className="pk-section-heading"><div><span className="pk-overline">DATA QUALITY</span><h2>สิ่งที่ต้องยืนยันก่อนเชื่อมระบบ</h2></div></div><div className="pk-quality-list">{[
    ["ขอบเขตข้อมูล",`ไฟล์มี ${branches} รหัสสาขา และวันที่ ${period} ไม่ใช่ข้อมูลครบประมาณ 400 สาขาตามบริบทธุรกิจ`],
    ["ข้อมูลต่างช่วงเวลา","ตรวจยอดและความครบถ้วนรายวันของแต่ละแหล่งก่อนเทียบ forecast กับยอดขาย วันที่ไม่มีรายการไม่ใช่หลักฐานว่าขายไม่ได้"],
    ["รหัสเหตุผล",`TR07: ฿${money(data.reasons.TR07??0)} · TR06: ฿${money(data.reasons.TR06??0)} ยังไม่มีคำอธิบายรหัสจากเจ้าของข้อมูล จึงไม่ตีความว่าเป็นสินค้าหมดอายุ`],
    ["หน่วยและมูลค่า",`พบหน่วย ${Object.keys(data.wasteUnits).length} รูปแบบ รวมการสะกดต่างกัน ยังไม่รวมจำนวนต่างหน่วย และยังไม่ถือ WasteAmt เป็นต้นทุนที่เสียจริง`],
    ["รายการหลายแถวต่อ key",`SALE มี ${data.duplicateKeys.SALE} แถวเพิ่มเติม และ WASTE มี ${data.duplicateKeys.WASTE} แถวเพิ่มเติมต่อวัน–สาขา–สินค้า รวมตามข้อมูลต้นฉบับโดยไม่ลบเป็น duplicate จนกว่าจะมี transaction ID`],
    ["ชื่อสาขาและรายการติดลบ","ยังไม่มี branch master หรือพิกัด และพบรายการติดลบที่ต้องตรวจสอบกับเอกสารปรับปรุง / คืนสินค้า คงค่าตามต้นฉบับไว้"],
  ].map(([title,text])=><article key={title}><TriangleAlert size={19}/><div><h3>{title}</h3><p>{text}</p></div><span className="pk-pill">รอยืนยัน</span></article>)}</div></>;
}

function Proposal() {
  return <><section className="pk-proposal-hero"><div className="pk-proposal-dessert"><Image src="/pankhamhom/desserts.png" alt="ลูกชุบปั้นคำหอม" width={230} height={320}/></div><span className="pk-tag"><Leaf size={15}/> PAN KHAM HOM · PROPOSAL CONCEPT</span><h2>ปั้นข้อมูลให้เป็นโอกาส<br/><em>ให้ความสดใหม่ เติบโตได้ทุกสาขา</em></h2><p>ศูนย์ตัดสินใจเรื่องยอดขาย ของเสีย และการเติมสินค้า<br/>สำหรับฝ่ายบริหาร โรงงาน ทีมจัดส่ง และทีมหน้าร้าน</p><PrintButton/></section><div className="pk-proposal-intro"><div><span className="pk-overline">THE OPPORTUNITY</span><h2>เริ่มจากของเสีย<br/>แล้วเชื่อมการทำงานทั้งวงจร</h2></div><p>รายงานช่วยบอกสิ่งที่เกิดขึ้น ส่วนการลดของเสียต้องเชื่อมข้อมูลกับผู้รับผิดชอบและผลการทดลอง ข้อเสนอคือพื้นที่ทำงานร่วมกันที่เจาะถึงสาขา–สินค้า ตรวจคุณภาพข้อมูล เสนอทางเลือกให้ทีมยืนยัน และติดตามผลหลังปรับแผน</p></div><div className="pk-action-grid">{[{icon:BarChart3,title:"เห็นปัญหาที่ตรวจสอบได้",text:"ยอดขายและของเสียมีนิยามเดียวกัน เจาะกลับถึงวัน สาขา และสินค้า พร้อมรู้ว่าข้อมูลขาดตรงไหน"},{icon:Leaf,title:"ตัดสินใจให้พอดีกับสาขา",text:"ทบทวนยอดส่งตามการขายจริง สต็อก และอายุสินค้า มีคนอนุมัติทุกครั้งก่อนนำไปใช้"},{icon:Link2,title:"เชื่อมระบบที่มีอยู่",text:"เริ่มรับข้อมูล ERP, POS และ Excel ผ่าน staging / validation / reconciliation แล้วค่อยเพิ่ม adapter ตามความพร้อม"}].map(c=><article className="pk-panel pk-action-card" key={c.title}><c.icon size={24}/><h3>{c.title}</h3><p>{c.text}</p></article>)}</div><div className="pk-section-heading"><div><span className="pk-overline">DELIVERY ROADMAP</span><h2>พิสูจน์คุณค่าก่อนขยายผล</h2></div><span className="pk-pill">กรอบเวลาเสนอ · ขึ้นกับความพร้อมข้อมูล</span></div><div className="pk-roadmap">{[
    ["ค้นหาความจริงร่วมกัน","ประมาณ 1–2 สัปดาห์","ยืนยัน KPI, mapping สาขา–สินค้า–หน่วย และแหล่งข้อมูล เลือกสาขานำร่องและกลุ่มเปรียบเทียบ","ส่งมอบ data dictionary + baseline ที่ฝ่ายธุรกิจรับรอง"],
    ["POC ที่ใช้งานกับข้อมูลจริง","ประมาณ 2–3 สัปดาห์","นำเข้าประวัติหลายสัปดาห์ แสดงแนวโน้มและรายการที่ควรทบทวน พร้อมตรวจยอดและคุณภาพข้อมูล","ส่งมอบ dashboard + รายการโอกาส + สมมติฐาน pilot"],
    ["ทดลองการตัดสินใจหน้าร้าน","ประมาณ 4–6 สัปดาห์","ทีมยืนยันการปรับแผนรายสาขา ติดตามของเสีย สินค้าขาด ยอดขาย และภาระงาน เทียบ baseline / กลุ่มควบคุม","ส่งมอบผล pilot + หลักฐานผลกระทบ + ข้อเสนอขยาย"],
    ["เชื่อมต่อและขยายสาขา","หลัง pilot ผ่านเกณฑ์","เพิ่ม adapter, สิทธิ์ระดับสาขา, audit, monitoring และงานนำเข้าเบื้องหลัง รองรับข้อมูลประมาณ 400 สาขา","ส่งมอบ production readiness + rollout เป็นกลุ่ม"],
  ].map(([title,time,text,deliverable],i)=><article key={title}><span className="pk-roadmap-dot">{i+1}</span><div><span>{time}</span><h3>{title}</h3><p>{text}</p><strong><CheckCheck size={15}/>{deliverable}</strong></div></article>)}</div><section className="pk-panel pk-success"><div><span className="pk-overline">MEASURING SUCCESS</span><h2>วัดของเสีย พร้อมรักษายอดขาย</h2><p>กำหนดเกณฑ์ร่วมกับลูกค้าก่อนเริ่ม pilot โดยคุมผลของวันหยุด โปรโมชัน และความต่างของสาขา</p></div><div><p><Leaf size={18}/><span>ของเสียลดลง <small>เทียบสาขากลุ่มทดลองกับ baseline และกลุ่มเปรียบเทียบ</small></span></p><p><ShoppingBag size={18}/><span>ยอดขายและสินค้าขาดอยู่ในเกณฑ์ <small>ป้องกันการลดของเสียด้วยการส่งสินค้าน้อยเกินไป</small></span></p><p><ShieldCheck size={18}/><span>ข้อมูลตรวจยอดได้และทีมใช้จริง <small>วัดความครบถ้วน ความทันเวลา และเวลาที่ใช้รวมรายงาน</small></span></p></div></section><section className="pk-panel pk-compare"><header><div><h2>ทางเลือกสำหรับการลงทุน</h2><p>เลือกตามระดับการเชื่อมระบบและขั้นตอนตัดสินใจที่ต้องการ</p></div></header><div className="pk-action-grid"><article><BarChart3 size={22}/><h3>ปรับ BI เดิม</h3><p>เหมาะเมื่อทีมต้องการรายงานเป็นหลัก ต่อยอดโมเดลและคุณภาพข้อมูล โดยประเมิน license และข้อจำกัด integration เพิ่ม</p></article><article><Link2 size={22}/><h3>BI + พื้นที่ปฏิบัติงาน</h3><p>ใช้ BI วิเคราะห์ต่อ แล้วเพิ่มการทบทวนแผน อนุมัติ และติดตามผลในแอป เหมาะกับการเริ่ม pilot</p><span className="pk-pill">แนวทางเสนอให้เริ่ม</span></article><article><Unplug size={22}/><h3>แอปเฉพาะธุรกิจเต็มรูปแบบ</h3><p>ควบคุม workflow และการเชื่อมต่อได้มากขึ้น ต้องลงทุนด้านการดูแลระบบ สิทธิ์ ความปลอดภัย และทีมสนับสนุน</p></article></div></section><div className="pk-inline-notice"><CircleHelp size={20}/><p>ขอบเขตนี้เป็นข้อเสนอแนวคิด ยังไม่ใช่ใบเสนอราคาหรือคำรับรองผล ต้องทราบรุ่น ERP, ผู้ให้บริการ POS, data access, นิยามต้นทุน และผู้รับผิดชอบก่อนประเมินราคาและกำหนดส่งมอบ</p></div><div className="pk-proposal-source"><a href="https://www.pankhamhom.com/" target="_blank" rel="noreferrer">อัตลักษณ์ โลโก้ และภาพ: เว็บไซต์ปั้นคำหอม</a><span>Prototype FineReport ที่ให้มาเปิดไม่ได้ ณ วันที่ตรวจ 28 พ.ย. 2569 จึงยังไม่ได้ประเมินฟังก์ชันภายใน</span></div></>;
}
