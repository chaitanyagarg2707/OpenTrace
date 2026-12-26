import * as D from "./engine";
export type Page =
  | "dashboard"
  | "products"
  | "map"
  | "resources"
  | "risk"
  | "environment"
  | "simulator"
  | "compare"
  | "evidence"
  | "saved"
  | "settings"
  | "country";
export const pageNames: Record<Page, string> = {
  dashboard: "Global dashboard",
  products: "Product explorer",
  map: "Supply chain map",
  resources: "Resource intelligence",
  risk: "Risk intelligence",
  environment: "Environmental impact",
  simulator: "Disruption simulator",
  compare: "Product comparison",
  evidence: "Evidence centre",
  saved: "Saved investigations",
  settings: "Settings",
  country: "Country profile",
};
export type View = {
  page: Page;
  p: string;
  sid: string;
  cc: string;
  compare: string[];
  scenario: D.Scenario;
  ran: boolean;
  map: D.MapState;
  filters?: {
    stage?: string;
    impact?: string;
    region?: string;
    year?: string;
    band?: string;
    trace?: string;
    graphStage?: string;
  };
};
export const initial: View = {
  page: "dashboard",
  p: "",
  sid: "lithium",
  cc: "CN",
  compare: ["ev", "battery"],
  scenario: D.defaultScenario(),
  ran: false,
  map: D.initialMap,
};
export type Entry = {
  id: string;
  title: string;
  note: string;
  folder: string;
  date: string;
  view: View;
};
export type Notebook = { entries: Entry[]; folders: string[] };
export const empty: Notebook = { entries: [], folders: ["Research"] };
export const MAX_BYTES = 4_000_000;
export const SCHEMA = 1;
export class WorkspaceError extends Error {}
function requireValue(ok: unknown, message: string): asserts ok {
  if (!ok) throw new WorkspaceError(message);
}
const text = (s: unknown, l: number) =>
  typeof s === "string" && s.length <= l && !/[\u0000\uD800-\uDFFF]/u.test(s);
const fields = (v: unknown, keys: string) =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.split(" ").includes(k));
const bands = ["High", "Moderate", "Lower", "Uncertain"];
function validDate(date: string) {
  if (
    !text(date, 40) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(date) ||
    !Number.isFinite(Date.parse(date))
  )
    return false;
  return new Date(date).toISOString().slice(0, 19) === date.slice(0, 19);
}
export function validateNotebook(n: Notebook) {
  requireValue(
    fields(n, "entries folders") &&
      Array.isArray(n.entries) &&
      Array.isArray(n.folders),
    "Expected a notebook with entries and folders.",
  );
  requireValue(
    n.entries.length <= 500 && n.folders.length <= 80,
    "Workspace limit exceeded. Keep at most 500 investigations and 80 folders.",
  );
  requireValue(
    n.folders.length > 0 &&
      n.folders.every((f) => text(f, 60) && f.trim()) &&
      D.unique(n.folders).length === n.folders.length,
    "Folders must be named and unique (up to 60 characters).",
  );
  const ids = new Set<string>();
  for (const [index, x] of n.entries.entries()) {
    const issue = "Investigation " + (index + 1);
    requireValue(
      fields(x, "id title folder date note view") &&
        text(x.id, 100) &&
        x.id.trim() &&
        text(x.title, 120) &&
        x.title.trim() &&
        text(x.note, 5000) &&
        n.folders.includes(x.folder) &&
        validDate(x.date),
      issue + " has an invalid ID, title, note, folder or UTC date.",
    );
    requireValue(
      !ids.has(x.id),
      "Duplicate investigation ID in this file. Each ID must occur once.",
    );
    ids.add(x.id);
    const v = x.view;
    requireValue(
      fields(v, "page p sid cc compare scenario ran map filters") &&
        typeof v.page === "string" &&
        Object.hasOwn(pageNames, v.page) &&
        typeof v.p === "string" &&
        (!v.p || D.prod(v.p)) &&
        D.countries.includes(v.cc) &&
        D.getSeries(v.sid) &&
        Array.isArray(v.compare) &&
        v.compare.length >= 2 &&
        v.compare.length <= 3 &&
        v.compare.every((id) => D.prod(id)) &&
        D.unique(v.compare).length === v.compare.length &&
        typeof v.ran === "boolean",
      issue + " has an invalid view or selection.",
    );
    const f = v.map;
    requireValue(
      fields(f, "dx dy zoom layer cc material stage band coverage") &&
        [f.dx, f.dy, f.zoom].every(Number.isFinite) &&
        f.zoom >= 1 &&
        f.zoom <= 8 &&
        Math.abs(f.dx) <= 4000 &&
        Math.abs(f.dy) <= 1800 &&
        D.layers.includes(f.layer) &&
        (f.cc === "" || D.countries.includes(f.cc)) &&
        (f.material === "" || D.mat(f.material)) &&
        ["", ...bands].includes(f.band) &&
        ["", "Numeric", "Context"].includes(f.coverage) &&
        ["", ...D.mapStages].includes(f.stage),
      issue + " has an invalid map.",
    );
    if (v.page === "country")
      requireValue(
        D.countriesFor(v.p).includes(v.cc),
        issue + " has an unrelated country.",
      );
    if (v.page === "map")
      requireValue(
        (!f.material || D.inProduct(v.p, f.material)) &&
          (!f.cc || D.countriesFor(v.p).includes(f.cc)),
        issue + " has an unrelated map selection.",
      );
    const q = v.filters;
    if (q !== undefined)
      requireValue(
        fields(q, "stage impact region year band trace graphStage") &&
          Object.values(q).every((y) => text(y, 60)) &&
          (!q.region || D.countries.includes(q.region)) &&
          (!q.impact || D.mat(q.impact)) &&
          (!q.trace ||
            (q.trace !== v.p && D.upstream(v.p).includes(q.trace))) &&
          (!q.band || bands.includes(q.band)) &&
          (!q.stage || D.indicators.some((i) => i.stage === q.stage)) &&
          (!q.year ||
            D.getSeries(v.sid).years.some((y) => String(y) === q.year)) &&
          (!q.graphStage ||
            D.upstream(v.p).some((n) => D.phase(n) === q.graphStage)),
        issue + " has invalid filters.",
      );
    requireValue(
      fields(v.scenario, "product target cc type severity days buffer") &&
        (v.page !== "simulator" || v.scenario.product === v.p) &&
        (v.scenario.type !== "Temporary shutdown" ||
          v.scenario.severity === 100),
      issue + " has an invalid scenario.",
    );
    try {
      D.simulate(v.scenario);
    } catch {
      throw new WorkspaceError(
        issue + " has invalid scenario inputs or an unavailable baseline.",
      );
    }
  }
  return n;
}
export function serializeBackup(book: Notebook) {
  validateNotebook(book);
  const json = JSON.stringify({
    schemaVersion: SCHEMA,
    folders: book.folders,
    entries: book.entries,
  });
  requireValue(
    new TextEncoder().encode(json).byteLength <= MAX_BYTES,
    "The combined workspace exceeds 4 MB. Shorten notes or use Export with notes for individual records.",
  );
  return json;
}
export function parseBackup(value: unknown) {
  requireValue(
    fields(value, "schemaVersion entries folders"),
    "Unrecognized backup structure. Select a JSON backup exported by OpenTrace.",
  );
  const n = value as Notebook & { schemaVersion?: number };
  // Only the original, unversioned 1.0 notebook and the current schema are accepted.
  if (Object.hasOwn(n, "schemaVersion"))
    requireValue(
      n.schemaVersion === SCHEMA,
      "Unsupported backup version. This release reads schema 1 and original unversioned backups.",
    );
  requireValue(
    Array.isArray(n.entries) && Array.isArray(n.folders),
    "This backup needs both entries and folders.",
  );
  requireValue(
    n.entries.length <= 500,
    "This backup exceeds 500 investigations.",
  );
  const entries = n.entries.map((x) =>
    x && typeof x === "object" && !Object.hasOwn(x, "note")
      ? { ...x, note: "" }
      : x,
  );
  return validateNotebook({
    entries,
    folders: !entries.length && !n.folders.length ? ["Research"] : n.folders,
  });
}
export async function prepareImport(book: Notebook, file: File) {
  requireValue(
    file.name.toLowerCase().endsWith(".json"),
    "Choose an OpenTrace .json backup.",
  );
  requireValue(
    file.size <= MAX_BYTES,
    "File exceeds the 4,000,000-byte backup limit.",
  );
  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw new WorkspaceError(
      "Could not read this file. Select a complete UTF-8 backup and try again.",
    );
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new WorkspaceError(
      "Invalid or incomplete JSON. Check the backup file.",
    );
  }
  const incoming = parseBackup(data);
  const existing = new Set(book.entries.map((x) => x.id));
  const fresh = incoming.entries.filter((x) => !existing.has(x.id));
  const merged = {
    folders: D.unique([...book.folders, ...incoming.folders]),
    entries: [...book.entries, ...fresh],
  };
  serializeBackup(merged);
  return {
    merged,
    added: fresh.length,
    skipped: incoming.entries.length - fresh.length,
    folders: merged.folders.length - book.folders.length,
  };
}
export async function mergeBackup(book: Notebook, file: File) {
  return (await prepareImport(book, file)).merged;
}
export const serverMode = () =>
  document.documentElement.dataset.backend === "local";
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem("ot." + key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeLocal(key: string, v: unknown) {
  localStorage.setItem("ot." + key, JSON.stringify(v));
}
let revision: string | null = null;
const stale =
  "Workspace changed in another tab. Reload before editing or importing.";
export async function readBook(): Promise<Notebook> {
  if (!serverMode()) {
    revision = localStorage.getItem("ot.notes");
    return revision === null ? empty : validateNotebook(JSON.parse(revision));
  }
  const r = await fetch("/api/investigations");
  if (!r.ok) throw new WorkspaceError("Could not read local database");
  revision = r.headers.get("ETag");
  return validateNotebook(await r.json());
}
export async function saveBook(n: Notebook) {
  serializeBackup(n);
  const body = JSON.stringify(n);
  if (!serverMode()) {
    const commit = () => {
      requireValue(localStorage.getItem("ot.notes") === revision, stale);
      localStorage.setItem("ot.notes", body);
      revision = body;
    };
    if (navigator.locks)
      return navigator.locks.request("opentrace-notes", commit);
    return commit();
  }
  requireValue(revision, stale);
  const r = await fetch("/api/investigations", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-OpenTrace": "workspace",
      "If-Match": revision,
    },
    body,
  });
  requireValue(r.status !== 409, stale);
  requireValue(r.ok, "Database write failed. Reload to check the saved state.");
  revision = r.headers.get("ETag");
}
