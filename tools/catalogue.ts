import { writeFileSync } from "node:fs";
import * as D from "../src/engine";
import { reviewChanges } from "./review";
D.validate();
const lines = [
  "# OpenTrace evidence catalogue",
  "",
  "The edition retrieved on " +
    D.retrieved +
    " contains " +
    D.sources.length +
    " evidence records. One record may describe a table, chapter or web page within a larger publication. Publication precision follows the source. Dates for undated material remain unspecified. Select a blue reference inside the application for the same metadata.",
  "",
  "## What the files contain",
  "",
  "| File | Contents |",
  "|---|---|",
  "| data/network.json | Reference chains, companies, process roles, selected material uses and evidence on design choices |",
  "| data/minerals.json | USGS 2025 country figures, 2023 and 2024, for ten minerals and two copper stages |",
  "| data/industry.json | Coffee, downstream industry series and importer-reported WITS trade by HS code |",
  "| data/environment.json | Published environmental studies and corporate assessments, with functional units and boundaries |",
  "",
  "## Series inventory",
  "",
  "| Identifier | Input | Stage | Periods | Unit | Named rows | Reference |",
  "|---|---|---|---|---|---:|---|",
];
for (const s of D.series)
  lines.push(
    "| " +
      [
        s.id,
        D.name(s.material),
        s.id === "chips" ? "Fab capacity" : s.stage,
        s.years.map((_, i) => D.period(s, i)).join(", "),
        s.unit,
        Object.keys(s.rows).length,
        s.source,
      ].join(" | ") +
      " |",
  );
lines.push(
  "",
  "## Reported trade",
  "",
  "Values describe imports by reporting partner. Each link retains the traded form, unit and reporting year.",
  "",
  "| Exporter | Importer | Form | Value | Unit | Period | Reference |",
  "|---|---|---|---:|---|---|---|",
);
for (const t of D.trade)
  lines.push(
    "| " +
      [
        D.country(t.from),
        D.country(t.to),
        t.note.split(". ")[0],
        D.num(t.value),
        t.unit,
        t.period,
        t.source,
      ].join(" | ") +
      " |",
  );
lines.push(
  "",
  "## Changes for source review",
  "",
  "This list flags consecutive named values that doubled or halved, including transitions to or from zero. Both periods must have a quantity. A flag prompts a check of units, estimate status and table footnotes. The published values remain unchanged.",
  "",
  "| Series | Economy | First period | Value | Next period | Value | Unit | Source |",
  "|---|---|---|---:|---|---:|---|---|",
);
for (const f of reviewChanges(D.series))
  lines.push(
    "| " +
      [
        f.series,
        f.country,
        f.from,
        D.num(f.a),
        f.to,
        D.num(f.b),
        f.unit,
        f.source,
      ].join(" | ") +
      " |",
  );
lines.push("", "## Reference register", "");
for (const x of D.sources)
  lines.push(
    "### " + x.id + " · " + x.publisher,
    "",
    "[" + x.title + "](" + x.url + ")",
    "",
    "Published " + x.date + " · Retrieved " + x.retrieved + " · " + x.kind,
    "",
    "**" + x.metric + "** · " + x.unit + " · " + x.period + " · " + x.scope,
    "",
    x.method,
    "",
    x.limitations,
    "",
  );
lines.push(
  "## Map and visual assets",
  "",
  "[Natural Earth](https://www.naturalearthdata.com/) country outlines are in the public domain. [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 provides the 110m TopoJSON. D3 computes the projection and most symbol anchors. Selected anchors are positioned manually within the relevant economy. The lines represent documented partners. They do not locate ports, routes, mines or facilities. Labels use ISO mappings and English region names.",
  "",
  "The six illustrations in data/products.png were generated as a single sprite sheet for this application. They do not identify the exact configurations assessed in any study. See THIRD_PARTY_NOTICES.txt for package and typeface notices.",
  "",
  "Original publishers retain their respective rights. The extracts are selected and transformed for research. For redistribution, consult the terms of each original publisher. IEA study findings are attributed by report in the register. Any analysis and transformation here is by OpenTrace.",
  "",
);
writeFileSync("DATA_SOURCES.md", lines.join("\n"));
