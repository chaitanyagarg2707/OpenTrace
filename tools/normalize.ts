import iso from "i18n-iso-countries/codes.json";
import en from "i18n-iso-countries/langs/en.json";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getSeries, stats, country, Series } from "../src/engine";
const aliases: Record<string, string> = {
  "congo (kinshasa)": "CD",
  "congo, dem. rep.": "CD",
  "korea, republic of": "KR",
  "korea, rep.": "KR",
  "viet nam": "VN",
  burma: "MM",
  turkey: "TR",
  "taiwan, china": "TW",
};
for (const [alpha, beta, numeric] of iso) {
  const official =
    (en.countries as Record<string, string | string[]>)[alpha] || [];
  for (const n of [alpha, beta, numeric, country(alpha), ...[official].flat()])
    aliases[n.toLowerCase()] = alpha;
}
export function region(label: string) {
  const key = label.trim().toLowerCase();
  if (!Object.hasOwn(aliases, key))
    throw Error("Unmapped reporting economy " + label);
  return aliases[key];
}
export function normalize(input: string) {
  const lines = input.trimEnd().split(/\r?\n/);
  if (lines.shift() !== "series\tyear\tcountry\tvalue\tunit")
    throw Error(
      "Expected series, year, country, value, unit separated by tabs",
    );
  const tables = new Map<string, Series>(),
    seen = new Set<string>();
  for (const line of lines) {
    const cells = line.split("\t").map((x) => x.trim());
    const [id, year, location, raw, unit] = cells;
    const s = getSeries(id),
      i = s?.years.indexOf(Number(year));
    if (!s || !/^\d{4}$/.test(year) || i < 0 || cells.length !== 5)
      throw Error(
        "Register a source, series and period before importing " + line,
      );
    if (!tables.has(id))
      tables.set(id, { ...s, rows: {}, totals: s.years.map(() => NaN) });
    const result = tables.get(id)!;
    const cc = location === "WORLD" ? "WORLD" : region(location);
    const key = [id, year, cc].join("|");
    if (seen.has(key)) throw Error("Duplicate " + key);
    seen.add(key);
    const factor =
      unit === s.unit
        ? 1
        : unit === "kt" + s.unit.slice(1) && s.unit.startsWith("t ")
          ? 1000
          : unit === "kg" + s.unit.slice(1) && s.unit.startsWith("t ")
            ? 0.001
            : unit === "60 kg bags" && id === "beans"
              ? 0.001
              : NaN;
    if (!Number.isFinite(factor))
      throw Error("Unit incompatible with " + s.unit);
    const missing = ["", "NA", "W", "—"].includes(raw);
    if (!missing && !/^\d+(?:\.\d+)?$/.test(raw))
      throw Error("Invalid quantity " + line);
    const value = missing ? null : Number(raw) * factor;
    if (
      value !== null &&
      (!Number.isFinite(value) || value < 0 || (s.unit === "%" && value > 100))
    )
      throw Error("Invalid quantity " + line);
    if (cc === "WORLD") {
      if (value == null || value <= 0) throw Error("Missing positive total");
      result.totals[i] = value;
    } else (result.rows[cc] ??= s.years.map(() => null))[i] = value;
  }
  for (const t of tables.values())
    t.years.forEach((_, i) => {
      if (
        !Number.isFinite(t.totals[i]) ||
        (t.unit === "%" && t.totals[i] !== 100) ||
        stats(t, i).base / t.totals[i] >= 1.03
      )
        throw Error("Missing or inconsistent world total for " + t.id);
    });
  if (!tables.size) throw Error("Empty input");
  return [...tables.values()];
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw Error("Provide input.tsv and a new output.json");
  writeFileSync(
    output,
    JSON.stringify(normalize(readFileSync(input, "utf8")), null, 2) + "\n",
    { flag: "wx" },
  );
}
