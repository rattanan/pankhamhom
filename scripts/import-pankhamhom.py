"""Read the supplied XLSX without executing formulas or external connections.

Only source tabs are imported. Monetary values use Decimal then integer satang.
The private, reproducible read model stays outside public/ and version control.
"""
import collections
import datetime as dt
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/Sale_Waste_2025.08.xlsx"
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def read_rows(archive, sheet, strings):
    with archive.open(f"xl/worksheets/sheet{sheet}.xml") as stream:
        for _, element in ET.iterparse(stream, events=["end"]):
            if element.tag != f"{{{NS['s']}}}row":
                continue
            row = {}
            for cell in element:
                value = cell.find("s:v", NS)
                if value is not None and value.text is not None:
                    row[''.join(filter(str.isalpha, cell.attrib["r"]))] = (
                        strings[int(value.text)] if cell.attrib.get("t") == "s" else value.text
                    )
                if cell.attrib.get("t") == "e":
                    raise ValueError(f"Source error in sheet {sheet}, cell {cell.attrib['r']}")
            if element.attrib["r"] != "1" and row:
                yield row
            element.clear()


def main():
    facts = {}
    products = {}
    stats = {}
    reasons = collections.Counter()
    units = collections.Counter()
    duplicates = {}
    totals = {}
    controls = {}
    source_periods = {}
    def fact(date, store, item):
        date = (dt.date(1899, 12, 30) + dt.timedelta(days=int(Decimal(date)))).isoformat()
        return facts.setdefault((date, store.strip(), item.strip()), [None] * 6)
    def amount(value):
        return int((Decimal(value) * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    def quantity(value):
        value = Decimal(value)
        return int(value) if value == value.to_integral_value() else float(value)
    with zipfile.ZipFile(SOURCE) as archive:
        strings = [''.join(x.itertext()) for x in ET.fromstring(archive.read("xl/sharedStrings.xml"))]
        for sheet, name in [(8, "SALE"), (9, "WASTE"), (7, "DO"), (6, "FORECAST")]:
            seen = collections.Counter()
            sheet_dates = set()
            count = 0
            source_total = [0, 0]
            for row in read_rows(archive, sheet, strings):
                if not all(key in row for key in ("A", "B", "C")):
                    total_column = "H" if name == "SALE" else "G" if name == "WASTE" else None
                    if total_column and set(row) == {total_column}:
                        controls[name] = amount(row[total_column])
                        continue
                    raise ValueError(f"Incomplete source record in {name}")
                count += 1
                if name in ("SALE", "WASTE"):
                    date, store, item = row["B"], row["A"], row["C"]
                else:
                    date, store, item = row["A"], row["B"], row["C"]
                products.setdefault(item, {"name": row.get("D", item), "category": item[:2]})
                record = fact(date, store, item)
                sheet_dates.add((dt.date(1899, 12, 30) + dt.timedelta(days=int(Decimal(date)))).isoformat())
                seen[(date, store, item)] += 1
                if name == "SALE":
                    products[item]["category"] = row.get("E", item[:2])
                    qty, satang = quantity(row["G"]), amount(row["H"])
                    record[0] = (record[0] or 0) + qty
                    record[1] = (record[1] or 0) + satang
                    source_total[0] += qty
                    source_total[1] += satang
                elif name == "WASTE":
                    qty, satang = quantity(row["E"]), amount(row["G"])
                    record[2] = (record[2] or 0) + qty
                    record[3] = (record[3] or 0) + satang
                    reasons[row.get("I", "UNSPECIFIED")] += satang
                    units[row.get("H", "UNSPECIFIED")] += 1
                    source_total[0] += qty
                    source_total[1] += satang
                else:
                    slot = 4 if name == "DO" else 5
                    qty = quantity(row["E"])
                    record[slot] = (record[slot] or 0) + qty
                    source_total[0] += qty
            stats[name] = count
            totals[name] = source_total
            duplicates[name] = sum(v - 1 for v in seen.values())
            source_periods[name] = [min(sheet_dates), max(sheet_dates)]
            if name in controls and controls[name] != source_total[1]:
                raise ValueError(f"{name} does not reconcile with workbook footer")
    rows = [[*key, *values] for key, values in sorted(facts.items())]
    dates = sorted({r[0] for r in rows})
    output = {
        "source": SOURCE.name,
        "sha256": hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
        "period": [dates[0], dates[-1]],
        "sheets": stats, "sourcePeriods": source_periods, "sourceTotals": totals, "controlTotalsSatang": controls, "duplicateKeys": duplicates,
        "reasons": dict(reasons), "wasteUnits": dict(units),
        "columns": ["date", "store", "item", "saleQty", "saleSatang", "wasteQty", "wasteSatang", "deliveryQty", "forecastQty"],
        "products": products, "rows": rows,
    }
    target = ROOT / ".data/pankhamhom.json"
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")))
    print(json.dumps({k: v for k, v in output.items() if k not in ("products", "rows")}, ensure_ascii=False, indent=2))
    print(f"{len(rows)} facts, {len(products)} products, {len({r[1] for r in rows})} stores")


if __name__ == "__main__":
    main()
