# Security and privacy review

OpenTrace 1.1.0 · 19 December 2026

## Which mode should I use?

Use the portable file for a demonstration and the loopback service for a persistent notebook. Both modes assume a trusted device and a single local user. Anyone able to access that browser profile, the database, the running service or downloaded backups may be able to read the notes. OpenTrace provides no login or encryption at rest. Avoid confidential data on shared devices.

| Data | Portable file | Local service |
|---|---|---|
| Research snapshot and map | Embedded in HTML | Same HTML and temporary SQLite reference tables |
| Titles, notes, view parameters, folders and dates | Browser key ot.notes | workspace.sqlite under OPENTRACE_HOME or ~/.opentrace |
| Appearance and recent products | Browser keys ot.light and ot.recent | Same browser keys on the server origin |
| Scenario calculation | In the browser | Browser result checked against the same-origin service |
| Downloaded files | User-selected browser download location | Same |

## Controls in this build

- **Loopback service.** Node listens on 127.0.0.1. The handler accepts the loopback IP or localhost with the configured port, checks Origin when supplied, and uses a fixed set of paths. The preview command accepts an additional loopback host port. There is no general file server. The HTML and database locations are chosen at startup.
- **Requests and storage.** Writes require the application header and JSON content type. Request bodies are capped at 4,000,000 bytes. The service uses bound SQL values, foreign keys and a transaction for replacements. SQLite rejects stale revisions. The browser checks for changes to the last read notebook before writing. A Web Lock serialises portable writers when available.
- **File import.** Only JSON backup files are accepted. The browser checks extension, byte count, UTF-8, schema, entity references, dates, limits and IDs, validates the combined candidate and skips existing IDs. It sends the merged notebook to SQLite in server mode. Selected file paths are never used as server paths.
- **Rendering.** Notes and titles use React text nodes. Source links come from the bundled catalogue and must have an HTTPS URL. Links open separately with no referrer. Download links use temporary object URLs. CSV cells are quoted and spreadsheet control prefixes receive a protective apostrophe. PDFs are generated from text rows with an embedded font.
- **HTTP responses.** The service sends no-store, nosniff and no-referrer headers. Its content policy limits connections to the same origin, restricts frames and forms and permits the embedded script and stylesheet. The raw file does not receive HTTP headers. The bundled HTML must be trusted.
- **Operational logs.** Normal startup prints the local URL. The request handler returns short status messages and logs error classes without request bodies or notes. No background synchronisation, analytics, remote fonts or third-party API keys are used. Opening a source explicitly visits its publisher.

## What was checked

The review covered the local read and write paths, request routing, request size checks, prepared values, workspace validation, normal rendering and handling of failed writes. The tests used temporary workspaces, stored literal markup-like notes, cancelled a save before the local request reached the service, simulated a failed SQLite insert and checked a stale revision. Browser tests watched for unexpected external HTTP requests during the exercised flows. See [TESTING.md](TESTING.md).

Runtime dependencies were inventoried with `npm ls --omit=dev --all`. The [inventory](tests/dependencies.txt) includes optional transitive packages. The lockfile pins versions and integrity metadata. Playwright and axe-core are development tools. The prebuilt Node service needs no external npm modules. The browser uses the bundled jsPDF text path. Optional HTML rendering packages are excluded from the build path.

## Limits and recovery

These checks provide functional evidence, without penetration testing, exploit analysis, dependency vulnerability scanning or a security certification. The application header and origin checks are not authentication. Keep the service on a trusted device and stop it when finished. The design does not support shared hosting.

Keep an offline copy before an upgrade. A failed SQLite transaction rolls back, but a lost response after a successful commit can leave the screen out of date. Reload and check the entries before retrying. An interrupted file read makes no change. A successful merge has no one-click undo. The previous backup is a recovery copy. Importing it into an existing notebook does not remove newer IDs. See [PRIVACY.md](PRIVACY.md) for deletion and transfer controls.

Technical references include the [SQLite transaction documentation](https://www.sqlite.org/lang_transaction.html) and [MDN on localStorage and file URLs](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage).
