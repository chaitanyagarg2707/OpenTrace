import { jsPDF } from "jspdf";
import * as D from "./engine";
import { View, pageNames } from "./storage";
declare const __REPORT__: string;
export function download(file: string, content: string | Blob, type: string) {
  const url = URL.createObjectURL(
    typeof content === "string" ? new Blob([content], { type }) : content,
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
type Line = {
  section: string;
  label: string;
  value: string;
  unit: string;
  period: string;
  source: string;
};
export function reportData(v: View, investigationTitle?: string) {
  const generated = new Date().toISOString().slice(0, 10);
  const snapshot = D.retrieved;
  const rows: Line[] = [];
  const add = (
    section: string,
    label: string,
    value: string | number,
    unit = "",
    period = "",
    source = "",
  ) =>
    rows.push({ section, label, value: String(value), unit, period, source });
  const sim = v.page === "simulator" && v.ran ? D.simulate(v.scenario) : null;
  const m = v.page === "resources" ? D.getSeries(v.sid).material : "";
  const c = v.page === "country" ? v.cc : "";
  const prods =
    v.page === "compare"
      ? v.compare.map(D.prod)
      : m
        ? D.dependent(m)
        : D.products.filter((p) => !v.p || p.id === v.p);
  const fits = (id: string) => prods.some((p) => D.inProduct(p.id, id));
  const map = v.page === "map" ? D.mapped(v.p, v.map) : null;
  const data = D.series.filter(
    (s) =>
      (m ? s.material === m : fits(s.material)) &&
      (!c || s.rows[c]) &&
      (!map || map.nodes.some((n) => "seriesId" in n && n.seriesId === s.id)),
  );
  const links = map
    ? map.links
    : D.trade.filter(
        (t) =>
          (m ? m === t.material : fits(t.material)) &&
          (!c || [t.to, t.from].includes(c)),
      );
  const f = v.page === "environment" ? v.filters : undefined;
  const indicators = D.indicators.filter(
    (i) =>
      prods.some((p) => p.id === i.product) &&
      (!m || i.material === m) &&
      (!c || i.countries?.includes(c)) &&
      (!f?.impact || i.material === f.impact) &&
      (!f?.region || i.countries?.includes(f.region)) &&
      (!f?.stage || i.stage === f.stage),
  );
  const title =
    pageNames[v.page] +
    " · " +
    (c
      ? D.country(c)
      : m
        ? D.name(m)
        : prods.length === 6
          ? "All products"
          : prods.map((p) => p.name).join(" vs "));
  const ranked = data
      .map((s) => {
        const index = s.years.findIndex((y) => String(y) === v.filters?.year);
        return v.page === "resources" && s.id === v.sid && index >= 0
          ? D.stats(s, index)
          : D.stats(s);
      })
      .filter(
        (a) =>
          v.page !== "risk" ||
          !v.filters?.band ||
          (a.usable ? a.band : "Uncertain") === v.filters.band,
      )
      .sort(D.byConcentration),
    top = ranked.find((a) => a.usable);
  add("Executive summary", "Report", title);
  if (investigationTitle)
    add("Executive summary", "Investigation title", investigationTitle);
  add(
    "Executive summary",
    "Dates",
    "Evidence snapshot " + snapshot + " · Generated " + generated + " (UTC)",
  );
  if (v.page === "resources") {
    const selected = ranked.find((a) => a.s.id === v.sid)!;
    add(
      "Executive summary",
      "Selected series",
      D.seriesName(selected.s),
      "",
      D.period(selected.s, selected.index),
      selected.s.source,
    );
  }
  if (v.page === "risk" && v.filters?.band)
    add(
      "Executive summary",
      "Matrix filter",
      v.filters.band +
        " · only the risk rows use this filter. Other sections show the selected product scope.",
    );
  if (v.page === "environment")
    add(
      "Executive summary",
      "Study filters",
      [
        f?.impact ? D.name(f.impact) : "All inputs",
        f?.stage || "All stages",
        f?.region ? D.country(f.region) : "All geographies",
      ].join(" · "),
    );
  if (v.page === "products" && v.filters?.trace)
    for (const path of D.paths(v.filters.trace, v.p))
      add("Executive summary", "Selected path", path.map(D.name).join(" → "));
  add(
    "Executive summary",
    "Coverage",
    prods.length +
      " reference chain" +
      (prods.length === 1 ? "" : "s") +
      ", " +
      data.length +
      " quantified series and " +
      links.length +
      " trade observations. Figures describe selected stages and reporting periods.",
  );
  if (top)
    add(
      "Executive summary",
      "Highest concentration",
      D.seriesName(top.s) +
        " · " +
        D.scoreText(top) +
        "/100. " +
        D.country(top.leader.cc) +
        " accounts for " +
        D.pct(top.leader.share) +
        " of its reference base.",
      "",
      D.period(top.s, top.index),
      top.s.source,
    );
  if (sim) {
    const x = v.scenario;
    add(
      "Scenario",
      "Hypothetical shock",
      x.type +
        " · " +
        D.country(x.cc) +
        " · " +
        sim.scope +
        " · " +
        sim.severity +
        "% reduction over " +
        x.days +
        " days, " +
        x.buffer +
        " days of buffer.",
      "",
      "",
      sim.source,
    );
    add(
      "Scenario",
      "Baseline",
      sim.baselineValue,
      sim.baselineUnit +
        " · " +
        (sim.baselineEstimated ? "estimate" : "reported") +
        " · " +
        D.pct(sim.share) +
        " of " +
        D.num(sim.baselineTotal) +
        " " +
        sim.baselineUnit,
      sim.baselinePeriod,
      sim.source,
    );
    add(
      "Scenario",
      "Uncovered days",
      sim.uncovered,
      "days",
      sim.baselinePeriod,
      sim.source,
    );
    add("Scenario", "Direct process links", sim.direct.map(D.name).join(", "));
    add(
      "Scenario",
      "Immediate exposure",
      D.num(sim.acute, 4),
      "% of reference base",
      sim.baselinePeriod,
      sim.source,
    );
    add(
      "Scenario",
      "Annual equivalent",
      D.num(sim.annual, 4),
      "% after buffer",
      sim.baselinePeriod,
      sim.source,
    );
    add(
      "Scenario",
      "Exposure model",
      "Baseline share × severity × max(0, duration minus buffer) / 365. Uniform rate, no replacement and full restoration after the event. Trade shocks apply to one reported bilateral flow. No downstream output forecast.",
    );
    if (sim.link)
      add(
        "Scenario",
        "Bilateral amount exposed",
        D.num(sim.quantity!, 3),
        sim.link.unit,
        sim.link.period,
        sim.link.source,
      );
    add(
      "Scenario",
      "Potential alternatives",
      sim.alternatives.map(D.country).join(", ") || "Insufficient data",
    );
    add(
      "Scenario",
      "Downstream products",
      sim.downstream.map(D.name).join(", "),
    );
    for (const path of sim.paths)
      add("Scenario", "Dependency path", path.map(D.name).join(" → "));
  }
  add(
    "Scope and method",
    "Evidence",
    "Reference graphs join technology examples to country statistics. No company purchase or shipping route is inferred. Trade and production are separate.",
  );
  if (map) add("Scope and method", "Map filters", JSON.stringify(v.map));
  add(
    "Scope and method",
    "Geographic screening",
    "HHI = sum of squared percent shares. The score is HHI / 100, weighted 100% to geography. Bounds disperse or pool unresolved share. Denominator is the larger of named sum and published total. Over 20% missing suppresses the score.",
  );
  for (const p of prods) {
    add("Supply chain structure", p.name, p.boundary, "", "", p.source);
    add(
      "Supply chain structure",
      p.name + " inputs",
      D.materialList(p.id)
        .map((x) => x.name)
        .join(", "),
    );
    add(
      "Supply chain structure",
      p.name + " risk",
      p.concern + " " + p.gap,
      "",
      "",
      p.source,
    );
    if (v.page === "compare") {
      const a = D.ranking(p.id).find((x) => x.usable);
      add(
        "Supply chain structure",
        p.name + " coverage",
        D.resourceList(p.id).length +
          " resources · " +
          D.countriesFor(p.id).length +
          " economies · " +
          D.evidence(p.id).length +
          " evidence records",
      );
      if (a)
        add(
          "Supply chain structure",
          p.name + " highest concentration",
          D.seriesName(a.s) + " · " + D.scoreText(a) + " / 100",
          "",
          D.period(a.s),
          a.s.source,
        );
    }
  }
  if (v.page === "compare")
    add(
      "Supply chain structure",
      "Common inputs",
      D.materials
        .filter((m) => v.compare.every((id) => D.inProduct(id, m.id)))
        .map((m) => m.name)
        .join(", ") || "No shared inputs in the reference graph.",
    );
  if (v.page === "products" && v.filters?.graphStage)
    add(
      "Supply chain structure",
      "Graph filter",
      v.filters.graphStage + " inputs selected. Full graph retained below.",
    );
  for (const [a, b, source, role] of D.edges.filter(
    ([a, b]) => fits(b) && (!m || D.traverse(m).includes(a)),
  ))
    add(
      "Dependency links",
      D.name(a) + " → " + D.name(b),
      role,
      "",
      "",
      source,
    );
  for (const r of D.roles.filter(
    (r) =>
      fits(r[1]) &&
      (!c || r[0] === c) &&
      (!map || map.nodes.some((n) => n.label === r[3] && n.cc === r[0])),
  ))
    add("Geographic examples", D.country(r[0]), r[3], "", "", r[4]);
  for (const a of ranked) {
    const s = a.s;
    add(
      "Risk analysis",
      D.seriesName(s) + " · bounds",
      "Unassigned " +
        D.pct(a.residual) +
        " · " +
        (a.usable
          ? "HHI " + D.num(a.low, 2) + " to " + D.num(a.high, 2)
          : "Score withheld above 20% unresolved") +
        " · reference base " +
        D.num(a.base) +
        " " +
        s.unit,
      "",
      D.period(s, a.index),
      s.source,
    );
    add(
      "Risk analysis",
      D.seriesName(s),
      D.scoreText(a) +
        (a.usable ? " / 100 · " + a.band : "") +
        " · " +
        D.country(a.leader.cc) +
        " " +
        D.pct(a.leader.share) +
        " · " +
        s.note,
      "",
      D.period(s, a.index),
      s.source,
    );
  }
  for (const i of indicators) {
    add(
      "Environmental evidence",
      D.name(i.product) + " · " + i.metric,
      i.value,
      i.unit +
        " " +
        i.basis +
        " · " +
        i.stage +
        " · " +
        D.source(i.source).kind +
        " · " +
        i.scope +
        " · " +
        i.boundary +
        " " +
        i.note,
      i.period,
      i.source,
    );
    for (const part of D.aggregateParts(i))
      add(
        "Environmental evidence",
        part.label,
        D.num(part.value, 2),
        i.unit + " · derived from " + part.percent + "% of published total",
        i.period,
        i.source,
      );
  }
  if (!indicators.length)
    add(
      "Environmental evidence",
      "Coverage",
      "No matching quantitative study in the selected scope.",
    );
  for (const t of links)
    add(
      "Reported trade",
      D.country(t.from) +
        " → " +
        D.country(t.to) +
        " · " +
        D.tradeName(t.material),
      t.value,
      t.unit + " · " + t.note,
      t.period,
      t.source,
    );
  for (const s of data)
    for (const [j, y] of s.years.entries()) {
      const a = D.stats(s, j);
      for (const r of a.rows.filter(
        (r) => (!c || r.cc === c) && (!map || !v.map.cc || v.map.cc === r.cc),
      ))
        add(
          "Country observations",
          D.seriesName(s) + " · " + D.country(r.cc),
          r.v,
          s.unit +
            " · " +
            D.pct(r.share) +
            " of base" +
            (r.estimated ? " · est." : ""),
          D.period(s, j),
          s.source,
        );
    }
  add(
    "Assumptions and limits",
    "Interpretation",
    "Periods and units differ. No global loss, supplier allocation or full product footprint is estimated. Alternative locations have no verified spare capacity. Environmental values are case-specific.",
  );
  const sources = D.sources.filter((s) => rows.some((r) => r.source === s.id));
  for (const s of sources)
    add(
      "References",
      s.id + " · " + s.publisher,
      s.title + " (" + s.date + "). " + s.url,
      "Accessed " + s.retrieved,
      s.period,
    );
  const selection = {
    page: v.page,
    ...(v.page === "compare" ? { compare: v.compare } : { p: v.p }),
    ...(v.page === "simulator" ? { scenario: v.scenario, ran: v.ran } : {}),
    ...(v.page === "country" ? { cc: v.cc } : {}),
    ...(v.page === "resources" ? { sid: v.sid } : {}),
    ...(v.page === "map" ? { map: v.map } : {}),
    ...(v.filters ? { filters: v.filters } : {}),
  };
  return { title, generated, snapshot, rows, sources, selection };
}
export function csv(data: ReturnType<typeof reportData>) {
  const esc = (s: string) =>
    '"' +
    (/^([\t\r\n]|\s*[=+@-])/.test(s) ? "'" : "") +
    s.replaceAll('"', '""') +
    '"';
  return (
    "\uFEFF" +
    [Object.keys(data.rows[0]), ...data.rows.map((x) => Object.values(x))]
      .map((row) => row.map(esc).join(","))
      .join("\r\n")
  );
}
function pdf(data: ReturnType<typeof reportData>) {
  const doc = new jsPDF({
    unit: "pt",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });
  doc.addFileToVFS("OpenSans.ttf", __REPORT__);
  doc.addFont("OpenSans.ttf", "OpenSans", "normal");
  doc.setFont("OpenSans");
  const font = doc.getFont().metadata as {
    characterToGlyph?: (n: number) => number;
  };
  const plain = (s: string) =>
    Array.from(
      s
        .replaceAll("₂", "2")
        .replaceAll("→", " to ")
        .replaceAll("≈", "~")
        .replace(/\s+/gu, " "),
      (ch) => {
        const point = ch.codePointAt(0)!;
        return point > 65535 || font.characterToGlyph?.(point) === 0
          ? "[U+" + point.toString(16).toUpperCase() + "]"
          : ch;
      },
    ).join("");
  let y = 0,
    n = 0,
    section = "";
  const page = () => {
    if (n) doc.addPage();
    n++;
    doc.setFillColor("#102338").rect(0, 0, 596, 54, "F");
    doc.setTextColor("#53ead0").setFontSize(16).text("OpenTrace", 38, 33);
    doc
      .setTextColor("#d2deeb")
      .setFontSize(9)
      .text("SUPPLY CHAIN INTELLIGENCE", 556, 32, { align: "right" });
    doc
      .setTextColor("#405671")
      .setFontSize(9)
      .text("OpenTrace    /    Evidence snapshot " + D.retrieved, 38, 815)
      .text(String(n), 555, 815, { align: "right" });
    y = 81;
  };
  page();
  const title = doc.setFontSize(19).splitTextToSize(plain(data.title), 518);
  doc.setTextColor("#112942").text(title, 38, y + 7);
  y += title.length * 25 + 8;
  for (const row of data.rows) {
    const { label, value, unit, period, source } = row;
    const body = [value, unit, period, source ? "[" + source + "]" : ""]
      .filter(Boolean)
      .join("  ·  ");
    const left: string[] = doc
        .setFontSize(9)
        .splitTextToSize(plain(label), 156),
      right: string[] = doc.setFontSize(9).splitTextToSize(plain(body), 344);
    const height = Math.max(left.length, right.length) * 12 + 13;
    if (y + height + 30 > 792) {
      page();
      section = "";
    }
    if (row.section !== section) {
      section = row.section;
      doc.setFillColor("#def3f1").rect(36, y - 8, 524, 24, "F");
      doc
        .setFontSize(11)
        .setTextColor("#07625e")
        .text(section, 42, y + 8);
      y += 32;
    }
    doc
      .setFontSize(9)
      .setTextColor("#0d4d61")
      .text(left, 40, y, { lineHeightFactor: 1.3 })
      .setTextColor("#253850")
      .text(right, 209, y, { lineHeightFactor: 1.3 });
    if (section === "References") {
      const ref = data.sources.find((s) => label.startsWith(s.id + " ·"));
      if (ref) doc.link(208, y - 10, 345, height, { url: ref.url });
    }
    y += height;
    doc.setDrawColor("#dce4ee").line(38, y - 13, 556, y - 13);
  }
  doc.setProperties({ title: data.title, author: "OpenTrace" });
  return doc.output("blob");
}
export function exportReport(
  v: View,
  format: string,
  investigationTitle?: string,
) {
  const data = reportData(v, investigationTitle),
    file = "OpenTrace-" + v.page + "." + format;
  if (format === "pdf") download(file, pdf(data), "application/pdf");
  if (format === "json")
    download(file, JSON.stringify(data, null, 2), "application/json");
  if (format === "csv") download(file, csv(data), "text/csv;charset=utf-8");
}
