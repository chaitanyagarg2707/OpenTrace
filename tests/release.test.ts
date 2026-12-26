import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import * as D from "../src/engine";
import {
  initial,
  empty,
  Notebook,
  serializeBackup,
  prepareImport,
  parseBackup,
  validateNotebook,
  SCHEMA,
} from "../src/storage";
import { init, save, load, revision, backend } from "../src/server";
import { csv, reportData } from "../src/reports";
import { normalize } from "../tools/normalize";
const sample = (): Notebook =>
  JSON.parse(readFileSync("examples/Example-investigation.json", "utf8"));
const file = (obj: unknown) => new File([JSON.stringify(obj)], "check.JSON");
const history = (count: number, ch = "a"): Notebook => {
  const row = sample().entries[0];
  return {
    folders: [row.folder],
    entries: Array.from({ length: count }, (_, i) => ({
      ...row,
      id: "e" + i,
      note: ch.repeat(4000),
    })),
  };
};
test("first schema is an exact round trip, including newlines, accented text and emoji", async () => {
  const n = sample();
  n.entries[0].note = 'हिंदी 🔋 \n "é"';
  const data = JSON.parse(serializeBackup(n));
  assert.equal(data.schemaVersion, SCHEMA);
  assert.deepEqual(parseBackup(data), n);
  assert.deepEqual((await prepareImport(empty, file(data))).merged, n);
});
test("unversioned notes are optional and empty folders migrate without changing a workspace", async () => {
  const n = sample();
  Reflect.deleteProperty(n.entries[0], "note");
  assert.equal(parseBackup(n).entries[0].note, "");
  assert.deepEqual(parseBackup({ entries: [], folders: [] }), empty);
  assert.deepEqual(
    (await prepareImport(sample(), file(empty))).merged,
    sample(),
  );
});
test("unknown or future schema declarations never fall back to legacy", () => {
  for (const version of [null, 0, "1", 2, 9999])
    assert.throws(
      () => parseBackup({ ...sample(), schemaVersion: version }),
      /version/,
    );
  assert.throws(() => parseBackup({ ...sample(), version: 4 }));
});
test("duplicate IDs and folder names reject the whole incoming file, distinct IDs preserve identical records", async () => {
  const n = sample(),
    x = n.entries[0];
  n.entries.push({ ...x });
  await assert.rejects(prepareImport(empty, file(n)), /Duplicate/);
  n.entries[1].id = "second";
  assert.equal((await prepareImport(empty, file(n))).added, 2);
  n.folders.push(x.folder);
  assert.throws(() => validateNotebook(n), /unique/);
});
test("existing copies win, repeated merges are idempotent and counted", async () => {
  const n = sample();
  n.entries[0].note = "local edit";
  const result = await prepareImport(n, file(sample()));
  assert.equal(result.skipped, 1);
  assert.equal(result.added, 0);
  assert.deepEqual(result.merged, n);
});
test("incomplete reads, corrupt UTF-8 and mixed valid/invalid rows leave current notes untouched", async () => {
  const n = sample();
  const bad = history(2);
  bad.entries[1].view.map.zoom = 12;
  const interrupted = file(n);
  interrupted.arrayBuffer = async () => {
    throw Error("read interrupted");
  };
  for (const f of [
    interrupted,
    new File([Uint8Array.of(0xff)], "example.json"),
    file(bad),
  ])
    await assert.rejects(prepareImport(n, f));
  assert.deepEqual(n, sample());
});
test("entry shape, real UTC dates, map and filter enums enforced before write", () => {
  const x = sample().entries[0];
  for (const delta of [
    { id: " " },
    { date: "2025-02-29T01:00:00Z" },
    { note: "a\u0000b" },
    { title: "\uD800" },
    { folder: "unknown" },
    { view: { ...x.view, filters: { year: "2022" } } },
    { view: { ...x.view, map: { ...x.view.map, stage: "Other" } } },
    { view: { ...x.view, compare: ["ev", "ev"] } },
    { view: { ...x.view, scenario: { ...x.view.scenario, cc: ["CD"] } } },
  ])
    assert.throws(() =>
      parseBackup({ ...sample(), entries: [{ ...x, ...delta }] }),
    );
  assert.ok(D.calendarDate("2024-02-29"));
  assert.ok(!D.calendarDate("2023-02-29"));
});
test("500-record and UTF-8 byte limits apply both to exports and to combined workspaces", async () => {
  const h = history(500);
  assert.equal(parseBackup(JSON.parse(serializeBackup(h))).entries.length, 500);
  assert.throws(() => serializeBackup(history(501)), /500/);
  assert.throws(() => serializeBackup(history(500, "界")), /4 MB/);
  await assert.rejects(prepareImport(h, file(sample())), /500/);
  const first = history(215, "界"),
    second = history(200, "界");
  second.entries.forEach((x) => (x.id += "b"));
  await assert.rejects(prepareImport(first, file(second)), /4 MB/);
  assert.equal(first.entries.length, 215);
});
test("SQLite rolls back a mid-insert failure including folder deletes and revision", () => {
  const db = new DatabaseSync(":memory:");
  init(db);
  save(db, sample());
  const before = revision(db);
  db.exec(
    "CREATE TEMP TRIGGER stop_second BEFORE INSERT ON investigation WHEN NEW.id='e1' BEGIN SELECT RAISE(ABORT, 'simulated fault'); END",
  );
  assert.throws(() => save(db, history(3), before), /simulated fault/);
  assert.deepEqual(load(db), sample());
  assert.equal(revision(db), before);
  assert.equal(db.isTransaction, false);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  db.close();
});
test("two editors cannot write the same SQLite revision", () => {
  const db = new DatabaseSync(":memory:");
  init(db);
  const tag = revision(db);
  save(db, sample(), tag);
  assert.throws(() => save(db, empty, tag));
  assert.deepEqual(load(db), sample());
  db.close();
});
test("all HTTP scenario results match the shared calculation and stale writes return 409", async () => {
  const db = new DatabaseSync(":memory:");
  init(db);
  const app = backend(db, "", 0);
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  // Allocate a loopback test port and then use its concrete value for host validation.
  const port = (app.address() as AddressInfo).port;
  await new Promise<void>((r) => app.close(() => r()));
  const live = backend(db, "", port);
  live.listen(port, "127.0.0.1");
  await once(live, "listening");
  const base = "http://127.0.0.1:" + port + "/api/";
  const headers = {
    "Content-Type": "application/json",
    "X-OpenTrace": "workspace",
  };
  try {
    const first = await fetch(base + "investigations");
    const tag = first.headers.get("etag")!;
    const put = (n: Notebook) =>
      fetch(base + "investigations", {
        method: "PUT",
        headers: { ...headers, "If-Match": tag },
        body: JSON.stringify(n),
      });
    assert.equal((await put(sample())).status, 200);
    assert.equal((await put(empty)).status, 409);
    assert.deepEqual(
      await (await fetch(base + "investigations")).json(),
      sample(),
    );
    let count = 0;
    for (const p of D.products) {
      const scenarios: D.Scenario[] = [
        ...D.forProduct(p.id).flatMap((s) =>
          D.stats(s)
            .rows.filter((x) => x.v > 0)
            .map((r) => ({
              ...D.defaultScenario(p.id),
              target: s.id,
              cc: r.cc,
            })),
        ),
        ...D.trade
          .filter((t) => D.inProduct(p.id, t.material))
          .map((t) => ({
            ...D.defaultScenario(p.id),
            target: t.id,
            cc: t.from,
            type: "Import restriction" as const,
          })),
      ];
      for (const x of scenarios) {
        const resp = await fetch(base + "scenario", {
          method: "POST",
          headers,
          body: JSON.stringify(x),
        });
        assert.equal(resp.status, 200);
        assert.deepEqual(
          await resp.json(),
          JSON.parse(JSON.stringify(D.simulate(x))),
        );
        count++;
      }
    }
    console.log("HTTP scenario combinations:", count);
    const risks = (await (await fetch(base + "risks")).json()) as D.Stat[];
    assert.equal(risks.at(-1)?.score, null);
    assert.equal(risks.at(-1)?.band, "Uncertain");
  } finally {
    live.closeAllConnections();
    await new Promise<void>((r) => live.close(() => r()));
    db.close();
  }
});
test("coverage threshold, residual ambiguity and suppression are consistent everywhere", () => {
  const s = { ...D.getSeries("cells"), rows: { CN: [79.99999] } };
  assert.equal(D.stats(s).score, null);
  s.rows.CN = [80];
  assert.equal(D.stats(s).score, 64);
  const a = D.stats({ ...s, rows: { CN: [40], AU: [20], US: [20] } });
  assert.equal(a.band, "Uncertain");
  assert.ok(a.low < 2500 && a.high >= 2500);
  const ranks = D.ranking("");
  assert.equal(ranks.filter((r) => r.usable).length, 18);
  assert.equal(ranks.at(-1)?.s.id, "nickel-refining");
  for (const p of D.products) assert.ok(D.ranking(p.id).find((r) => r.usable));
});
test("all graph endpoints reach a profile and stage subsets preserve direction", () => {
  for (const [a, b] of D.edges) {
    assert.ok(D.dependent(b).length);
    assert.ok(!D.traverse(b).includes(a));
  }
  for (const p of D.products) {
    const all = D.graphEdges(p.id);
    const split = D.unique(D.upstream(p.id).map(D.phase)).flatMap((k) =>
      D.graphEdges(p.id, k),
    );
    assert.deepEqual(new Set(all), new Set(split));
  }
  assert.ok(
    D.graphEdges("ev", "Processing").some(
      ([a, b]) => a === "cathode" && b === "cells",
    ),
  );
});
test("validator rejects duplicate connections, cycles, orphans, unbound sources and duplicate indicator keys", () => {
  const invalid = (arr: string[][], row: string[]) => {
    arr.push(row);
    try {
      assert.throws(D.validate);
    } finally {
      arr.pop();
    }
  };
  invalid(D.edges, D.edges[0]);
  invalid(D.edges, ["ev", "cobalt", "iea-min", "loop"]);
  invalid(D.edges, ["unknown", "ev", "iea-min", "unknown"]);
  invalid(D.edges, ["tin", "ev", "none", "unknown"]);
  invalid(D.components, ["unattached", "orphan", "Design"]);
  D.indicators.push({ ...D.indicators[0], id: "copy" });
  try {
    assert.throws(D.validate, /duplicate indicator/);
  } finally {
    D.indicators.pop();
  }
  D.validate();
});
test("source units, trade direction, false dates, negative measurements and invalid geographies are rejected", () => {
  function bad<T, K extends keyof T>(obj: T, k: K, v: T[K]) {
    const before = obj[k];
    obj[k] = v;
    try {
      assert.throws(D.validate);
    } finally {
      obj[k] = before;
    }
  }
  bad(D.sources[0], "date", "2025-13");
  bad(D.sources[0], "publisher", "");
  bad(D.trade[0], "unit", "USD");
  bad(D.trade[0], "to", "CA");
  bad(D.indicators[0], "countries", ["ZZ"]);
  bad(D.indicators[0], "value", -1);
  bad(D.indicators[1], "value", 101);
  bad(D.series[0], "unit", "t LCE");
  bad(D.series[0], "years", [2024, 2023]);
  bad(D.series[0], "totals", [1, 2]);
  bad(D.series[0], "estimated", [true]);
  D.validate();
});
test("trade units are commodity mass or value at the reported form, with corrected Vietnamese quantity", () => {
  const get = (id: string) => D.trade.find((t) => t.id === id)!;
  assert.equal(get("trade-090111-vn-de").value, 185002000);
  assert.equal(get("trade-854211-my-us").value, 9533199.04 * 1000);
  assert.equal(get("trade-283691-cl-cn").unit, "kg");
  assert.equal(D.getSeries("lithium").unit, "t Li");
  assert.equal(D.getSeries("rare").unit, "t REO");
});
test("normalizer enforces real year labels, 3% rounding cutoff, percentages and 60 kg bags", () => {
  const head = "series\tyear\tcountry\tvalue\tunit\n";
  const row = (y: string, v: string) =>
    head + "cells\t" + y + "\tWORLD\t100\t%\ncells\t2024\tChina\t" + v + "\t%";
  for (const [y, v] of [
    ["02024", "70"],
    ["2024", "101"],
    ["2024", "0x40"],
  ])
    assert.throws(() => normalize(row(y, v)));
  assert.throws(() =>
    normalize(row("2024", "80") + "\ncells\t2024\tAustralia\t23\t%"),
  );
  const coffee = normalize(
    head +
      [2023, 2024]
        .map(
          (y) =>
            "beans\t" +
            y +
            "\tWORLD\t10000\t60 kg bags\nbeans\t" +
            y +
            "\tBrazil\t4000\t60 kg bags",
        )
        .join("\n"),
  );
  assert.deepEqual(coffee[0].rows.BR, [4, 4]);
});
test("simulation limits, no unresolved producer, and no false production in a trade shock", () => {
  const x = D.defaultScenario("ev");
  for (const delta of [
    { severity: -1 },
    { severity: 1.1 },
    { buffer: 366 },
    { buffer: 1.5 },
    { days: 0 },
    { days: 366 },
    { cc: "Other" },
    { target: "cobalt-refining", cc: "unresolved" },
  ])
    assert.throws(() => D.simulate({ ...x, ...delta }));
  assert.equal(
    D.simulate({ ...x, buffer: 365, days: 1, severity: 100 }).annual,
    0,
  );
  const s = D.simulate({
    ...x,
    target: "trade-283691-cl-cn",
    cc: "CL",
    type: "Import restriction",
  });
  assert.equal(s.residual, null);
  assert.equal(s.share, 100);
  assert.equal(s.baselinePeriod, "2024");
  assert.equal(s.unit, "kg");
});
test("lifecycle, capacity, direct and derived measurements keep their own bases", () => {
  const i = D.indicators[0];
  assert.throws(() => D.aggregateParts({ ...i, parts: { A: NaN } }));
  assert.equal(D.aggregateParts(i)[0].value, 48.19);
  assert.equal(
    D.indicators.find((i) => i.source === "env-lithium")!.basis,
    "per tonne of lithium carbonate",
  );
  assert.equal(D.stats(D.getSeries("chips")).s.years[0], 2022);
  assert.equal(
    D.indicators.find((i) => i.id === "impact-battery-mix")!.value,
    72.8,
  );
});
test("report generation respects dates, active scenarios, matrix scope, title choice and safe CSV values", () => {
  const v = sample().entries[0].view;
  const a = reportData({ ...v, ran: false });
  assert.ok(!a.rows.some((r) => r.section === "Scenario"));
  const b = reportData(v, '=Café, "sample"');
  assert.ok(D.calendarDate(b.generated));
  assert.equal(b.snapshot, D.retrieved);
  assert.ok(csv(b).includes('"\'=Café, ""sample"""'));
  assert.ok(!JSON.stringify(b).includes(sample().entries[0].note));
  const risk = reportData({
    ...initial,
    page: "risk",
    filters: { band: "Uncertain" },
  });
  assert.ok(
    risk.rows
      .filter((r) => r.section === "Risk analysis")
      .every((r) => r.source === "ind-minerals"),
  );
  const comparison = reportData({ ...initial, page: "compare" });
  assert.equal(
    comparison.rows.filter((r) => r.label.endsWith("highest concentration"))
      .length,
    2,
  );
});
test("large changes are flagged for review while nulls stay missing", async () => {
  const { reviewChanges } = await import("../tools/review");
  const flagged = reviewChanges(D.series);
  assert.equal(flagged.length, 11);
  assert.ok(
    flagged.some(
      (x) =>
        x.series === "beans" && x.cc === "CI" && x.a === 1325 && x.b === 650,
    ),
  );
  const source = D.getSeries("graphite");
  const data = {
    ...source,
    rows: { CA: [null, 20], AU: [0, 3], BR: [10, 19], CN: [4, 2] },
  };
  assert.deepEqual(
    reviewChanges([data]).map((f) => f.cc),
    ["AU", "CN"],
  );
  assert.equal(data.rows.CA[0], null);
});
test("completed investigation reopens the paired 90-day scenarios with different buffers", () => {
  const paired = parseBackup(
    JSON.parse(readFileSync("examples/Cobalt-investigation.json", "utf8")),
  );
  assert.deepEqual(
    paired.entries.map((e) => D.simulate(e.view.scenario).annual.toFixed(2)),
    ["9.35", "6.24"],
  );
  assert.ok(paired.entries.every((x) => x.view.ran && x.note.length > 50));
});
