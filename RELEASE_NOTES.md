# OpenTrace 1.1.0

Released 19 December 2026 · Local research edition

## Changes that affect saved work

- Backups are versioned. OpenTrace reads the original unversioned format and schema 1. It validates the full candidate before saving and reports new and skipped records. Existing IDs win conflicts.
- Local database writes use a revision check. Portable writes compare the stored notebook and use Web Locks when available. If the workspace changes, reload before editing.
- Use **Export with notes** on one investigation or **Export backup** for all folders. The research report omits notes and offers an optional title on a reopened investigation.
- The saved list shows 24 records at a time. Search covers the full notebook.

## Changes that affect interpretation

- The updated German coffee-import observation for Vietnam is 185,002,000 kg in 2024. See [the source review](DATA_METHODOLOGY.md#release-checks-and-corrections).
- The API returns null for suppressed concentration scores. The matrix shows the observation period and unresolved share. The 20% rule and exposure formula are unchanged.
- Switching shock type preserves the selected production stage when possible. The first path label distinguishes processing, capacity and bilateral trade.
- Product graphs can be filtered by input stage. The selected input can open a focused map. Country selections on the map include matching evidence links. Comparisons show the stage period and environmental study boundary.

## Upgrade

Export the old notebook before replacing the application. Portable users should open the new HTML and import the backup if the browser opens a separate workspace. Server users should stop the service, retain a copy of the database, replace both distribution files together and restart with Node 24. The service adds a one-row revision table alongside existing folders and investigations. Reload older browser tabs. No reinstall is needed for the prebuilt files.

See [verification](TESTING.md) and [remaining limitations](KNOWN_LIMITATIONS.md).
