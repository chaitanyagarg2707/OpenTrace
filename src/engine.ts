import network from "../data/network.json";
import minerals from "../data/minerals.json";
import industry from "../data/industry.json";
import environment from "../data/environment.json";
import iso from "i18n-iso-countries/codes.json";

export type Series = {
  id: string;
  material: string;
  stage: string;
  source: string;
  unit: string;
  years: number[];
  estimated: boolean[];
  totals: number[];
  rows: Record<string, (number | null)[]>;
  note: string;
  estimated2023?: string[];
};
export type Indicator = {
  id: string;
  product: string;
  material?: string;
  source: string;
  metric: string;
  value: number;
  unit: string;
  basis: string;
  scope: string;
  period: string;
  stage: string;
  boundary: string;
  note: string;
  parts?: Record<string, number>;
  countries?: string[];
};
export const retrieved = "2026-12-19";
export const { products, edges, components, roles, companies } = network;
export const materials = network.materials.map(
  ([id, name, use, impact, alternative, source]) => ({
    id,
    name,
    use,
    impact,
    alternative,
    source,
  }),
);
export const series: Series[] = [
  ...minerals.series,
  ...industry.series,
] as unknown as Series[];
export const trade = industry.trade;
export const indicators: Indicator[] = environment.indicators;
export const sources = [
  ...network.sources,
  ...minerals.sources,
  ...industry.sources,
  ...environment.sources,
].map((x) => ({ unit: "Qualitative", retrieved, ...x }));
export const source = (id: string) => sources.find((x) => x.id === id)!;
export const getSeries = (id: string) => series.find((x) => x.id === id)!;
export const prod = (id: string) => products.find((x) => x.id === id)!;
export const mat = (id: string) => materials.find((x) => x.id === id)!;
export const labels: Record<string, string> = Object.fromEntries(
  [...materials, ...products]
    .map((x) => [x.id, x.name])
    .concat(components.map(([id, n]) => [id, n])),
);
export const name = (id: string) => labels[id] || id;
const english = new Intl.DisplayNames(["en"], { type: "region" });
export const tradeName = (id: string) =>
  id === "chips" ? "Integrated circuits" : name(id);
export const country = (c: string) =>
  (
    ({
      CD: "DR Congo",
      KR: "South Korea",
      TW: "Taiwan",
      US: "United States",
      TR: "Türkiye",
      CI: "Côte d’Ivoire",
      LA: "Laos",
    }) as Record<string, string>
  )[c] ||
  english.of(c) ||
  c;
export const codes = Object.fromEntries(iso.map((row) => [row[2], row[0]]));
export const unique = <T>(a: T[]) => Array.from(new Set(a));
export const num = (x: number, precision = 3) =>
  x.toLocaleString("en-US", { maximumFractionDigits: precision });
export const pct = (x: number) =>
  x > 0 && x < 0.05 ? "<0.1%" : num(x, 1) + "%";
export const period = (s: Series, i = s.years.length - 1) =>
  s.id === "beans"
    ? s.years[i] + "/" + String(s.years[i] + 1).slice(-2)
    : String(s.years[i]);
export const seriesName = (s: Series) =>
  name(s.material) + " · " + (s.id === "chips" ? "Capacity" : s.stage);
export function traverse(id: string, backward = false) {
  const seen = new Set([id]);
  for (const node of seen)
    for (const [a, b] of edges)
      if ((backward ? b : a) === node) seen.add(backward ? a : b);
  return [...seen];
}
export function paths(
  start: string,
  end: string,
  path: string[] = [],
): string[][] {
  if (path.includes(start)) return [];
  const p = [...path, start];
  return start === end
    ? [p]
    : edges.filter((e) => e[0] === start).flatMap((e) => paths(e[1], end, p));
}
export const upstream = (p: string) =>
  p ? traverse(p, true) : Object.keys(labels);
export const dependent = (m: string) =>
  products.filter((p) => upstream(p.id).includes(m));
export const inProduct = (p: string, m: string) =>
  !p || upstream(p).includes(m);
export const forProduct = (p: string) =>
  series.filter((s) => inProduct(p, s.material));
export const forMaterial = (m: string) =>
  series.filter((s) => s.material === m);
export const materialList = (p: string) =>
  materials.filter((m) => inProduct(p, m.id));
export const resourceList = (p: string) =>
  materialList(p).filter((m) => !["cells", "chips"].includes(m.id));
export const countriesFor = (p: string) =>
  unique([
    ...forProduct(p).flatMap((s) =>
      Object.entries(s.rows)
        .filter(([, v]) => Number(v.at(-1)) > 0)
        .map(([c]) => c),
    ),
    ...roles.filter((r) => inProduct(p, r[1])).map((r) => r[0]),
    ...trade
      .filter((t) => inProduct(p, t.material))
      .flatMap((t) => [t.from, t.to]),
  ]).sort((a, b) => country(a).localeCompare(country(b)));
export const countries = countriesFor("");
export function evidence(p = "", m = "", c = "") {
  const fits = (n: string) => inProduct(p, n) && (!m || m === n);
  const refs = [
    ...series
      .filter((s) => fits(s.material) && (!c || s.rows[c]))
      .map((s) => s.source),
    ...trade
      .filter((t) => fits(t.material) && (!c || [t.from, t.to].includes(c)))
      .map((t) => t.source),
    ...indicators
      .filter(
        (i) =>
          (!p || p === i.product) &&
          (!m || m === i.material) &&
          (!c || i.countries?.includes(c)),
      )
      .map((i) => i.source),
    ...roles.filter(([cc, n]) => fits(n) && (!c || cc === c)).map((r) => r[4]),
    ...(!c
      ? [
          ...edges
            .filter(([a, b]) => inProduct(p, b) && (fits(a) || fits(b)))
            .map((e) => e[2]),
          ...materials.filter((x) => fits(x.id)).map((x) => x.source),
          ...companies.filter((x) => fits(x[1])).map((x) => x[3]),
          ...products.filter((x) => fits(x.id)).map((x) => x.source),
        ]
      : []),
  ];
  return sources.filter((x) => refs.includes(x.id));
}
export function stats(s: Series, index = s.years.length - 1) {
  const reported = s.totals[index];
  const values = Object.entries(s.rows).flatMap(([cc, values]) => {
    const v = values[index];
    return v == null ? [] : [{ cc, v }];
  });
  if (
    !Number.isFinite(reported) ||
    reported <= 0 ||
    values.some((x) => !Number.isFinite(x.v) || x.v < 0)
  )
    throw Error("Invalid totals or quantities: " + s.id);
  const sum = values.reduce((a, b) => a + b.v, 0);
  const base = Math.max(reported, sum);
  if (!Number.isFinite(base) || base <= 0 || !values.length)
    throw Error("Missing denominator or observations: " + s.id);
  const rows = values
    .map((x) => ({
      ...x,
      share: (x.v / base) * 100,
      estimated:
        s.estimated[index] ||
        !!(s.years[index] === 2023 && s.estimated2023?.includes(x.cc)),
    }))
    .sort((a, b) => b.v - a.v);
  const residual = Math.max(0, 100 - (100 * sum) / base);
  const low = rows.reduce((a, b) => a + b.share ** 2, 0),
    high = Math.min(10000, low + residual ** 2);
  const usable = residual <= 20 + 1e-10;
  const band = !usable
    ? "Uncertain"
    : low >= 5000
      ? "High"
      : high < 2500
        ? "Lower"
        : low >= 2500 && high < 5000
          ? "Moderate"
          : "Uncertain";
  return {
    s,
    index,
    reported,
    base,
    rows,
    leader: rows[0],
    residual,
    low,
    high,
    score: usable ? low / 100 : null,
    band,
    usable,
  };
}
export type Stat = ReturnType<typeof stats>;
export const byConcentration = (a: Stat, b: Stat) =>
  Number(b.usable) - Number(a.usable) ||
  b.low - a.low ||
  a.s.id.localeCompare(b.s.id, "en");
export const ranking = (p: string) =>
  forProduct(p)
    .map((s) => stats(s))
    .sort(byConcentration);
export const scoreText = (a: Stat) =>
  a.usable
    ? unique([a.low, a.high].map((n) => num(n / 100, 1))).join("–")
    : "Insufficient data";
export function rankCountries(p: string) {
  const data = ranking(p);
  return countriesFor(p)
    .map((cc) => {
      const contributions = data
        .flatMap((a) =>
          a.rows
            .filter((r) => r.cc === cc && r.v > 0)
            .map((r) => ({ ...r, s: a.s })),
        )
        .sort((a, b) => b.share - a.share);
      return {
        cc,
        contributions,
        count: contributions.length,
        leads: data.filter((a) => a.leader.cc === cc).length,
      };
    })
    .sort((a, b) => b.count - a.count || b.leads - a.leads);
}
export function phase(node: string) {
  return (
    components.find((c) => c[0] === node)?.[2] ||
    forMaterial(node)[0]?.stage ||
    (node === "coffee" ? "Distribution" : "Assembly")
  );
}
export const orderNodes = (p: string) => {
  const nodes = upstream(p);
  const depth = (n: string): number =>
    1 + Math.max(0, ...edges.filter((x) => x[1] === n).map((x) => depth(x[0])));
  return nodes.sort((a, b) => depth(a) - depth(b));
};
export const scenarioTypes = [
  "Output reduction",
  "Temporary shutdown",
  "Import restriction",
] as const;
export type Scenario = {
  product: string;
  target: string;
  cc: string;
  type: (typeof scenarioTypes)[number];
  severity: number;
  days: number;
  buffer: number;
};
export function defaultScenario(product = "ev"): Scenario {
  const s =
    forProduct(product).find((s) => s.id === "cobalt") ||
    forProduct(product)[0];
  return {
    product,
    target: s.id,
    cc: stats(s).leader.cc,
    type: "Output reduction",
    severity: 50,
    days: 90,
    buffer: 0,
  };
}
export function simulate(x: Scenario) {
  const { product, cc, type, target, days, buffer } = x;
  if (
    !prod(product) ||
    typeof cc !== "string" ||
    typeof target !== "string" ||
    !scenarioTypes.includes(type) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365 ||
    !Number.isInteger(buffer) ||
    buffer < 0 ||
    buffer > 365 ||
    !Number.isInteger(x.severity) ||
    x.severity < 0 ||
    x.severity > 100
  )
    throw Error("Invalid scenario inputs");
  const link =
    type === "Import restriction"
      ? trade.find((t) => t.id === target && t.from === cc)
      : undefined;
  const s = getSeries(target);
  if (
    type === "Import restriction"
      ? !link
      : !s || !(Number(s.rows[cc]?.at(-1)) > 0)
  )
    throw Error("Missing baseline");
  const material = link?.material || s.material;
  if (!inProduct(product, material)) throw Error("Unrelated product");
  const a = link ? null : stats(s);
  const share = link ? 100 : a!.rows.find((r) => r.cc === cc)!.share;
  const severity = type === "Temporary shutdown" ? 100 : x.severity;
  const acute = (share * severity) / 100;
  const uncovered = Math.max(0, days - buffer);
  const annual = (acute * uncovered) / 365;
  const alternatives = link
    ? trade
        .filter((t) => t.source === link.source && t.from !== cc)
        .map((t) => t.from)
    : a!.rows.filter((r) => r.cc !== cc && r.v > 0).map((r) => r.cc);
  return {
    material,
    cc,
    share,
    severity,
    acute,
    annual,
    uncovered,
    alternatives,
    unit: link?.unit,
    quantity: link ? (link.value * annual) / 100 : undefined,
    baselineStage: link ? "Trade" : s.id === "chips" ? "Fab capacity" : s.stage,
    baselineTotal: link?.value ?? a!.base,
    baselinePeriod: link?.period || period(s),
    baselineUnit: link?.unit || s.unit,
    baselineValue: link?.value ?? a!.rows.find((r) => r.cc === cc)!.v,
    baselineEstimated: link
      ? false
      : a!.rows.find((r) => r.cc === cc)!.estimated,
    residual: a?.residual ?? null,
    scope: link
      ? country(link.from) +
        " to " +
        country(link.to) +
        " · " +
        link.period +
        " reported flow"
      : seriesName(s) + " · " + period(s),
    source: link?.source || s.source,
    paths: paths(material, product),
    downstream: dependent(material).map((p) => p.id),
    direct: edges
      .filter((e) => e[0] === material && inProduct(product, e[1]))
      .map((e) => e[1]),
    link,
  };
}
export function aggregateParts(i: Indicator) {
  if (!i.parts) return [];
  const entries = Object.entries(i.parts);
  if (
    Math.abs(entries.reduce((n, [, v]) => n + v, 0) - 100) > 0.1 ||
    !Number.isFinite(i.value) ||
    i.value < 0 ||
    entries.some(
      ([k, v]) => !k.trim() || !Number.isFinite(v) || v < 0 || v > 100,
    )
  )
    throw Error("Incompatible breakdown");
  return entries.map(([label, percent]) => ({
    label,
    percent,
    value: (i.value * percent) / 100,
  }));
}
export const layers = ["Network", "Production", "Trade"];
export type MapState = {
  material: string;
  stage: string;
  cc: string;
  band: string;
  coverage: string;
  layer: string;
  zoom: number;
  dx: number;
  dy: number;
};
export const initialMap: MapState = {
  material: "",
  stage: "",
  cc: "",
  band: "",
  coverage: "",
  layer: "Network",
  zoom: 1,
  dx: 0,
  dy: 0,
};
export function mapped(p: string, f: MapState) {
  const matches = (m: string, stage: string) =>
    inProduct(p, m) &&
    (!f.material || m === f.material) &&
    (!f.stage || stage === f.stage);
  const observations = ranking(p)
    .filter(
      (a) =>
        matches(a.s.material, a.s.stage) &&
        (!f.band || (a.usable ? a.band : "Uncertain") === f.band) &&
        f.layer !== "Trade" &&
        f.coverage !== "Context",
    )
    .flatMap((a) =>
      a.rows
        .filter((r) => r.v > 0 && (!f.cc || r.cc === f.cc))
        .map((r) => ({
          cc: r.cc,
          stage: a.s.stage,
          label:
            (a.s.id === "chips" ? "Wafer capacity" : name(a.s.material)) +
            " " +
            pct(r.share) +
            " · " +
            period(a.s) +
            (r.estimated ? " est." : ""),
          seriesId: a.s.id,
          weight: r.share,
          source: a.s.source,
        })),
    );
  const qualitative =
    f.layer !== "Trade" && !f.band && f.coverage !== "Numeric"
      ? roles
          .filter(
            ([cc, m, stage]) => matches(m, stage) && (!f.cc || f.cc === cc),
          )
          .map(([cc, , stage, label, source]) => ({
            cc,
            stage,
            label,
            weight: 0,
            source,
          }))
      : [];
  const links =
    f.layer !== "Production" && !f.band && f.coverage !== "Context"
      ? trade.filter(
          (t) =>
            matches(t.material, "Trade") &&
            (!f.cc || [t.to, t.from].includes(f.cc)),
        )
      : [];
  const nodes = [
    ...observations,
    ...qualitative,
    ...links.flatMap((t) =>
      [t.from, t.to].map((cc) => ({
        cc,
        stage: "Trade",
        label:
          tradeName(t.material) +
          " " +
          (cc === t.from ? "to " + country(t.to) : "from " + country(t.from)),
        weight: 0,
        source: t.source,
      })),
    ),
  ];
  return { links, nodes, codes: unique(nodes.map((n) => n.cc)) };
}
export function graphEdges(product: string, stage = "") {
  const nodes = new Set(upstream(product));
  return edges.filter(
    ([a, b]) => nodes.has(b) && (!stage || phase(a) === stage),
  );
}
const environmentalUnits: Record<string, string[]> = {
  "env-apple": ["kg CO₂e", "%"],
  "env-icct": ["kg CO₂e", "g CO₂e", "kWh"],
  "env-lithium": ["m³"],
  "env-pvps": ["g CO₂e", "year", "kWh"],
  "env-tsmc": ["L", "kWh", "%"],
  "env-coffee": ["kg CO₂e"],
  "env-water": ["m³"],
  "env-land": ["m²"],
};
export function calendarDate(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
export function validate() {
  const check = (ok: unknown, why: string) => {
    if (!ok) throw Error("Dataset validation: " + why);
  };
  const codes2 = new Set(Object.values(codes));
  const nonempty = (s: string) => typeof s === "string" && !!s.trim();
  const nodes = [
    ...products.map((x) => x.id),
    ...materials.map((x) => x.id),
    ...components.map((c) => c[0]),
  ];
  check(
    nodes.every(nonempty) && unique(nodes).length === nodes.length,
    "duplicate or blank graph node",
  );
  check(
    components.every(
      ([id, label, stage]) =>
        nonempty(label) &&
        nonempty(stage) &&
        edges.some((e) => e[0] === id) &&
        dependent(id).length,
    ),
    "orphan component",
  );
  check(
    unique(edges.map(([a, b]) => JSON.stringify([a, b]))).length ===
      edges.length,
    "duplicate edge",
  );
  check(
    unique(
      trade.map((t) =>
        [t.from, t.to, t.period, t.note.match(/HS (\d{6})/)?.[1]].join("/"),
      ),
    ).length === trade.length,
    "duplicate trade observation",
  );
  check(
    unique(series.map((s) => [s.material, s.stage].join("/"))).length ===
      series.length,
    "duplicate material stage",
  );
  check(
    unique(
      indicators.map((i) =>
        JSON.stringify([
          i.product,
          i.source,
          i.metric,
          i.basis,
          i.scope,
          i.period,
          i.stage,
          i.material,
        ]),
      ),
    ).length === indicators.length,
    "duplicate indicator",
  );
  for (const data of [products, materials, sources, series, trade, indicators])
    check(
      data.every((x) => nonempty(x.id)) &&
        data.length === unique(data.map((x) => x.id)).length,
      "duplicate id",
    );
  for (const s of sources)
    check(
      URL.canParse(s.url) &&
        new URL(s.url).protocol === "https:" &&
        !!new URL(s.url).hostname &&
        calendarDate(s.retrieved) &&
        s.retrieved <= retrieved &&
        (["Undated", "Release date unspecified"].includes(s.date) ||
          (/^\d{4}(-\d\d){0,2}$/.test(s.date) &&
            calendarDate(
              s.date +
                (s.date.length === 4
                  ? "-01-01"
                  : s.date.length === 7
                    ? "-01"
                    : ""),
            ) &&
            s.date <= s.retrieved)) &&
        [
          s.publisher,
          s.title,
          s.kind,
          s.date,
          s.period,
          s.metric,
          s.method,
          s.scope,
          s.limitations,
          s.retrieved,
          s.unit,
        ].every(nonempty),
      s.id,
    );
  for (const s of series) {
    check(
      source(s.source) &&
        mat(s.material) &&
        s.unit === source(s.source).unit &&
        mapStages.includes(s.stage) &&
        nonempty(s.note) &&
        s.years.length > 0 &&
        s.estimated.every((x) => typeof x === "boolean") &&
        (!s.estimated2023 ||
          s.estimated2023.every(
            (c) => s.years.includes(2023) && Object.hasOwn(s.rows, c),
          )) &&
        s.totals.length === s.years.length &&
        s.estimated.length === s.years.length,
      s.id,
    );
    s.years.forEach((y, i) => {
      check(
        Number.isInteger(y) &&
          y > 1900 &&
          y <= Number(retrieved.slice(0, 4)) &&
          Number.isFinite(s.totals[i]) &&
          (s.unit !== "%" || s.totals[i] === 100) &&
          (!i || y > s.years[i - 1]) &&
          s.totals[i] > 0 &&
          source(s.source).period.includes(String(y)),
        s.id + " period",
      );
      check(stats(s, i).base / s.totals[i] < 1.03, "large discrepancy " + s.id);
    });
    for (const [cc, vs] of Object.entries(s.rows))
      check(
        codes2.has(cc) &&
          vs.length === s.years.length &&
          vs.every(
            (v) =>
              v === null ||
              (Number.isFinite(v) && v >= 0 && (s.unit !== "%" || v <= 100)),
          ),
        s.id + cc,
      );
  }
  for (const [a, b, id, role] of edges)
    check(
      nodes.includes(a) &&
        nodes.includes(b) &&
        nonempty(role) &&
        source(id) &&
        !traverse(b).includes(a),
      a + " → " + b,
    );
  for (const t of trade)
    check(
      source(t.source) &&
        ["kg", "USD"].includes(t.unit) &&
        source(t.source).unit === t.unit &&
        t.from !== t.to &&
        /^\d{4}$/.test(t.period) &&
        source(t.source).period === t.period &&
        Number.isFinite(t.value) &&
        source(t.source).url.includes(
          "/country/" +
            iso.find((r) => r[0] === t.to)?.[1] +
            "/year/" +
            t.period +
            "/tradeflow/Imports/",
        ) &&
        source(t.source).url.endsWith("/" + t.note.match(/HS (\d{6})/)?.[1]) &&
        t.value > 0 &&
        mat(t.material) &&
        [t.from, t.to].every((c) => Object.values(codes).includes(c)),
      t.id,
    );
  for (const i of indicators) {
    check(
      source(i.source) &&
        prod(i.product) &&
        (!i.material || mat(i.material)) &&
        Number.isFinite(i.value) &&
        i.value >= 0 &&
        (i.unit !== "%" || i.value <= 100) &&
        environmentalUnits[i.source]?.includes(i.unit) &&
        (!i.countries ||
          (i.countries.every((c) => codes2.has(c)) &&
            unique(i.countries).length === i.countries.length)) &&
        (!i.material || inProduct(i.product, i.material)) &&
        [
          i.metric,
          i.basis,
          i.scope,
          i.stage,
          i.note,
          i.period,
          i.boundary,
        ].every(nonempty),
      i.id,
    );
    aggregateParts(i);
  }
  for (const p of products)
    check(
      source(p.source) &&
        edges.some((e) => e[1] === p.id) &&
        forProduct(p.id).length &&
        indicators.some((i) => i.product === p.id),
      p.id,
    );
  for (const r of roles)
    check(
      source(r[4]) &&
        nodes.includes(r[1]) &&
        mapStages.includes(r[2]) &&
        nonempty(r[3]) &&
        codes2.has(r[0]),
      r[0],
    );
  for (const r of companies) check(source(r[3]) && nodes.includes(r[1]), r[0]);
  for (const m of materials)
    check(
      source(m.source) && forMaterial(m.id).length && dependent(m.id).length,
      m.id,
    );
}

export function centrality(p: string) {
  const nodes = upstream(p);
  return nodes
    .map((id) => {
      const out = edges.filter(
        ([a, b]) => a === id && nodes.includes(b),
      ).length;
      const incoming = edges.filter(([, b]) => b === id).length;
      const reach = traverse(id).filter(
        (n) => n !== id && nodes.includes(n),
      ).length;
      const degree = (incoming + out) / (nodes.length - 1);
      return { id, out, incoming, reach, degree };
    })
    .sort((a, b) => b.degree - a.degree || b.reach - a.reach);
}

export const mapStages = [
  "Extraction",
  "Cultivation",
  "Processing",
  "Manufacturing",
  "Assembly",
  "Trade",
];
