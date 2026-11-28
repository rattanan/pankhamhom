import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Dataset } from "./model";

let cached: Dataset | undefined;
export function loadDataset(): Dataset | null {
  if (cached) return cached;
  try {
    cached = JSON.parse(readFileSync(join(process.cwd(), ".data/pankhamhom.json"), "utf8")) as Dataset;
    return cached;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
