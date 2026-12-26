import { chromium } from "playwright";
import { resolve, join } from "node:path";
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const output = resolve(process.argv[2] || "qa-output");
mkdirSync(output, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await b.newPage({
  viewport: { width: 1440, height: 980 },
  acceptDownloads: true,
  reducedMotion: "reduce",
});
page.setDefaultTimeout(12000);
const issues = [];
page.on("pageerror", (e) => issues.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") issues.push(m.text());
});
page.on("request", (r) => {
  if (/^https?:/.test(r.url())) issues.push(r.url());
});
const btn = (name) => page.getByRole("button", { name, exact: true });
const nav = async (name) => {
  if (await btn("Open menu").isVisible()) await btn("Open menu").click();
  await page.locator('.navItem[aria-label="' + name + '"]').click();
};
const select = (label, value) =>
  page.getByLabel(label, { exact: true }).selectOption(value);
async function shot(name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
    window.scrollTo(0, 0);
  });
  await page.locator(".toast").waitFor({ state: "hidden" });
  await page.screenshot({
    path: join(output, name + ".jpg"),
    quality: 91,
    animations: "disabled",
  });
}
async function download(control, filename) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    control.click(),
  ]);
  const dest = join(output, filename);
  await file.saveAs(dest);
  assert.equal(await file.failure(), null);
  return readFileSync(dest);
}
async function report(id, includeTitle = false) {
  const start = performance.now();
  for (const ext of ["json", "csv", "pdf"]) {
    await btn("Export report").click();
    if (includeTitle) await page.getByRole("checkbox").check();
    const data = await download(
      page
        .locator("dialog button.record")
        .filter({ hasText: ext.toUpperCase() }),
      id + "." + ext,
    );
    if (ext === "pdf") assert.equal(data.subarray(0, 4).toString(), "%PDF");
    if (ext === "json") {
      const j = JSON.parse(data);
      assert.ok(j.generated && j.snapshot && j.rows.length > 10);
      assert.ok(
        j.rows.every(
          (r) => !r.source || j.sources.some((s) => s.id === r.source),
        ),
      );
      assert.ok(!data.toString().includes("Compare the 90-day baseline"));
      if (includeTitle) {
        assert.ok(data.toString().includes("Cobalt exposure · EV supply"));
        assert.ok(
          j.rows.some(
            (r) => r.label === "Annual equivalent" && r.value === "9.3529",
          ),
        );
      }
    }
  }
  console.log(
    "PASS",
    id,
    "CSV JSON PDF downloads",
    Math.round(performance.now() - start),
    "ms combined",
  );
}
try {
  let t = performance.now();
  await page.goto(pathToFileURL(resolve("dist/index.html")).href);
  await page.locator("main h1").waitFor();
  console.log(
    "Dashboard navigation to heading",
    Math.round(performance.now() - t),
    "ms",
  );
  await shot("OpenTrace-overview");
  await report("dashboard");
  await nav("Product explorer");
  await shot("Product-explorer");
  await page.locator(".tile").nth(1).click();
  await select("Trace from", "cobalt");
  await shot("EV-supply-chain");
  await select("Graph input stage", "Processing");
  assert.ok(
    (await page.locator("table").last().locator("tbody tr").count()) > 0,
  );
  await report("products");
  await btn("Map this input").click();
  assert.equal(
    await page.getByLabel("Material", { exact: true }).inputValue(),
    "cobalt",
  );
  await nav("Supply chain map");
  await select("Product", "");
  await shot("Supply-chain-map");
  await select("Material", "cobalt");
  await select("Country", "CD");
  await page
    .locator(".panel")
    .filter({ hasText: "matching evidence" })
    .locator(".source")
    .first()
    .click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await report("map");
  await btn("Open country profile").click();
  await report("country");
  await nav("Resource intelligence");
  await select("Resource", "lithium");
  await shot("Lithium");
  await select("Reporting year", "2023");
  await report("resources");
  await nav("Risk intelligence");
  await shot("Risk-intelligence");
  await select("Risk band", "Uncertain");
  await report("risk");
  await nav("Environmental impact");
  await select("Product", "battery");
  await shot("Environmental-impact");
  await select("Input", "lithium");
  await report("environment");
  await nav("Product comparison");
  await shot("Comparison");
  await btn("+ Add product").click();
  await report("compare");
  await nav("Evidence centre");
  await btn("Clear filters").click();
  await shot("Evidence-centre");
  const evidence = JSON.parse(await download(btn("JSON"), "evidence.json"));
  assert.equal(evidence.length, 45);
  await select("Evidence input", "beans");
  const filtered = JSON.parse(await download(btn("JSON"), "beans.json"));
  assert.equal(filtered.length, await page.locator(".evidenceRow").count());
  assert.ok(filtered.length < 45 && filtered.length > 0);
  await nav("Settings");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    btn("Import backup").click(),
  ]);
  await chooser.setFiles(resolve("examples/Example-investigation.json"));
  await page
    .getByText(/Imported 1/)
    .first()
    .waitFor();
  await shot("Settings");
  await nav("Saved investigations");
  await shot("Saved-investigations");
  const saved = JSON.parse(
    await download(btn("Export with notes"), "single.json"),
  );
  assert.deepEqual(
    saved.entries,
    JSON.parse(readFileSync("examples/Example-investigation.json")).entries,
  );
  await btn("Reopen").click();
  await shot("Disruption-simulator");
  await report("EV-cobalt", true);
  await nav("Disruption simulator");
  await select("Scenario target", "cobalt-refining");
  await select("Disruption type", "Temporary shutdown");
  assert.equal(
    await page.getByLabel("Scenario target", { exact: true }).inputValue(),
    "cobalt-refining",
  );
  await btn("Run simulation").click();
  assert.match(await page.locator(".result").innerText(), /78.6%/);
  assert.equal(
    await page.locator(".pathStep small").first().textContent(),
    "Processing",
  );
  await select("Disruption type", "Import restriction");
  await btn("Run simulation").click();
  assert.equal(
    await page.locator(".pathStep small").first().textContent(),
    "Trade",
  );
  await nav("Global dashboard");
  await btn("Toggle theme").click();
  await shot("Light-theme");
  await btn("Toggle theme").click();
  let checks = 0;
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
    await nav("Global dashboard");
    if (width === 390) await shot("Mobile");
    if (width === 820) await shot("Tablet");
    await nav("Supply chain map");
    await select("Material", "cobalt");
    await btn("Zoom in").click();
    assert.match(
      await page.locator(".mapSurface svg > g").getAttribute("transform"),
      /1.45/,
    );
    for (const control of [
      btn("Save"),
      btn("Export report"),
      page.locator(".searchButton"),
    ]) {
      await control.focus();
      await page.keyboard.press("Enter");
      const d = page.getByRole("dialog");
      await d.waitFor();
      assert.ok(
        await d.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            el.contains(document.activeElement) &&
            r.left >= 0 &&
            r.right <= innerWidth + 1 &&
            r.bottom <= innerHeight + 1 &&
            r.top >= 0 &&
            el.scrollWidth <= el.clientWidth + 1
          );
        }),
        "dialog bounds " + width + " " + (await d.getAttribute("aria-label")),
      );
      await page.keyboard.press("Escape");
      await d.waitFor({ state: "hidden" });
      assert.ok(
        await control.evaluate((e) => e === document.activeElement),
        "return focus " + width,
      );
      checks++;
    }
  }
  console.log(
    "PASS",
    checks,
    "keyboard dialog checks, map controls at six widths, full and filtered evidence, individual export and processing shutdown",
  );
  assert.deepEqual(issues, []);
} finally {
  await b.close();
}
