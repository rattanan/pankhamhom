import { z } from "zod";
import type { Dataset } from "./model";

export const accountSchema = z.object({
  id:z.string().min(1), username:z.string().min(1).max(120), name:z.string().min(1).max(120),
  passwordHash:z.string().regex(/^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/), version:z.string().min(16), active:z.boolean(),
  permissions:z.array(z.string()), datasetSha256:z.string().regex(/^[a-f0-9]{64}$/), branches:z.array(z.string()).max(1000),
});
export const accountsSchema = z.array(accountSchema).max(100);
export type PkhAccount = z.infer<typeof accountSchema>;
export function scopeDataset(data:Dataset,account:PkhAccount):Dataset|null {
  if (!account.active || !account.permissions.includes("analytics.read") || account.datasetSha256!==data.sha256) return null;
  const allowed=new Set(account.branches);
  const rows=data.rows.filter(r=>allowed.has(r[1]));
  const items=new Set(rows.map(r=>r[2]));
  const fullAccess=new Set(rows.map(r=>r[1])).size===new Set(data.rows.map(r=>r[1])).size;
  // Global source controls must not leak a wider scope to restricted users.
  return {...data,...(!fullAccess?{sheets:{},sourceTotals:{},duplicateKeys:{},reasons:{},wasteUnits:{}}:{}),rows,products:Object.fromEntries(Object.entries(data.products).filter(([id])=>items.has(id)))};
}
