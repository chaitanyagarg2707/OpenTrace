import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 950 } });
  await page.goto(pathToFileURL(resolve("dist/index.html")).href);
  await page.locator("h1").waitFor();
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  let count = 0,
    problems = 0;
  const seen = new Set(),
    incomplete = new Set();
  async function scan(label) {
    const data = await page.evaluate(async () => {
      await Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => {})),
      );
      const { violations, incomplete } = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: [
            "wcag2a",
            "wcag2aa",
            "wcag21a",
            "wcag21aa",
            "wcag22aa",
            "best-practice",
          ],
        },
      });
      return {
        issues: violations.map((v) => [
          v.id,
          v.nodes.length,
          v.nodes[0].target.join(" "),
          v.nodes[0].failureSummary,
        ]),
        review: incomplete.map((v) => v.id),
      };
    });
    for (const x of data.review) incomplete.add(x);
    for (const [id, n, el, summary] of data.issues) {
      problems += n;
      if (!seen.has(id + summary)) {
        seen.add(id + summary);
        console.log(label, id, n, el, summary);
      }
    }
    count++;
  }
  console.log(
    "axe",
    await page.evaluate(() => window.axe.version),
    b.version(),
  );
  for (let theme of ["dark", "light"]) {
    if (theme === "light") await page.getByLabel("Toggle theme").click();
    for (let item of await page.locator(".navItem").all()) {
      const section = await item.getAttribute("aria-label");
      await item.click();
      if (section === "Product explorer")
        await page.locator(".tile").nth(1).click();
      if (section === "Disruption simulator")
        await page.getByText("Run simulation").click();
      await scan(theme + " " + section);
      if (section === "Supply chain map") {
        await page.getByLabel("Country", { exact: true }).selectOption("CN");
        await page.locator(".chips .country").first().click();
        await scan(theme + " country");
      }
    }
    await page.keyboard.press("Control+k");
    await page.locator("dialog input").fill("Lithium");
    await scan(theme + " search");
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({ state: "hidden", timeout: 2500 });
  }
  console.log({ count, problems, review: [...incomplete] });
  assert.equal(problems, 0);
} finally {
  await b.close();
}
