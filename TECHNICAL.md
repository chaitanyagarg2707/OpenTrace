# Architecture

OpenTrace has two local operating modes built from one TypeScript codebase. The browser can run the full analysis from a single HTML file. The Node service provides a loopback API, local relational storage and independent execution of scenario calculations. This keeps the research usable offline and limits setup to one optional runtime.

## Application structure

| Location | Responsibility |
|---|---|
| src/main.tsx | React application shell, navigation, theme, recent products, dialogs and view transitions |
| src/ui.tsx | Accessible native controls, evidence inspector, annotations and shared visual components |
| src/explore.tsx | Dashboard, products, directed paths, country pages and map filters |
| src/map.tsx | Natural Earth map via TopoJSON and D3, SVG projection, layered markers, partner links and pan/zoom |
| src/analysis.tsx | Resource history, vulnerability matrix, heatmap, study cards, comparison and disruption controls |
| src/research.tsx | Evidence filters, search, investigations, folders and backup controls |
| src/engine.ts | Data integration, validation, directed traversal, HHI bounds, simulation and evidence lookup |
| src/storage.ts | Validated view snapshots, browser storage, backup reader and local API client |
| src/server.ts | Node HTTP service, request checks, SQLite relations and transactions |
| src/reports.ts | Shared report rows used for PDF, CSV and JSON |
| tools | Build, TSV normalization and evidence catalogue generation |
| tests | Node tests and a browser regression harness |

esbuild inlines the React runtime, Lucide icons, selected flags, Inter font, the geographic topology, local artwork and the JSON data. jsPDF uses an embedded Open Sans font and a text-based layout. Its optional HTML-rendering modules are unused. Build time validation rejects inconsistent sources, missing measurements, invalid graph links and cycles. The presentation does not fetch data from a third party.

## Data model

Stable identifiers join products, inputs, components and stage labels. A directed edge identifies origin, destination, use and evidence. Time and geography for technology relationships come from that evidence. There is no inferred shipment quantity. Roles associate a reporting economy with a named process and a source. Trade is a separate relation with identified exporter, importer, commodity form, observation period, reported quantity and unit. Source metadata includes retrieval, limitations and methodology. Environmental observations retain functional unit, boundary and case.

The SQLite service rebuilds temporary source, region, node, edge, series, production, trade, company, facility and indicator tables from the versioned snapshot at startup. The facility table is intentionally empty. No verified facility coordinates were required to place a country. Region and year have an index. Production uses a compound series, economy and year key. SQLite enforces referential integrity.

Folders and investigation records persist in the database. A view snapshot includes selected entities, comparison IDs, optional filters, map transform, scenario parameters and whether the user ran the simulation. An immediate transaction replaces a validated notebook as one unit. A persistent one-row workspace_revision table tracks successful writes. The single-user design assumes one active editor. Scenarios and risks are recalculated from the installed snapshot. Existing investigations do not freeze data against later upgrades.

## Local HTTP contract

| Method | Path | Result |
|---|---|---|
| GET | / or /index.html | Application in local database mode |
| GET | /api/catalog | Product, material, relationship, observation and evidence records |
| GET | /api/country/AU | Example for Australia. Replace AU with another included ISO alpha-2 code |
| GET | /api/risks | Series calculations and bounds |
| POST | /api/scenario | Validated model result, including direct links and reachable products |
| GET | /api/investigations | Current notebook |
| PUT | /api/investigations | Transactional replacement of the current notebook |

JSON writes require the application header `X-OpenTrace: workspace` and `Content-Type: application/json`. Payloads are limited to 4,000,000 bytes. The server binds only to 127.0.0.1, validates the host and checks the Origin header when present. The development command permits a separate loopback preview port. Use the normal start command for everyday work. Requests use no bearer tokens or third-party keys. Database writes use prepared values. Responses disable caching. The server logs startup and error classes without note contents. Server-mode simulations compare the model fields returned by the service with the client calculation before display. The localised scope label is excluded from equality because browser and Node locale tables can differ.

### Reading and writing the workspace

GET /api/investigations reads the notebook and its quoted revision in one SQLite transaction. The client sends the returned ETag as If-Match on PUT. The service validates the entire notebook and the compact backup size before entering BEGIN IMMEDIATE. Inside that transaction it checks the revision, replaces folders and entries, increments the revision, then commits. A failed insert rolls back the replacement and revision. Stale edits return 409. A missing If-Match is treated as revision zero for initial compatibility. Always send the current tag. The revision table is created on first startup alongside any existing version 1.0 tables.

Portable mode compares the stored ot.notes text with the last read or written value. It uses an exclusive Web Lock when available, followed by one localStorage.setItem for the notebook. A mismatch requires a reload. Without Web Locks the check and write are separate operations. The application prevents overlapping writes from the same editor, disables saving and backup controls after a failed initial read, and updates its in-memory notebook only after the write succeeds.

### Backup contract

The exported JSON envelope contains schemaVersion 1, folders and entries. Original unversioned files are accepted through an explicit legacy path. A missing note becomes an empty string. Filters may be absent. Two empty arrays initialise the Research folder. Other declared versions, unknown fields, duplicate IDs, invalid UTC timestamps, invalid scenarios and unknown entities are rejected. An empty file is invalid JSON.

- The limits are 4,000,000 UTF-8 bytes, 500 investigations and 80 folders. The merged candidate must also fit. The serializer measures the compact envelope before saving, so the exporter cannot produce an oversized backup from a newly saved notebook.
- Titles have at most 120 UTF-16 code units, IDs 100, folders 60 and notes 5,000. IDs, folder names and titles must contain non-whitespace characters. Entry dates are UTC timestamps from the editor.
- Existing IDs win even if notes differ. Distinct IDs are preserved even with identical content. Existing folders retain their order, followed by unique incoming names. Existing entries precede new ones. Empty or repeated imports with no additions skip the write.
- The file picker reads UTF-8 locally and validates the entire file and proposed merge. Navigating away during the read cancels the pending import. After a connection failure, reload to distinguish an uncommitted write from a lost acknowledgement.

### Build and export flow

Run `npm ci`, `npm run check`, `npm test`, `npm run build` and `npm run catalogue` in the source folder. The build and server startup run the same catalogue checks. The catalogue generator also reports unusually large changes without rewriting observations. The browser holds the analytical snapshot in memory. Saved investigations render 24 at a time, with filtering across the full notebook. The map uses stable series IDs to select rows for reports.

Reports carry scope, generation day in UTC, snapshot date and a source register. Structured selection metadata includes the relevant parameters of the active view. The PDF places a row on the next page when it will not fit. Unsupported glyphs use Unicode code point notation. CSV is UTF-8 with a BOM, quoted fields and a protective apostrophe for spreadsheet control prefixes. Private notes travel only in investigation exports. Evidence Centre exports its filtered metadata array separately.

## Distribution

The static artifact can be served alone by an internal static host over HTTPS with JavaScript, embedded fonts, data images and local storage enabled. Only distribute dist/index.html for this configuration. Browser storage is then per origin and profile. The included development HTTP service is a single-user local application. Multi-user hosting would require authentication, user-isolated storage, concurrency control, TLS and deployment review. No hosting registration, cloud upload of investigations or publication is involved in this release.

An SVG map and in-memory graph are adequate at this scale. No external tile service, geospatial database, task queue or scheduled billing is needed. A larger catalogue would warrant precomputed graph indices and paged tables. The chart series and reports intentionally share one analytical module to avoid divergent calculations.

