# OpenTrace

**The Hidden Journey of Everything** · Local research edition 1.1.0 · 19 December 2026

Explore how a smartphone, electric vehicle, lithium-ion battery, solar panel, semiconductor or bag of coffee depends on materials and manufacturing stages around the world. This edition covers 65 named economies, 12 resources, two downstream industry inputs, 19 quantitative series, 34 import links and 27 environmental indicators. The evidence register has 45 entries.

### Live application

**[Launch OpenTrace](https://opentrace-web.pages.dev/)**

Explore the live application and its supply-chain intelligence, product exploration, risk analysis, environmental evidence and disruption simulation features.

**Source code:** [GitHub repository](https://github.com/chaitanyagarg2707/OpenTrace)

**Hosting:** Cloudflare Pages

![Dashboard](screenshots/OpenTrace-overview.jpg)

### Explore the interface

**Product exploration and supply-chain mapping**

| Product Explorer | Global Supply Chain Map |
|---|---|
| ![Product Explorer](screenshots/Product-explorer.jpg) | ![Supply Chain Map](screenshots/Supply-chain-map.jpg) |

**Risk and environmental intelligence**

| Risk Intelligence | Environmental Impact |
|---|---|
| ![Risk Intelligence](screenshots/Risk-intelligence.jpg) | ![Environmental Impact](screenshots/Environmental-impact.jpg) |

## Run it

**Quick start.** Extract the ZIP and open [dist/index.html](dist/index.html) in a recent desktop browser. No build, login, API key or network connection is needed. If a file preview disables JavaScript or storage, download it and open it in a regular browser window.

**Recommended for ongoing research.** Use Node.js 24 with its standard SQLite module. In a terminal inside the extracted OpenTrace directory, run

```sh
node dist/server.mjs
```

Visit [http://127.0.0.1:4180](http://127.0.0.1:4180). The prebuilt server has no external runtime packages. Keep the terminal open while using this mode. Stop it with Ctrl+C. If the port is busy, use `node dist/server.mjs --port 4181` and open the printed address. With npm installed, `npm start` is equivalent to the default launch.

The portable version uses browser storage. The server uses a local SQLite file. They have separate workspaces. Use **Settings → Export backup** and **Import backup** to move investigations. Export a backup before changing file paths or clearing site data.

## What you can investigate

The dashboard leads to six product graphs, a global map, resource histories, geographic concentration screens and study-specific environmental evidence. Compare two or three products, run a conditional supply shock, follow its process links, and export the underlying evidence. Global search also finds economies, companies and saved investigations.

The application uses a dated research snapshot. Country output does not identify a particular buyer. Curves show reported trading partners. Geographic concentration describes a distribution, and the simulator estimates direct input exposure. Neither measure predicts company losses. Check study boundaries before comparing environmental figures.

## Try a two-minute investigation

1. In **Product explorer**, open **Electric vehicle** and select **Cobalt**. Follow the cathode, cell and pack links. Select a blue source to see its scope.
2. Open the map and select **Cobalt**. Switch between **Production** and **Trade**. Click DR Congo or choose it from the country list. Trade links refer to customs partners.
3. Open **Resource intelligence** and compare cobalt extraction with processing. Check the estimates, named producers, unresolved shares and evidence. **Risk intelligence** shows the assumptions behind each score.
4. Open **Disruption simulator**. Select the electric vehicle, cobalt extraction and DR Congo. Set a 50% output cut for 90 days with zero buffer. Run the simulation. The annual equivalent is 9.4% of the reported cobalt mine-production base. A 30-day buffer lowers it to about 6.2%. These values describe input exposure only.
5. Choose **Save**, name a folder and add a note. Reopen the scenario in **Saved investigations**. Select **Export report** to create PDF, CSV or JSON. The three files in [examples](examples/) illustrate the original zero-buffer scenario.
6. Compare the EV and battery, then inspect their environmental studies. Read the functional units before interpreting the numbers. Use Ctrl+K or ⌘K to search across the workspace.

### Open the completed example

Import [Cobalt-investigation.json](examples/Cobalt-investigation.json) in **Settings**. Reopen the two cases in **Saved investigations** and compare the 0-day and 30-day buffers. [Read the findings](examples/Investigation.md) or open the [example PDF](examples/EV-cobalt.pdf). The original unversioned [single-case backup](examples/Example-investigation.json) remains available for compatibility tests.

![Simulated input exposure](screenshots/Disruption-simulator.jpg)

### Back up your work

Select **Settings → Export backup** to copy all investigations and folders, including private notes. **Export with notes** on a saved card produces a one-investigation backup. **Export report** produces public research rows without notes. When reopening an unchanged investigation, you can opt in to including its title.

Imports merge by exact ID. OpenTrace keeps the local copy on a conflict and displays counts. Files with duplicate IDs or invalid records are rejected as a unit. Reload before retrying if the workspace changed. Browser settings and evidence files are separate from investigation backups.

## Technology

React and TypeScript render the interface. D3 and TopoJSON draw the local SVG map. esbuild embeds the data, artwork, flags, typefaces and JavaScript in a single HTML file. Reports use jsPDF and shared rows for CSV and JSON. The Node 24 service embeds the same analysis code and persists the workspace with node:sqlite. The prebuilt application runs offline. Opening a cited publication takes you to its publisher.

## Develop and test

Use Node 24 and npm. Dependency installation requires network access or a populated npm cache. The package lock records the versions used.

```sh
npm ci
npm run check
npm test
npm run build
npm run catalogue
npm start
```

A rebuild regenerates both files in dist. For development, edit src or data, rebuild and refresh. To run a separate test workspace, set OPENTRACE_HOME to a new directory before starting the service. With Playwright browsers installed, use `npm run test:browser -- chromium firefox webkit`, `npm run test:reports` and `npm run test:a11y`. Restart the local server after rebuilding. See [TESTING.md](TESTING.md) for the browser suite and [DATA_METHODOLOGY.md](DATA_METHODOLOGY.md) for the import format.

## Reference

- [TECHNICAL.md](TECHNICAL.md) describes the code, database, API and distribution options.
- [DATA_SOURCES.md](DATA_SOURCES.md) lists every source and extracted trade link.
- [DATA_METHODOLOGY.md](DATA_METHODOLOGY.md) explains measures and update steps.
- [RISK_METHODOLOGY.md](RISK_METHODOLOGY.md) explains concentration, uncertainty and scenarios.
- [TESTING.md](TESTING.md) records the checks run and their limits.
- [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) defines the research boundaries.
- [SECURITY_AND_PRIVACY.md](SECURITY_AND_PRIVACY.md) covers local access, backups and security limits.
- [PRIVACY.md](PRIVACY.md) explains your storage controls.
- [RELEASE_NOTES.md](RELEASE_NOTES.md) summarises the changes in this version.
- [Screenshots](screenshots/) show major modules, phone and tablet layouts. [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) contains software notices.

No account, paid service or private user data is included.

