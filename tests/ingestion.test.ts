import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, region } from "../tools/normalize";
import { series } from "../src/engine";
const heading = "series\tyear\tcountry\tvalue\tunit\n";
test("all 19 series round trip through the TSV importer", () => {
  const text =
    heading +
    series
      .flatMap((s) =>
        s.years.flatMap((y, i) =>
          [
            ["WORLD", s.totals[i]],
            ...Object.entries(s.rows).map(([cc, values]) => [cc, values[i]]),
          ].map(([cc, n]) => [s.id, y, cc, n, s.unit].join("\t")),
        ),
      )
      .join("\n");
  assert.deepEqual(normalize(text), series);
});
test("normalization maps reported country names and scales without imputing", () => {
  assert.equal(region("Congo (Kinshasa)"), "CD");
  assert.equal(region("AUS"), "AU");
  assert.equal(region("076"), "BR");
  const s = normalize(
    heading +
      "lithium\t2023\tWORLD\t204\tkt Li\nlithium\t2023\tAustralia\t91.7\tkt Li\nlithium\t2023\tUSA\tW\tt Li\nlithium\t2024\tWORLD\t240000\tt Li\nlithium\t2024\tAU\t88000000\tkg Li",
  )[0];
  assert.deepEqual(s.rows.AU, [91700, 88000]);
  assert.deepEqual(s.rows.US, [null, null]);
});
test("invalid countries, duplicate keys, incompatible units and missing totals rejected", () => {
  const row = "lithium\t2024\tAustralia\t88000\tt Li";
  assert.throws(() => region("not a reporting economy"));
  assert.throws(
    () => normalize(heading + row + "\n" + row.replace("Australia", "AU")),
    /Duplicate/,
  );
  assert.throws(() => normalize(heading + row.replace("t Li", "t Cu")), /Unit/);
  assert.throws(() => normalize(heading + row), /total/);
});
test("environmental report scope and period-specific selections match", async () => {
  const { reportData } = await import("../src/reports");
  const { initial } = await import("../src/storage");
  const r = reportData({
    ...initial,
    page: "environment",
    p: "battery",
    filters: { impact: "lithium" },
  });
  const env = r.rows.filter((x) => x.section === "Environmental evidence");
  assert.equal(env.length, 1);
  assert.equal(env[0].source, "env-lithium");
  const x = reportData({
    ...initial,
    page: "resources",
    sid: "lithium",
    filters: { year: "2023" },
  });
  assert.equal(
    x.rows.find(
      (q) => q.section === "Risk analysis" && q.source === "usgs-lithium",
    )?.period,
    "2023",
  );
});

test("bundled investigation restores the example scenario to a fresh database", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { init, load, save } = await import("../src/server");
  const { readFileSync } = await import("node:fs");
  const { validateNotebook } = await import("../src/storage");
  const { simulate } = await import("../src/engine");
  const n = validateNotebook(
    JSON.parse(readFileSync("examples/Example-investigation.json", "utf8")),
  );
  const db = new DatabaseSync(":memory:");
  init(db);
  save(db, n);
  const restored = load(db);
  assert.deepEqual(n, restored);
  assert.equal(
    simulate(restored.entries[0].view.scenario).annual.toFixed(1),
    "9.4",
  );
  assert.throws(() =>
    validateNotebook({ ...n, entries: [...n.entries, ...n.entries] }),
  );
  db.close();
});
test("backup file reader merges folders, skips existing IDs, and rejects broken, wrong or oversized files", async () => {
  const { mergeBackup, empty } = await import("../src/storage");
  const { readFileSync } = await import("node:fs");
  const file = new File(
    [readFileSync("examples/Example-investigation.json")],
    "example.json",
  );
  const merged = await mergeBackup(empty, file);
  assert.equal(merged.entries.length, 1);
  assert.equal(merged.folders.length, 2);
  assert.deepEqual(await mergeBackup(merged, file), merged);
  await assert.rejects(mergeBackup(merged, new File(["{}"], "invalid.json")));
  await assert.rejects(mergeBackup(merged, new File([file], "backup.txt")));
  await assert.rejects(
    mergeBackup(merged, new File([new Uint8Array(4000001)], "big.json")),
  );
  assert.equal(empty.entries.length, 0);
});
