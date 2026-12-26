import { chromium } from "playwright";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
const root = mkdtempSync(join(tmpdir(), "opentrace-qa-"));
const example = resolve("examples/Cobalt-investigation.json");
const old = JSON.parse(readFileSync("examples/Example-investigation.json"));
const src = process.argv[2] || "dist/index.html";
assert.ok(readFileSync(src).equals(readFileSync("dist/index.html")));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
let service;
try {
  const sql = new DatabaseSync(join(root, "workspace.sqlite"));
  sql.exec(
    "CREATE TABLE folder(name TEXT PRIMARY KEY);CREATE TABLE investigation(id TEXT PRIMARY KEY,title TEXT,note TEXT,folder TEXT REFERENCES folder(name),saved TEXT,view TEXT)",
  );
  for (const f of old.folders)
    sql.prepare("INSERT INTO folder VALUES (?)").run(f);
  for (const x of old.entries)
    sql
      .prepare("INSERT INTO investigation VALUES (?,?,?,?,?,?)")
      .run(x.id, x.title, x.note, x.folder, x.date, JSON.stringify(x.view));
  sql.close();
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  service = spawn(
    process.execPath,
    ["dist/server.mjs", "--port", String(port)],
    {
      env: { ...process.env, OPENTRACE_HOME: root },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  await Promise.race([
    once(service.stdout, "data"),
    once(service, "exit").then(() => {
      throw Error("Service failed");
    }),
  ]);
  const address = "http://127.0.0.1:" + port;
  const current = await fetch(address + "/api/investigations");
  assert.equal(current.headers.get("ETag"), '"0"');
  assert.deepEqual(await current.json(), old);
  const served = await (await fetch(address)).text();
  assert.equal(
    served.replace('data-backend="local"', 'data-backend="offline"') ===
      readFileSync(src, "utf8"),
    true,
  );
  console.log(
    "PASS legacy SQLite migration, unchanged notebook and same served HTML except mode",
  );
  for (const url of [pathToFileURL(resolve(src)).href, address]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const nav = async (name) => {
      await btn("Open menu").tap();
      await page.locator('aside .navItem[aria-label="' + name + '"]').tap();
    };
    await page.goto(url);
    await nav("Settings");
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"),
      btn("Import backup").tap(),
    ]);
    await picker.setFiles(example);
    await page
      .locator(".backupStatus")
      .filter({ hasText: "Imported 2" })
      .waitFor();
    await page.reload();
    await nav("Saved investigations");
    for (const [term, annual, days] of [
      ["30-day buffer", "6.2%", 30],
      ["EV supply", "9.4%", 0],
    ]) {
      const card = page
        .locator("section")
        .filter({ hasText: term })
        .filter({ hasText: "uncovered" });
      const baseline = page
        .locator("section")
        .filter({ hasText: "DR Congo accounted" });
      await (days ? card : baseline)
        .getByRole("button", { name: "Reopen" })
        .tap();
      assert.ok((await page.locator(".result").innerText()).includes(annual));
      assert.equal(
        await page.getByLabel("Assumed buffer", { exact: true }).inputValue(),
        String(days),
      );
      await btn("Run simulation").tap();
      await btn("Run simulation").waitFor();
      assert.ok((await page.locator(".result").innerText()).includes(annual));
      await nav("Saved investigations");
    }
    await nav("Supply chain map");
    await btn("Zoom in").tap();
    await page.getByLabel("Country", { exact: true }).selectOption("CD");
    await btn("Open country profile").tap();
    assert.equal(await page.locator("h1").innerText(), "DR Congo");
    await nav("Settings");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      btn("Export backup").tap(),
    ]);
    const result = JSON.parse(readFileSync(await download.path()));
    const expected = JSON.parse(readFileSync(example));
    assert.deepEqual(
      result.entries,
      url === address
        ? [...old.entries, ...expected.entries]
        : expected.entries,
    );
    await context.close();
    console.log(
      "PASS",
      url === address ? "SQLite" : "portable",
      "390px touch emulation, paired picker import, reload, reruns, country selection and re-export",
    );
  }
} finally {
  await browser.close();
  if (service?.exitCode === null) {
    service.kill();
    await once(service, "exit");
  }
  rmSync(root, { recursive: true, force: true });
}
