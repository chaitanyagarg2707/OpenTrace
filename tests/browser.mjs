import { chromium, firefox, webkit } from "playwright";
import {
  readFileSync,
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const scratch = mkdtempSync(join(tmpdir(), "ot-release-"));
const failures = [],
  servers = [];
const host = "127.0.0.1";
async function service(name) {
  const probe = createServer();
  probe.listen(0, host);
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const child = spawn(
    process.execPath,
    ["dist/server.mjs", "--port", String(port)],
    {
      env: { ...process.env, OPENTRACE_HOME: join(scratch, name) },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  servers.push(child);
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("Server failed to start");
    }),
  ]);
  return "http://" + host + ":" + port;
}
async function stop(child = servers.at(-1)) {
  if (child.exitCode === null && !child.killed) {
    child.kill();
    await once(child, "exit");
  }
}
const standalone = pathToFileURL(resolve("dist/index.html")).href;
function button(p, name) {
  return p.getByRole("button", { name, exact: true });
}
async function nav(p, name) {
  if (await button(p, "Open menu").isVisible())
    await button(p, "Open menu").click();
  await p.locator('.navItem[aria-label="' + name + '"]').click();
}
async function waitReady(p) {
  await p.locator("main h1").waitFor();
  await p
    .getByText("Loading saved investigations…")
    .waitFor({ state: "hidden" });
  assert.ok(
    !/could not be read|Unable to display/.test(
      await p.locator("body").innerText(),
    ),
  );
}
async function open(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    acceptDownloads: true,
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => failures.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 200));
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== host)
      failures.push("External request " + r.url());
  });
  await page.goto(url);
  await waitReady(page);
  return page;
}
async function download(p, btn, path) {
  const [file] = await Promise.all([p.waitForEvent("download"), btn.click()]);
  await file.saveAs(path);
  assert.equal(await file.failure(), null);
  return readFileSync(path);
}
async function backup(p, name) {
  return JSON.parse(
    await download(
      p,
      button(p, "Export backup"),
      join(scratch, name + ".json"),
    ),
  );
}
async function choose(p, file) {
  const [picker] = await Promise.all([
    p.waitForEvent("filechooser"),
    button(p, "Import backup").click(),
  ]);
  assert.equal(picker.isMultiple(), false);
  await picker.setFiles(file);
}
const folder = "Café & batteries",
  title = "Co · 開発 🔋",
  note = "中文, Δ — Côte d’Ivoire\n<study> & “quoted”";
async function save(p, t, n, newFolder = false) {
  await button(p, "Save").click();
  const d = p.getByRole("dialog");
  await d.locator("input").first().fill(t);
  if (newFolder) {
    await d.getByLabel("Save folder").selectOption("");
    await d.getByLabel("New folder name").fill(folder);
  }
  await d.locator("textarea").fill(n);
  await button(d, "Save investigation").click();
  await d.waitFor({ state: "hidden" });
}
async function roundTrip(browser, sql) {
  const mode = sql ? "SQLite" : "file";
  let p = await open(
    browser,
    sql ? await service("source-" + browser.browserType().name()) : standalone,
  );
  await nav(p, "Disruption simulator");
  await button(p, "Run simulation").click();
  await p.locator(".result").waitFor();
  await save(p, title, note, true);
  await nav(p, "Supply chain map");
  await p.getByLabel("Material", { exact: true }).selectOption("cobalt");
  await button(p, "Trade").click();
  await save(p, "Map · 2024", "Partner reports, kg");
  await nav(p, "Settings");
  let original = await backup(p, "first");
  writeFileSync(
    join(scratch, mode + ".json"),
    readFileSync(join(scratch, "first.json")),
  );
  assert.equal(original.entries.length, 2);
  assert.deepEqual(original.folders, ["Research", folder]);
  assert.equal(original.schemaVersion, 1);
  const [map, scenario] = original.entries;
  assert.equal(scenario.note, note);
  assert.equal(scenario.folder, folder);
  assert.equal(scenario.title, title);
  assert.equal(scenario.view.scenario.target, "cobalt");
  assert.equal(scenario.view.ran, true);
  assert.equal(map.view.map.material, "cobalt");
  assert.equal(map.view.map.layer, "Trade");
  assert.ok(
    original.entries.every((e) => e.id && Number.isFinite(Date.parse(e.date))),
  );
  await p.context().close();
  if (sql) await stop();
  const dest = "dest-" + browser.browserType().name();
  p = await open(browser, sql ? await service(dest) : standalone);
  await nav(p, "Settings");
  assert.equal((await backup(p, "empty")).entries.length, 0);
  await choose(p, join(scratch, "first.json"));
  await p
    .getByText(/Imported 2/)
    .first()
    .waitFor();
  await nav(p, "Saved investigations");
  await p.getByText(title, { exact: true }).waitFor();
  assert.equal(await p.locator(".notes").last().textContent(), note);
  await button(p, "Reopen").last().click();
  assert.match(await p.locator(".result").innerText(), /9.4%/);
  await p.reload();
  await waitReady(p);
  if (sql) {
    await p.context().close();
    await stop();
    p = await open(browser, await service(dest));
  }
  await nav(p, "Saved investigations");
  await button(p, "Reopen").first().click();
  assert.equal(
    await p.getByLabel("Material", { exact: true }).inputValue(),
    "cobalt",
  );
  assert.equal(await p.locator("tbody tr").count(), 3);
  await nav(p, "Settings");
  assert.deepEqual(await backup(p, "second"), original);
  console.log(
    "PASS",
    mode,
    "picker, two saved views, metadata, reload" +
      (sql ? ", server restart" : "") +
      ", full re-export equality",
  );
  await edgeCases(p, original, mode);
  await p.context().close();
  if (sql) await stop();
}

async function transfer(browser) {
  for (const src of ["file", "SQLite"]) {
    const toSQL = src === "file",
      data = join(scratch, src + ".json");
    const page = await open(
      browser,
      toSQL
        ? await service("cross-" + browser.browserType().name())
        : standalone,
    );
    await nav(page, "Settings");
    await choose(page, data);
    await page
      .locator(".backupStatus")
      .filter({ hasText: "Imported 2" })
      .waitFor();
    await page.reload();
    await waitReady(page);
    await nav(page, "Settings");
    assert.deepEqual(
      await backup(page, "transfer"),
      JSON.parse(readFileSync(data)),
    );
    await page.context().close();
    if (toSQL) await stop();
  }
  console.log("PASS portable to SQLite and SQLite to portable via picker");
}
async function edgeCases(p, original, mode) {
  const ok = p.locator(".backupStatus");
  const [x] = original.entries;
  const upload = async (obj, match, bad = false) => {
    const path = join(scratch, "input.json");
    writeFileSync(path, typeof obj === "string" ? obj : JSON.stringify(obj));
    await choose(p, path);
    const target = bad ? p.getByRole("alert") : ok;
    await target.filter({ hasText: match }).waitFor();
  };
  await upload(original, /Kept 2/);
  await upload({ entries: [], folders: [] }, /No changes/);
  await upload(
    { ...original, entries: [{ ...x, note: "Replacement" }] },
    /Kept 1/,
  );
  const invalid = [
    ["{", /JSON/],
    [{ folders: [] }, /entries/],
    [{ ...original, schemaVersion: 2 }, /version/],
    [{ ...original, schemaVersion: 0 }, /version/],
    [{ ...original, entries: [x, x] }, /Duplicate/],
    [{ ...original, entries: [{ ...x, id: "" }] }, /invalid ID/],
    [{ ...original, entries: [{ ...x, view: null }] }, /invalid view/],
    [
      { ...original, entries: [{ ...x, date: "2026-02-31T13:04:00Z" }] },
      /UTC date/,
    ],
    [
      {
        ...original,
        entries: [
          {
            ...x,
            view: { ...x.view, scenario: { ...x.view.scenario, days: 0 } },
          },
        ],
      },
      /scenario/,
    ],
    [" ".repeat(4000001), /limit/],
  ];
  for (const [obj, error] of invalid) await upload(obj, error, true);
  await p.reload();
  await waitReady(p);
  await nav(p, "Settings");
  assert.deepEqual(await backup(p, "after-invalid"), original);
  const newer = { ...x, id: "other", title: "New entry" };
  delete newer.note;
  if (
    mode === "SQLite" &&
    p.context().browser().browserType().name() === "chromium"
  ) {
    // Simulate loss of connectivity before the PUT reaches the local service.
    const errors = failures.length;
    await p.route("**/api/investigations", (route) => route.abort(), {
      times: 1,
    });
    await upload({ ...original, entries: [newer] }, /confirm the save/, true);
    await p.reload();
    await waitReady(p);
    assert.ok(
      failures.slice(errors).every((e) => e.includes("net::ERR_FAILED")),
    );
    failures.splice(errors);
    await nav(p, "Settings");
    assert.deepEqual(await backup(p, "after-abort"), original);
    console.log("PASS interrupted PUT left SQLite unchanged");
  }
  await upload({ folders: original.folders, entries: [newer] }, /Imported 1/);
  assert.deepEqual((await backup(p, "after-legacy")).entries.at(-1), {
    ...newer,
    note: "",
  });
  console.log(
    "PASS",
    mode,
    invalid.length,
    "invalid files, empty, repeat, conflict, unversioned and optional note",
  );
  if (p.context().browser().browserType().name() !== "chromium") return;
  const many = {
    ...original,
    entries: Array.from({ length: 497 }, (_, i) => ({
      ...x,
      id: "history-" + i,
      title: "History " + i,
      note: "a".repeat(3500),
    })),
  };
  const t = performance.now();
  await upload(many, /Imported 497/);
  const t2 = performance.now();
  const big = await backup(p, "many");
  assert.equal(big.entries.length, 500);
  assert.deepEqual(big.entries.slice(3), many.entries);
  const t3 = performance.now();
  await nav(p, "Saved investigations");
  await p.locator(".notes").first().waitFor();
  const t4 = performance.now();
  await p.getByRole("searchbox").fill("History 496");
  await p.getByText("History 496", { exact: true }).waitFor();
  assert.equal(await p.locator(".notes").count(), 1);
  console.log(
    "PASS",
    mode,
    "500 entries, ms for import/export/list/filter",
    [t2 - t, t3 - t2, t4 - t3, performance.now() - t4].map(Math.round),
  );
  await p.getByRole("searchbox").fill("");
  assert.equal(await p.locator(".notes").count(), 24);
  await p.getByRole("button", { name: /Show more/ }).click();
  assert.equal(await p.locator(".notes").count(), 48);
  await nav(p, "Settings");
  await upload(
    { ...original, entries: [{ ...x, id: "overflow" }] },
    /limit/,
    true,
  );
  assert.deepEqual(await backup(p, "after-limit"), big);
}
async function harness(browser) {
  const server = createServer((req, res) => {
    const file =
      req.url === "/browser.html"
        ? "tests/browser.html"
        : req.url === "/index.html"
          ? "dist/index.html"
          : "";
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (file) res.end(readFileSync(file));
    else {
      res.statusCode = 204;
      res.end();
    }
  });
  server.listen(0, host);
  await once(server, "listening");
  const page = await browser.newPage();
  try {
    page.on("pageerror", (e) => failures.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") failures.push(m.text().slice(0, 200));
    });
    await page.goto(
      "http://" + host + ":" + server.address().port + "/browser.html",
    );
    await page.locator("#run").click();
    const log = page.locator("#log");
    await log.filter({ hasText: /COMPLETE|FAIL/ }).waitFor({ timeout: 120000 });
    const msg = await log.innerText();
    console.log(msg);
    assert.match(msg, /COMPLETE/);
  } finally {
    await page.context().close();
    server.close();
  }
}
const engines = process.argv.slice(2);
if (!engines.length) engines.push("chromium", "firefox");
try {
  for (const name of engines) {
    const browser = await { chromium, firefox, webkit }[name].launch({
      executablePath:
        name === "chromium"
          ? process.env.CHROMIUM_PATH
          : name === "webkit"
            ? webkit.executablePath()
            : undefined,
    });
    try {
      console.log(name, browser.version());
      if (!process.env.HARNESS_ONLY) {
        await roundTrip(browser, false);
        await roundTrip(browser, true);
        await transfer(browser);
      }
      await harness(browser);
      assert.deepEqual(failures, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  for (const child of servers) await stop(child);
  rmSync(scratch, { recursive: true, force: true });
}
