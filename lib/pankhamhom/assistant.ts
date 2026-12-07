import { z } from "zod";
import { scopeDataset, type PkhAccount } from "./access-policy";
import { branchTableKind, listRows, parseFilters, percent, summarize, views, type Aggregate, type Dataset, type Query } from "./model";
import { AiOutputValidationError, buildIsolatedPrompt, validateAiInput } from "../ai/safety-policy";
import type { OpenAiCompatibleClient } from "../ai/openai-compatible-client";

export const WORKSPACE_ASSISTANT_PROMPT_VERSION = "pankhamhom-page-assistant.v1";

const guidance = {
  overview: "ภาพรวมยอดขาย ของเสีย แนวโน้มรายวัน และหมวดที่มีมูลค่าของเสียสูง",
  branches: "ค้นจากรหัสสาขา แล้วเลือกสาขาเพื่อดูของเสียตามประเภทสินค้า เลือกประเภทเพื่อดูรายสินค้า",
  products: "ตารางสินค้า ค้นจากรหัส ชื่อ หรือหมวด และเปิดดูรายละเอียดสินค้า",
  planning: "วางแผนส่งรายสัปดาห์โดยเลือกสาขา ประเภทสินค้า และ SKU แล้วปรับอายุขายเมื่อรับเข้า รอบส่ง และสต็อกเผื่อ แบบจำลองใช้ยอดขายวันเดียวกันในสัปดาห์เป็นฐาน และเทียบยอดส่ง หมดอายุ และความต้องการที่เติมไม่ทัน ผลการจำลองตามตัวเลือกในเบราว์เซอร์ไม่ได้ส่งมาใน context",
  connections: "ข้อมูลย้อนหลังจาก Excel ยังไม่ได้เชื่อม ERP หรือ POS รายละเอียดต้นฉบับจำกัดตามสิทธิ์",
  proposal: "ข้อเสนอเริ่มจากนำร่อง เปรียบเทียบกับ baseline และกลุ่มเปรียบเทียบ วัดของเสียควบคู่ยอดขายและสินค้าขาด",
};

export const assistantRequest = z.strictObject({
  query: z.strictObject({
    view: z.enum(views),
    start: z.string().max(10).optional(),
    end: z.string().max(10).optional(),
    branch: z.string().max(100).optional(),
    category: z.string().max(100).optional(),
    q: z.string().max(100).optional(),
    sort: z.string().max(12).optional(),
    order: z.enum(["asc", "desc"]).optional(),
    page: z.string().max(5).optional(),
    item: z.string().max(100).optional(),
  }),
  question: z.string().trim().min(1).max(1_000),
  conversation: z.array(z.strictObject({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(3_000),
  })).max(8),
});

function metrics(row: Aggregate) {
  return {
    id: row.id,
    name: row.name,
    saleSatang: row.saleRows ? row.sale : null,
    wasteSatang: row.wasteRows ? row.waste : null,
    wasteRate: row.saleRows && row.wasteRows ? percent(row.rate) : null,
  };
}

function tableMetrics(row: Aggregate) {
  return {
    ...metrics(row),
    ...(row.category ? { category: row.category } : {}),
    deliveryQuantity: row.deliveryRows ? row.delivery : null,
    forecastQuantity: row.forecastRows ? row.forecast : null,
  };
}

export function buildWorkspaceContext(data: Dataset, account: PkhAccount, query: Query) {
  const scoped = scopeDataset(data, account);
  if (!scoped) return null;

  const filters = parseFilters(query, scoped);
  const { view, start, end, branch, category } = filters;
  const currentView = { view, guidance: guidance[view] };
  if (view === "connections" || view === "proposal") return currentView;

  const summary = summarize(scoped, filters);
  const context = {
    ...currentView,
    filters: { start, end, branch, category },
    totals: metrics(summary.total),
    factCount: summary.facts,
  };
  if (view === "overview") {
    return { ...context, daily: summary.daily.slice(0, 8).map(metrics), topWasteCategories: summary.categories.slice(0, 4).map(metrics) };
  }
  if (view === "planning") return context;

  const kind = view === "branches" ? branchTableKind(filters) : "products";
  const table = listRows(summary[kind], filters);
  const selected = kind === "products" ? summary.products.find((row) => row.id === query.item) : undefined;
  return {
    ...context,
    table: { page: table.page, matches: table.total, rows: table.rows.map(tableMetrics) },
    ...(selected ? { selectedProduct: tableMetrics(selected) } : {}),
  };
}

export async function answerWorkspaceQuestion(
  client: Pick<OpenAiCompatibleClient, "createChatCompletion">,
  input: { question: string; conversation: z.infer<typeof assistantRequest>["conversation"]; context: NonNullable<ReturnType<typeof buildWorkspaceContext>> },
) {
  const capability = "pankhamhom-page-assistant";
  const fields = ["question", "conversation", "context"];
  const validatedInput = validateAiInput({
    capability,
    policy: { capability, allowedFields: fields, requiredFields: fields, maxCharacters: 32_000 },
    input,
    authorizedFields: new Set(fields),
  });

  const completion = await client.createChatCompletion(buildIsolatedPrompt({
    systemInstruction: [
      "คุณคือ AI Assistant ของปั้นคำหอม Intelligence ตอบคำถามในฟิลด์ question เป็นภาษาไทยที่กระชับ",
      "ใช้ context เป็นหลักฐานเดียว ใช้ conversation เพื่อทำความเข้าใจคำถามต่อเนื่องเท่านั้น ห้ามอ้างตัวเลขหรือคำกล่าวอ้างจากประวัติแชต",
      "saleSatang และ wasteSatang เป็นสตางค์ ให้แสดงคำตอบเป็นบาท ค่า null คือไม่มีข้อมูลหรือไม่มีฐานคำนวณ ไม่ใช่ศูนย์",
      "จำนวนส่งและ forecast ใช้หน่วยตามต้นฉบับ ต้องยืนยันหน่วยก่อนเปรียบเทียบหรือรวมข้ามสินค้า",
      "ข้อมูลเป็นรายงานย้อนหลังของมุมมองและตัวกรองที่ระบุ หากหลักฐานไม่พอให้บอกว่าไม่พบข้อมูล ห้ามเดาตัวเลขหรือฟันธงสาเหตุ",
      "ตอบเป็นข้อความธรรมดา ช่วยอ่านข้อมูลและอธิบายวิธีใช้เท่านั้น ห้ามอ้างว่าสามารถแก้ข้อมูล อนุมัติ หรือเชื่อมระบบได้",
    ].join("\n"),
    validatedInput,
  }));
  const answer = completion.content.trim();
  if (!answer || answer.length > 6_000) throw new AiOutputValidationError();
  return answer;
}
