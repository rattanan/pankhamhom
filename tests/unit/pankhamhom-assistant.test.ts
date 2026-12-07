import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askPankhamhomAssistant } from "../../app/actions/pankhamhom-assistant";
import { auditAuth, currentPkhAccount } from "../../lib/pankhamhom/auth";
import { loadDataset } from "../../lib/pankhamhom/data";
import { buildWorkspaceContext } from "../../lib/pankhamhom/assistant";
import type { PkhAccount } from "../../lib/pankhamhom/access-policy";
import type { Dataset } from "../../lib/pankhamhom/model";

vi.mock("../../lib/pankhamhom/auth", () => ({ auditAuth: vi.fn(), currentPkhAccount: vi.fn() }));
vi.mock("../../lib/pankhamhom/data", () => ({ loadDataset: vi.fn() }));

const data: Dataset = {
  source: "fixture.xlsx",
  sha256: "a".repeat(64),
  period: ["2025-08-01", "2025-08-02"],
  sheets: {}, sourceTotals: {}, duplicateKeys: {}, reasons: {}, wasteUnits: {},
  products: {
    A: { name: "Bread", category: "SB" },
    B: { name: "Cake", category: "CK" },
    C: { name: "Unassigned branch only", category: "CK" },
  },
  rows: [
    ["2025-08-01", "01", "A", 1, 200_00, 1, 25_00, 3, 4],
    ["2025-08-02", "01", "B", 1, 100_00, 1, 10_00, null, null],
    ["2025-08-01", "02", "C", 1, 900_00, 1, 99_00, 5, 6],
  ],
};

const account: PkhAccount = {
  id: "fixture", name: "Test User", username: "test-user",
  passwordHash: "unused", version: "test-version-0001", active: true,
  permissions: ["analytics.read"], datasetSha256: data.sha256, branches: ["01"],
};

const fetchProvider = vi.fn<typeof fetch>();
let actor = 0;

beforeEach(() => {
  vi.mocked(currentPkhAccount).mockResolvedValue({ ...account, id: `fixture-${++actor}` });
  vi.mocked(loadDataset).mockReturnValue(data);
  vi.stubGlobal("fetch", fetchProvider);
  vi.stubEnv("OPENAI_API_URL", "https://provider.example.test/v1");
  vi.stubEnv("OPENAI_API_KEY", "fixture-key");
  vi.stubEnv("OPENAI_MODEL", "fixture-model");
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Pankhamhom workspace assistant", () => {
  it("uses the authorized filtered view and table rows as evidence", () => {
    const context = buildWorkspaceContext(data, account, {
      view: "products", start: "2025-08-01", end: "2025-08-01",
      category: "SB", q: "bread", item: "A",
    });
    expect(context).toMatchObject({
      view: "products",
      totals: { saleSatang: 200_00, wasteSatang: 25_00, wasteRate: "12.5%" },
      table: { page: 1, matches: 1, rows: [{ id: "A", name: "Bread" }] },
      selectedProduct: { id: "A", deliveryQuantity: 3, forecastQuantity: 4 },
    });
    const forged = buildWorkspaceContext(data, account, { view: "products", branch: "02", item: "C" });
    expect(JSON.stringify(forged)).not.toContain("Unassigned branch only");
    expect(forged).not.toHaveProperty("selectedProduct");
    expect(buildWorkspaceContext(data, account, { view: "connections" })).not.toHaveProperty("totals");
  });

  it("uses category and product drilldown rows from the authorized branch", () => {
    expect(buildWorkspaceContext(data, account, { view: "branches", branch: "01" })).toMatchObject({
      table: { matches: 2, rows: [{ id: "SB" }, { id: "CK" }] },
    });
    const detail = buildWorkspaceContext(data, account, { view: "branches", branch: "01", category: "CK", item: "B" });
    expect(detail).toMatchObject({ table: { matches: 1, rows: [{ id: "B" }] }, selectedProduct: { id: "B" } });
    const forged = buildWorkspaceContext(data, account, { view: "branches", branch: "02", category: "CK", item: "C" });
    expect(forged).not.toHaveProperty("selectedProduct");
    expect(JSON.stringify(forged)).not.toContain("Unassigned branch only");
  });

  it("rejects unauthenticated, out-of-scope, and invalid requests before provider calls", async () => {
    vi.mocked(currentPkhAccount).mockResolvedValueOnce(null);
    await expect(askPankhamhomAssistant({ view: "overview" }, "สรุป", [])).resolves.toEqual({ status: 401 });
    vi.mocked(currentPkhAccount).mockResolvedValueOnce({ ...account, datasetSha256: "b".repeat(64) });
    await expect(askPankhamhomAssistant({ view: "overview" }, "สรุป", [])).resolves.toEqual({ status: 403 });
    await expect(askPankhamhomAssistant({ view: "overview", pageContent: "invented" }, "สรุป", [])).resolves.toEqual({ status: 400 });
    await expect(askPankhamhomAssistant({ view: "overview" }, "token=fixture12345", [])).resolves.toEqual({ status: 400 });
    expect(fetchProvider).not.toHaveBeenCalled();
  });

  it("returns a provider answer and audits outcomes without prompt contents", async () => {
    fetchProvider.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "ยอดขาย 300 บาท" } }] }));
    await expect(askPankhamhomAssistant({ view: "overview" }, "ยอดขายเท่าไหร่", [])).resolves.toEqual({ answer: "ยอดขาย 300 บาท" });
    const body = JSON.parse(String(fetchProvider.mock.calls[0][1]?.body));
    expect(body.messages[0].content).toContain("ใช้ context เป็นหลักฐานเดียว");
    expect(body.messages[1].content).toContain('"saleSatang":30000');
    expect(body.messages[1].content).not.toContain("Test User");
    expect(auditAuth).toHaveBeenLastCalledWith(
      "ai.pankhamhom-page-assistant.ask", expect.stringMatching(/^fixture-/), "SUCCESS",
      expect.objectContaining({ correlationId: expect.any(String), model: "fixture-model", view: "overview" }),
    );
    expect(JSON.stringify(vi.mocked(auditAuth).mock.calls)).not.toContain("ยอดขาย");
    await expect(askPankhamhomAssistant({ view: "overview" }, "ถามซ้ำ", [])).resolves.toEqual({ status: 429 });
  });

  it("degrades safely on missing configuration and provider outage", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(askPankhamhomAssistant({ view: "overview" }, "สรุป", [])).resolves.toEqual({ status: 503 });
    expect(fetchProvider).not.toHaveBeenCalled();
    vi.stubEnv("OPENAI_API_KEY", "fixture-key");
    fetchProvider.mockResolvedValueOnce(new Response("internal details", { status: 502 }));
    await expect(askPankhamhomAssistant({ view: "overview" }, "สรุป", [])).resolves.toEqual({ status: 503 });
  });
});
