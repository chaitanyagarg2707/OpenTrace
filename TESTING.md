# OpenTrace 1.1.0 verification report

19 December 2026 · Local research edition · Linux x86-64

Open this report inside the extracted project to follow its links to logs, examples and methodology.

**The browser backup workflow passed in both storage modes on all three tested engines.** The original import timeout was resolved by waiting for the browser’s file chooser before clicking **Import backup**. Playwright selected a real downloaded file through that chooser. This exercised the app’s file input, reader, validation, persistence and re-export. The operating system’s native dialog was not clicked manually.

## Release results

| Area | Observed result | Recorded output in the ZIP |
|---|---|---|
| TypeScript, catalogue, production build | Passed. A clean install reproduced the HTML and Node bundle byte for byte. | See commands below |
| Automated Node tests | 45 passed, 0 failed, 0 cancelled, 0 skipped. Includes 558 HTTP scenario comparisons. | [result.txt](tests/result.txt) |
| File chooser lifecycle | 6 fresh same-mode restores and 6 cross-mode transfers passed. All 60 invalid-file attempts were rejected. | [browser-result.txt](tests/browser-result.txt) |
| Browser regression harness | 571 assertions per engine across three engines, 1,713 executions. Includes layout checks. | [browser-result.txt](tests/browser-result.txt) |
| Previous database and worked example | Legacy records retained. Both example cases reopened with correct results in both modes under touch emulation. | [example-result.txt](tests/example-result.txt) |
| Reports | 9 sets of CSV, JSON and PDF. All 2,864 CSV rows matched JSON. Checked 154 PDF pages and 220 PDF reference links. | [reports-result.txt](tests/reports-result.txt) |
| Accessibility | 26 automated scans, zero reported violation nodes. Some contrast checks need manual review. | [accessibility-result.txt](tests/accessibility-result.txt) |
| Runtime package inventory | Generated with npm. No dependency vulnerability scan. | [dependencies.txt](tests/dependencies.txt) |

Each count has its own scope. HTTP comparisons run within a Node test. The browser transfer and invalid-file tests run separately from the 571-assertion harness. The touch example is additional. No coverage percentage was measured.

## Backup and recovery

| Linux headless engine | File to file | SQLite to SQLite | File to SQLite | SQLite to file | Invalid files rejected |
|---|---|---|---|---|---|
| Chromium 158.0.8127.0 | Pass | Pass | Pass | Pass | 20 of 20 |
| Firefox 153.0 | Pass | Pass | Pass | Pass | 20 of 20 |
| Playwright WebKit 26.5 | Pass | Pass | Pass | Pass | 20 of 20 |

1. The test saved an EV/cobalt simulation and a filtered cobalt trade map through the interface. It used a custom folder, multiline notes, accents, CJK, emoji and text resembling markup. It downloaded the full workspace, checked schema 1, titles, IDs, dates, folder order, notes and saved view parameters, then closed the original context.
2. A new browser context or separate temporary database produced an empty export. The test used **Settings → Import backup**, checked the two-record confirmation, opened the saved scenario, verified its result and reloaded. The SQLite case also stopped and restarted the service on the destination database.
3. The test reopened the trade map, checked the material and three rows, downloaded the workspace again and compared the complete parsed JSON for equality. Independent transfers between modes also reloaded and compared the entire export.
4. Each engine and storage mode received malformed JSON, absent entries, schema versions 0 and 2, duplicate IDs, an empty ID, a null view, an impossible date, zero duration and a file of 4,000,001 bytes. After reload, the export still matched the original. A valid empty workspace and repeated imports caused no changes. An existing ID retained the local note. An unversioned entry without a note migrated to an empty note.
5. Chromium cancelled one import request before it reached SQLite and confirmed the previous state after reload. A separate Node test forced an insert failure mid-transaction and checked that records, folders and revision rolled back. Other cases cover interrupted reads, invalid UTF-8, mixed valid and invalid records, same content with distinct IDs, stale revisions and combined workspace limits.

The example test starts an older database without a revision table, checks that the original notebook survives migration and compares the served HTML with the standalone file after accounting for the storage flag. At 390 × 844 with touch emulation, it imports [the paired example](examples/Cobalt-investigation.json), reloads, reruns the 0-day and 30-day buffer scenarios, checks 9.4% and 6.2% annual-equivalent input exposure, selects a country and verifies the exported records.

## Data, calculations and interaction

The original 23 Node tests remain. The additional 22 tests cover validation, migration, merge limits, transactions, graph structure, report scope, concentration bounds, disruption assumptions, change flags and the paired example. The HTTP comparisons check agreement with the common calculation module. Separate arithmetic fixtures check expected values for HHI, unresolved shares, exposure and compatible environmental stage shares.

The build validated 19 quantitative series, 34 trade links, 27 environmental indicators and 45 source records. The source review compared all 34 trade amounts to the 11 importer tables and examined 11 large period changes. See [data methodology](DATA_METHODOLOGY.md) for the corrected observation, spot checks and limits of external verification.

The regression harness runs the production portable page in an isolated frame on a local HTTP origin. It exercises six product paths, map controls, country selection, evidence, periods, search, comparison, all three shock types, saved items and environmental filters. For each engine it checks 11 navigation sections and four additional states at 1440, 1024, 820, 768, 390 and 320 CSS pixels in both themes. The separate picker tests open the actual file URL and the Node service directly. The final runs recorded no unexpected console errors or crashes.

Chromium tests also exercised 18 keyboard dialog checks, focus return, map controls at six widths, processing shutdown labels, single-investigation export, full and filtered evidence downloads, and the opt-in investigation title. axe-core 4.14.1 scanned the 11 sections, a country profile and search in both themes.

## Downloaded reports

| Report view | CSV and JSON rows | PDF pages | Reference links |
|---|---:|---:|---:|
| Dashboard | 585 | 31 | 45 |
| Products | 327 | 17 | 20 |
| Filtered map | 117 | 9 | 16 |
| Country | 99 | 6 | 12 |
| Resources | 75 | 5 | 10 |
| Concentration | 549 | 29 | 45 |
| Environment | 287 | 15 | 19 |
| Comparison | 489 | 25 | 33 |
| EV cobalt scenario | 336 | 17 | 20 |
| **Total** | **2,864** | **154** | **220** |

The Chromium suite downloaded all three formats through the portable UI. Python compared the CSV and JSON rows in order and resolved each referenced source ID. PyMuPDF checked section names, generation and snapshot dates, selected values, text bounds, blank pages, replacement characters and link annotations against the JSON source lists. It did not fetch each destination or perform a pixel comparison of every page. The [scenario files](examples/) are the actual downloads.

## Performance observations

One Chromium run started with three records and imported 497 generated records with 3,500-character notes. The filter located the last matching record across the full history. The list initially displayed 24 records and expanded to 48 on request. A 501st entry was refused and a fresh export matched the 500-record workspace.

| Mode | Import 497 | Export 500 | Open saved list | Filter |
|---|---:|---:|---:|---:|
| Portable | 250 ms | 103 ms | 77 ms | 18 ms |
| SQLite | 440 ms | 88 ms | 65 ms | 19 ms |

Before pagination, opening the list took 487 ms and 476 ms respectively in an earlier run. Portable navigation to the dashboard heading took 689 ms in the report run. Downloading three formats together took 606–998 ms per view. These are single observations including automation waits. Device, cache, browser, load and filesystem can change them. No sustained-load or larger research-catalogue benchmark was conducted.

## Reproduction

The release used Debian 13, Node 24.24.0, npm 11.21.3, Playwright 1.62.1, Python 3.12.16 and PyMuPDF 1.26.6. Run from the extracted OpenTrace directory. Normal application use needs none of the test packages.

```sh
npm ci --no-audit --no-fund
npm run check
npm test
npm run catalogue
npm run build
npm ls --omit=dev --all
```

For a fresh test machine, install Playwright’s three browsers and their required system libraries. Use a Python virtual environment for the PDF checker. The example below assumes a Unix shell.

```sh
npx playwright install chromium firefox webkit
python -m venv ../opentrace-qa
. ../opentrace-qa/bin/activate
python -m pip install PyMuPDF==1.26.6
npm run test:browser -- chromium firefox webkit
npm run test:reports -- ../release-evidence
python tests/verify_reports.py ../release-evidence
npm run test:a11y
node tests/example.mjs
```

The standard Chromium download was blocked in the release environment. The actual browser commands used `CHROMIUM_PATH=/tmp/chromium` with a local Chromium 158 executable from @sparticuz/chromium. Firefox and the bundled headless WebKit executable ran through Playwright. The WebKit launcher reported missing GTK dependencies for its desktop shell. The headless engine completed the checks. Browser binaries are external test dependencies. To check a separately downloaded HTML file, pass its path as the first argument to `node tests/example.mjs`.

## Failures investigated and remaining gaps

- The earlier picker timeout was addressed by arming the chooser listener before the click. The save regression now waits for the asynchronous save dialog to close. All three engines completed the rerun.
- Early checks identified search naming, colour contrast, Escape handling, a missing single-record export control and an incorrect first-stage label for a refining scenario. The interface was corrected and the affected suites passed on rerun.
- A boundary test initially used a concentration interval whose lower bound was already above 2,500. The corrected 40/20/20 plus 20% residual case spans 2,400–2,800. A premature PDF check was repeated after all nine downloads finished.
- The Node log contains a short “Request failed Error” message from the intentional invalid-request test. The cancelled browser request can produce an expected network error. The tests check the resulting state.
- **No unresolved failure in the executed suites.** Native Safari, physical phones and tablets, screen-reader use, manual contrast certification, power loss, prolonged concurrent use, dependency vulnerability scanning and penetration testing were outside the executed checks. Browser file storage depends on profile, location and permissions. The review did not independently re-extract every upstream value. See [known limitations](KNOWN_LIMITATIONS.md) and [security and privacy](SECURITY_AND_PRIVACY.md).
