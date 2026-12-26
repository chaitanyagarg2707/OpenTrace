import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";
import * as D from "../src/engine";
import {
  initial,
  validateNotebook,
  empty,
  Notebook,
  Page,
} from "../src/storage";
import { reportData, csv } from "../src/reports";
import { init, load, save, backend } from "../src/server";
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-7);
const fake = (nums: number[], total = 100): D.Series => ({
  ...D.getSeries("cobalt"),
  rows: Object.fromEntries(nums.map((n, i) => ["C" + i, [n]])),
  years: [2024],
  totals: [total],
});
test("all references, units, years, country codes, values and unique keys", () => {
  D.validate();
  assert.equal(D.sources.length, 45);
  assert.equal(D.countries.length, 65);
  assert.equal(D.series.length, 19);
  assert.equal(D.indicators.length, 27);
  assert.equal(D.trade.length, 34);
});
test("USGS quantity transcriptions and rounded denominator", () => {
  assert.equal(D.getSeries("lithium").rows.AU[1], 88000);
  assert.equal(D.getSeries("cobalt").rows.CD[1], 220000);
  assert.equal(D.stats(D.getSeries("graphite")).base, 1630670);
  assert.equal(D.getSeries("copper").stage, "Extraction");
  assert.equal(D.getSeries("copper-refined").stage, "Processing");
  assert.equal(D.getSeries("silicon").rows.US, undefined);
});
test("time scope distinguishes 2022 fab capacity and coffee marketing years", () => {
  assert.equal(D.period(D.getSeries("chips")), "2022");
  assert.match(D.source("ind-chips").metric, /capacity/);
  assert.equal(D.period(D.getSeries("beans")), "2024/25");
  assert.equal(D.getSeries("beans").totals[1], 176816);
});
test("HHI with one, two, four equal producers", () => {
  for (const n of [1, 2, 4]) {
    const x = D.stats(fake(Array(n).fill(100 / n)));
    close(x.low, 10000 / n);
    close(x.high, x.low);
  }
});
test("coverage bounds, suppression and invalid denominator", () => {
  const x = D.stats(fake([80]));
  close(x.low, 6400);
  close(x.high, 6800);
  assert.ok(x.usable);
  assert.equal(D.scoreText(D.stats(fake([70]))), "Insufficient data");
  assert.throws(() => D.stats(fake([], 0)));
  const s = fake([70, 30]);
  s.rows.C1 = [null];
  assert.equal(D.stats(s).rows.length, 1);
});
test("all shares and residuals sum to 100 and HHI is bounded", () => {
  for (const s of D.series)
    s.years.forEach((_, i) => {
      const a = D.stats(s, i);
      close(a.rows.reduce((n, r) => n + r.share, 0) + a.residual, 100);
      assert.ok(a.low > 0 && a.low <= a.high && a.high <= 10000);
    });
});
test("known dependency paths, centrality and isolated sectors", () => {
  assert.deepEqual(D.paths("cobalt", "ev"), [
    ["cobalt", "cathode", "cells", "battery", "ev"],
  ]);
  assert.equal(D.paths("copper", "ev").length, 2);
  assert.deepEqual(D.paths("beans", "phone"), []);
  assert.equal(D.centrality("ev").find((x) => x.id === "cells")!.incoming, 3);
  assert.equal(D.centrality("ev").find((x) => x.id === "cells")!.reach, 2);
  for (const p of D.products)
    for (const n of D.upstream(p.id)) assert.ok(D.paths(n, p.id).length);
});
test("cobalt 50% for 90 days and no unsupported propagation", () => {
  const r = D.simulate(D.defaultScenario());
  close(r.acute, (220 / 290) * 50);
  close(r.annual, ((220 / 290) * 50 * 90) / 365);
  assert.deepEqual(r.direct, ["cathode"]);
  assert.ok(r.downstream.includes("ev"));
  assert.ok(!r.downstream.includes("coffee"));
  assert.ok(!r.alternatives.includes("CD"));
});
test("shutdown, inventory, no shock and invalid ranges", () => {
  const x = D.defaultScenario();
  close(
    D.simulate({ ...x, days: 365, type: "Temporary shutdown" }).annual,
    (220 / 290) * 100,
  );
  assert.equal(D.simulate({ ...x, buffer: 90 }).annual, 0);
  assert.equal(D.simulate({ ...x, severity: 0 }).annual, 0);
  for (const bad of [
    { days: 366 },
    { days: 0 },
    { severity: 101 },
    { buffer: -1 },
    { product: "coffee" },
    { cc: "XX" },
  ])
    assert.throws(() => D.simulate({ ...x, ...bad }));
});
test("all bilateral scenarios use own commodity bases and units", () => {
  for (const t of D.trade) {
    const p = D.dependent(t.material)[0].id;
    const x = D.simulate({
      ...D.defaultScenario(p),
      target: t.id,
      type: "Import restriction",
      cc: t.from,
      days: 365,
      severity: 30,
    });
    close(x.annual, 30);
    close(x.quantity!, t.value * 0.3);
    assert.equal(x.unit, t.unit);
  }
});
test("all production inputs simulate across connected chains", () => {
  for (const p of D.products)
    for (const s of D.forProduct(p.id))
      for (const r of D.stats(s).rows.filter((r) => r.v > 0)) {
        const result = D.simulate({
          ...D.defaultScenario(p.id),
          target: s.id,
          cc: r.cc,
        });
        close(result.share, r.share);
        assert.ok(result.paths.length);
      }
});
test("all map filters preserve geographic and data scope", () => {
  const map = (p: string, x: Partial<D.MapState>) =>
    D.mapped(p, { ...D.initialMap, ...x });
  assert.equal(map("", {}).codes.length, 65);
  assert.equal(map("coffee", { layer: "Trade" }).links.length, 6);
  assert.equal(map("coffee", { material: "nickel" }).nodes.length, 0);
  assert.equal(map("ev", { stage: "Extraction" }).links.length, 0);
  assert.ok(map("ev", { band: "High" }).nodes.every((n) => n.weight > 0));
  assert.ok(
    map("ev", { coverage: "Context" }).nodes.every((n) => n.weight === 0),
  );
  assert.ok(
    map("", { cc: "CN" }).links.every((t) => t.from === "CN" || t.to === "CN"),
  );
});
test("source filtering by product, input and country", () => {
  assert.ok(
    D.evidence("ev", "lithium", "AU").some((x) => x.id === "usgs-lithium"),
  );
  assert.ok(!D.evidence("coffee").some((x) => x.id === "usgs-lithium"));
  assert.ok(D.evidence("phone").some((x) => x.id === "env-apple"));
});
test("only compatible lifecycle shares are aggregated", () => {
  const i = D.indicators[0],
    p = D.aggregateParts(i);
  close(
    p.reduce((n, x) => n + x.value, 0),
    61,
  );
  close(p[0].value, 61 * 0.79);
  assert.throws(() => D.aggregateParts({ ...i, parts: { production: 150 } }));
  assert.equal(D.aggregateParts(D.indicators[1]).length, 0);
});
test("reports have references and correct scopes across nine views", () => {
  for (const page of [
    "products",
    "resources",
    "country",
    "environment",
    "risk",
    "simulator",
    "compare",
    "map",
    "dashboard",
  ] as Page[]) {
    const d = reportData({
      ...initial,
      page,
      p: page === "dashboard" ? "" : "ev",
      ran: true,
    });
    assert.ok(d.rows.length > 10);
    assert.ok(d.sources.length);
    assert.ok(
      d.rows.every(
        (r) => !r.source || d.sources.some((s) => s.id === r.source),
      ),
    );
    assert.match(csv(d), /Executive summary/);
    if (page === "simulator")
      assert.ok(
        d.rows.some(
          (r) =>
            r.label === "Annual equivalent" &&
            r.value === D.num(D.simulate(initial.scenario).annual, 4),
        ),
      );
  }
});
const sample: Notebook = {
  entries: [
    {
      id: "test",
      title: "Cobalt",
      date: new Date().toISOString(),
      folder: "Research",
      note: "<span>literal</span>",
      view: initial,
    },
  ],
  folders: ["Research"],
};
test("notebook validation, insert, read, edit, failed write, deletion", () => {
  const db = new DatabaseSync(":memory:");
  init(db);
  assert.deepEqual(load(db), empty);
  save(db, sample);
  assert.deepEqual(load(db), sample);
  const changed = structuredClone(sample);
  changed.entries[0].note = "Updated";
  save(db, changed);
  assert.deepEqual(load(db), changed);
  assert.throws(() =>
    save(db, { ...changed, folders: ["Research", "Research"] }),
  );
  assert.deepEqual(load(db), changed);
  assert.throws(() => validateNotebook({ ...sample, folders: [] }));
  save(db, empty);
  assert.deepEqual(load(db), empty);
  assert.equal(
    db.prepare("SELECT count(*) AS n FROM production").get()?.n,
    361,
  );
  db.close();
});
test("HTTP handler enforces loopback and validates API requests", async () => {
  const db = new DatabaseSync(":memory:");
  init(db);
  const s = backend(db, '<html data-backend="offline">', 4180);
  function request(
    url: string,
    method = "GET",
    data?: unknown,
    host = "127.0.0.1:4180",
  ) {
    return new Promise<{ code: number; body: string }>((resolve) => {
      const req = Object.assign(
        Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []),
        {
          url,
          method,
          headers: {
            host,
            "content-type": "application/json",
            "x-opentrace": "workspace",
          },
        },
      );
      const res = Object.assign(new EventEmitter(), {
        statusCode: 200,
        setHeader: () => {},
        end: (body: string) => resolve({ body, code: res.statusCode }),
      });
      s.emit("request", req, res);
    });
  }
  assert.equal((await request("/", "GET", undefined, "unrelated")).code, 403);
  assert.match((await request("/")).body, /backend="local"/);
  assert.equal(
    JSON.parse((await request("/api/catalog")).body).series.length,
    19,
  );
  assert.equal(JSON.parse((await request("/api/risks")).body).length, 19);
  assert.ok(
    JSON.parse((await request("/api/country/AU")).body).some(
      (r: any) => r.series === "lithium",
    ),
  );
  assert.equal((await request("/api/country/ZZ")).code, 404);
  assert.equal((await request("/api/investigations", "PUT", sample)).code, 200);
  assert.deepEqual(
    JSON.parse((await request("/api/investigations")).body),
    sample,
  );
  close(
    JSON.parse(
      (await request("/api/scenario", "POST", D.defaultScenario())).body,
    ).acute,
    (220 / 290) * 50,
  );
  assert.equal((await request("/api/scenario", "POST", {})).code, 400);
  db.close();
});
