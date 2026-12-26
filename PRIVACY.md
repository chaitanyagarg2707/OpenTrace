# Privacy and storage

OpenTrace requires no account. It has no analytics, advertising, tracking pixels, background synchronisation or remote API keys. The research data, artwork, code, typefaces and map are bundled. Following a source link opens the publisher’s site in a new tab with no referrer. That site has its own data practices.

## What is saved

- The browser stores the appearance preference and the six most recent product IDs under the ot.light and ot.recent keys.
- Portable mode stores investigation titles, notes, dates, folders and view parameters under ot.notes. Browser rules for file URLs vary. Private windows, clearing site data or moving a file can remove access.
- Server mode writes investigations to `~/.opentrace/workspace.sqlite` by default. The OPENTRACE_HOME environment variable selects a different directory. Requests stay on the loopback interface. The workspace has no login. Other users or processes with access to this device or the running local service may be able to read it.
- Exported research reports include the selected scope and public observations. They omit notes. An unchanged reopened investigation can include its title by explicit choice. Full JSON backups and single-investigation exports include notes. Settings accepts a JSON backup of up to 4,000,000 bytes and merges new entry IDs. An existing entry with the same ID wins. No other file uploads are supported.

## Your controls

Use **Saved investigations → Edit** to change a title, note or folder. Use **Delete** and confirm to remove an entry. For a full reset, first export anything you wish to keep. Clear the relevant browser storage. In local server mode also stop the process and remove the SQLite workspace file if you intend to erase that workspace. Previously downloaded files and backups remain until you remove them separately.

Local files and notes are not encrypted by OpenTrace. Keep confidential supplier records out of shared profiles, exported backups and research screenshots. Device access controls and disk protection remain the user’s responsibility.


When you use **Export with notes**, share the resulting JSON only with someone who should read that investigation. Use **Export report** for a research summary without notes. Filtered Evidence Centre downloads contain source metadata.

A stale workspace prompts a reload. A full browser store may prevent saving even when the file is within the application limit. In a new browser or an empty server workspace, import a backup through Settings, inspect your notes, then reload before discarding the old copy. See [Security and privacy](SECURITY_AND_PRIVACY.md) for the local service assumptions.
