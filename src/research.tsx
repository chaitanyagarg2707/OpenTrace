import { useState, useRef } from "react";
import {
  FolderPlus,
  Bookmark,
  BookOpen,
  ChevronRight,
  Folder,
  Download,
  Database,
  Search,
  Info,
  Trash2,
  Edit3,
  Upload,
} from "lucide-react";
import * as D from "./engine";
import {
  Entry,
  Notebook,
  pageNames,
  serverMode,
  prepareImport,
  serializeBackup,
  WorkspaceError,
  View,
} from "./storage";
import {
  Header,
  ProductSelect,
  useApp,
  Tag,
  Panel,
  Select,
  Filter,
  Modal,
  Source,
  Note,
  emptyMessage,
} from "./ui";
import { download } from "./reports";
export function Evidence() {
  const { v, inspect, update } = useApp(),
    [q, Q] = useState(""),
    [m, M] = useState(""),
    [cc, C] = useState(""),
    [publisher, P] = useState(""),
    [year, Y] = useState("");
  const records = D.evidence(v.p, m, cc).filter(
    (s) =>
      (!publisher || publisher === s.publisher) &&
      (!year || s.period.includes(year) || s.date.startsWith(year)) &&
      Object.values(s).join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  const years = D.unique(
    D.sources.flatMap(
      (s) => (s.date + " " + s.period).match(/(?:19|20)\d\d/g) || [],
    ),
  )
    .sort()
    .reverse();
  return (
    <>
      <Header
        title="Evidence centre"
        sub="Inspect source methods, reporting periods and limitations."
        report={false}
        save={false}
      >
        <Filter query={q} set={Q} placeholder="Search evidence" />
      </Header>
      <div className="filters">
        <ProductSelect all />
        <Select
          label="Evidence input"
          list={D.materials}
          value={m}
          set={M}
          all="All inputs"
        />
        <Select
          label="Evidence country"
          list={D.countries.map((id) => ({ id, name: D.country(id) }))}
          value={cc}
          set={C}
          all="All countries"
        />
        <Select
          label="Publisher"
          list={D.unique(D.sources.map((s) => s.publisher)).sort()}
          value={publisher}
          set={P}
          all="All publishers"
        />
        <Select
          label="Year"
          list={years}
          value={year}
          set={Y}
          all="All years"
        />
        <button
          className="text"
          onClick={() => {
            Q("");
            M("");
            C("");
            P("");
            Y("");
            update({ p: "" });
          }}
        >
          Clear filters
        </button>
      </div>
      <Panel
        title={records.length + " source records"}
        action={
          <button
            className="text"
            onClick={() =>
              download(
                "evidence.json",
                JSON.stringify(records, null, 2),
                "application/json",
              )
            }
          >
            <Download />
            JSON
          </button>
        }
      >
        {records.map((s) => (
          <button
            className="record evidenceRow"
            onClick={() => inspect(s.id)}
            key={s.id}
          >
            <BookOpen />
            <div>
              <b>{s.title}</b>
              <small>
                {s.publisher} · {s.period}
              </small>
            </div>
            <Tag s={s.kind} />
            <ChevronRight />
          </button>
        ))}
        {!records.length &&
          emptyMessage(
            "No matching evidence. Remove a filter or try a different term.",
          )}
      </Panel>
      <Note>
        Year matches explicit publication and reference years. Country filters
        use named production, trade, industry and study records. Calculations,
        hypothetical scenarios and illustrative assumptions are identified
        alongside their inputs.
      </Note>
    </>
  );
}
export function viewTitle(v: View) {
  const value =
    v.page === "compare"
      ? v.compare.map(D.name).join(" vs ")
      : v.page === "country"
        ? D.country(v.cc)
        : v.page === "resources"
          ? D.seriesName(D.getSeries(v.sid))
          : v.page === "simulator"
            ? D.name(v.scenario.product) +
              " · " +
              D.country(v.scenario.cc) +
              " " +
              v.scenario.severity +
              "%"
            : v.p
              ? D.name(v.p)
              : "Global";
  return value + " · " + pageNames[v.page];
}
export function Edit({
  entry,
  close,
  folderOnly = false,
}: {
  entry?: Entry;
  close: () => void;
  folderOnly?: boolean;
}) {
  const { v, book, persist, notify } = useApp();
  const [title, T] = useState(entry?.title || viewTitle(v)),
    [note, N] = useState(entry?.note || ""),
    [folder, F] = useState(entry?.folder || book.folders[0]),
    [newFolder, B] = useState("");
  const [error, A] = useState("");
  return (
    <Modal
      title={
        folderOnly
          ? "New folder"
          : entry
            ? "Edit investigation"
            : "Save investigation"
      }
      close={close}
    >
      <form
        className="pad stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const name = newFolder.trim();
          if ((folderOnly || !folder) && !name)
            return A("Enter a folder name.");
          if (name && book.folders.includes(name))
            return A("That folder already exists.");
          const folders = name ? [...book.folders, name] : book.folders;
          const x: Entry = {
            id: entry?.id || crypto.randomUUID(),
            title: title.trim(),
            folder: name || folder,
            note,
            date: new Date().toISOString(),
            view: entry?.view || v,
          };
          if (!x.title && !folderOnly) return A("Enter a title.");
          const saved = await persist(
            {
              entries: folderOnly
                ? book.entries
                : [x, ...book.entries.filter((y) => y.id !== x.id)],
              folders,
            },
            A,
          );
          if (saved) {
            close();
            notify(folderOnly ? "Folder created" : "Investigation saved");
          }
        }}
      >
        {!folderOnly && (
          <>
            <label>
              Title
              <input
                required
                maxLength={120}
                value={title}
                onChange={(e) => T(e.target.value)}
              />
            </label>
            <label>
              Folder
              <Select
                label="Save folder"
                value={folder}
                list={book.folders}
                all="+ New folder"
                set={(f) => {
                  F(f);
                  B("");
                }}
              />
            </label>
          </>
        )}
        {(!folder || folderOnly) && (
          <label>
            New folder name
            <input
              required
              maxLength={60}
              value={newFolder}
              onChange={(e) => B(e.target.value)}
            />
          </label>
        )}
        {!folderOnly && (
          <label>
            Personal notes
            <textarea
              rows={5}
              maxLength={5000}
              value={note}
              onChange={(e) => N(e.target.value)}
              placeholder="What should you revisit?"
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="btn primary">
          {folderOnly ? "Create folder" : "Save investigation"}
        </button>
      </form>
    </Modal>
  );
}
export function Saved() {
  const { book, edit, persist, restore, notify, ready } = useApp();
  const [folder, F] = useState(""),
    [q, Q] = useState(""),
    [adding, A] = useState(false),
    [del, B] = useState<Entry>(),
    [deleteError, setDeleteError] = useState("");
  const [limit, show] = useState(24);
  const results = book.entries.filter(
    (x) =>
      (!folder || x.folder === folder) &&
      (x.title + " " + x.note).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <Header
        title="Saved investigations"
        sub={
          serverMode()
            ? "Private to your local SQLite workspace."
            : "Saved in this browser. Use Settings to back up your work."
        }
        save={false}
        report={false}
      >
        <button
          className="btn primary"
          disabled={!ready}
          onClick={() => A(true)}
        >
          <FolderPlus />
          New folder
        </button>
      </Header>
      <div className="filters">
        <Filter
          query={q}
          set={(term) => {
            show(24);
            Q(term);
          }}
          placeholder="Search titles and notes"
        />
        <Select
          label="Folder"
          list={book.folders}
          value={folder}
          set={(value) => {
            show(24);
            F(value);
          }}
          all="All folders"
        />
      </div>
      <div className="two">
        {results.slice(0, limit).map((x) => (
          <Panel
            key={x.id}
            title={
              <>
                <Bookmark />
                {x.title}
              </>
            }
            action={<Tag s={x.folder} />}
          >
            <div className="stack">
              <small>
                {pageNames[x.view.page]} ·{" "}
                {new Date(x.date).toLocaleDateString()}
              </small>
              <p className="notes">{x.note || "No notes yet."}</p>
              <div className="row wrap">
                <button className="btn primary" onClick={() => restore(x)}>
                  Reopen
                </button>
                <button className="btn" onClick={() => edit(x)}>
                  <Edit3 />
                  Edit
                </button>
                <button
                  className="text"
                  onClick={() => {
                    try {
                      download(
                        "OpenTrace-investigation.json",
                        serializeBackup({ folders: [x.folder], entries: [x] }),
                        "application/json",
                      );
                    } catch {
                      notify(
                        "Could not prepare this investigation for download.",
                      );
                    }
                  }}
                  title="Includes this investigation’s private notes"
                >
                  <Download />
                  Export with notes
                </button>
                <button
                  className="text"
                  onClick={() => {
                    setDeleteError("");
                    B(x);
                  }}
                >
                  <Trash2 />
                  Delete
                </button>
              </div>
            </div>
          </Panel>
        ))}
      </div>
      {results.length > limit && (
        <button className="btn" onClick={() => show(limit + 24)}>
          Show more · {limit} of {results.length}
        </button>
      )}
      {!results.length &&
        emptyMessage(
          "Nothing saved here yet. Choose Save on a map, product or analysis to start an investigation.",
        )}
      {adding && <Edit folderOnly close={() => A(false)} />}
      {del && (
        <Modal title="Delete investigation?" close={() => B(undefined)}>
          <div className="pad stack">
            <p>This removes “{del.title}” and its notes from this workspace.</p>
            {deleteError && <p role="alert">{deleteError}</p>}
            <button
              className="btn"
              onClick={async () => {
                if (
                  await persist(
                    {
                      ...book,
                      entries: book.entries.filter((x) => x.id !== del.id),
                    },
                    setDeleteError,
                  )
                ) {
                  B(undefined);
                  notify("Investigation deleted");
                }
              }}
            >
              Confirm delete
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Settings() {
  const { light, theme, book, persist, ready } = useApp();
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [problem, setProblem] = useState("");
  function exportBackup() {
    setProblem("");
    setStatus("");
    try {
      download(
        "OpenTrace-backup.json",
        serializeBackup(book),
        "application/json",
      );
      setStatus("Backup prepared. Keep the downloaded JSON private.");
    } catch (e) {
      setProblem(
        e instanceof WorkspaceError
          ? e.message
          : "Backup could not be created. Check browser downloads.",
      );
    }
  }
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Header
        title="Settings"
        sub="Manage appearance, saved data and local storage."
        save={false}
        report={false}
      />
      <Panel title="Appearance">
        <div className="between">
          <p>{light ? "Light" : "Dark"} theme</p>
          <button className="btn" onClick={theme}>
            Use {light ? "dark" : "light"} theme
          </button>
        </div>
      </Panel>
      <Panel title="Investigation backups">
        <div className="stack">
          <p>
            {book.entries.length} saved investigations across{" "}
            {book.folders.length} folders.{" "}
            {serverMode()
              ? "Notes are stored in the local server’s SQLite file."
              : "This browser stores your notes. File moves and private browsing can affect access."}{" "}
            Backups are plain JSON and may contain private notes. Import merges
            entries by ID. Existing copies always take priority.
          </p>
          <small id="backup-help">
            Choose a JSON backup up to 4 MB. Original and schema 1 files are
            supported. The combined workspace can hold 500 investigations and 80
            folders.
          </small>
          <div className="row wrap">
            <button
              className="btn"
              disabled={busy || !ready}
              onClick={exportBackup}
            >
              <Download /> Export backup
            </button>
            <button
              className="btn"
              disabled={busy || !ready}
              aria-describedby="backup-help"
              onClick={() => input.current?.click()}
            >
              <Upload /> Import backup
            </button>
            <input
              hidden
              type="file"
              aria-label="Backup file"
              ref={input}
              accept=".json,application/json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f || busy || !ready) return;
                setStatus("");
                setProblem("");
                setBusy(true);
                try {
                  const { merged, added, skipped, folders } =
                    await prepareImport(book, f);
                  if (!input.current) return;
                  if (
                    (added || folders) &&
                    !(await persist(merged, setProblem))
                  )
                    return;
                  setStatus(
                    "Imported " +
                      added +
                      " investigation" +
                      (added === 1 ? "" : "s") +
                      " and " +
                      folders +
                      " new folder" +
                      (folders === 1 ? "" : "s") +
                      ". " +
                      (skipped
                        ? "Kept " +
                          skipped +
                          " existing " +
                          (skipped === 1 ? "copy." : "copies.")
                        : !added && !folders
                          ? "No changes needed."
                          : ""),
                  );
                } catch (err) {
                  setProblem(
                    (err instanceof WorkspaceError
                      ? err.message
                      : "Import could not finish.") + " No changes made.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </div>
          <div role="status" className="backupStatus">
            {busy ? "Checking backup…" : status}
          </div>
          {problem && <p role="alert">{problem}</p>}
        </div>
      </Panel>
      <Panel title="Data & privacy">
        <p>OpenTrace 1.1 · The Hidden Journey of Everything</p>
        <p>
          Snapshot retrieved {D.retrieved}. {D.sources.length} source records.
          No background tracking, live feeds or account required. External
          references open only when selected. Anyone with access to your browser
          profile or local files may read unencrypted notes.
        </p>
        <p>
          Country boundaries use Natural Earth at 1:110m via world-atlas.
          Boundaries and labels imply no position on sovereignty. Product
          artwork is illustrative.
        </p>
      </Panel>
    </>
  );
}
export function SearchDialog({ close }: { close: () => void }) {
  const { go, inspect, book, restore } = useApp();
  const [q, Q] = useState(""),
    [kind, K] = useState("");
  const hits: {
    group: string;
    title: string;
    detail: string;
    action: () => void;
  }[] = [];
  const add = (
    group: string,
    title: string,
    detail: string,
    action: () => void,
  ) => hits.push({ group, title, detail, action });
  for (const p of D.products)
    add(
      "Products",
      p.name,
      D.materialList(p.id)
        .map((m) => m.name)
        .join(" · "),
      () => go("products", { p: p.id }),
    );
  for (const s of D.series) {
    const a = D.stats(s);
    add(
      "Resources",
      D.seriesName(s),
      D.country(a.leader.cc) +
        " · " +
        D.pct(a.leader.share) +
        " · " +
        D.period(s),
      () => go("resources", { sid: s.id }),
    );
    add(
      "Risk",
      D.seriesName(s) + " risk",
      D.scoreText(a) + " · geographic concentration",
      () => go("risk", { p: D.dependent(s.material)[0].id }),
    );
  }
  for (const c of D.countries)
    add(
      "Countries",
      D.country(c),
      D.unique(
        D.series
          .filter((s) => s.rows[c])
          .map((s) => D.name(s.material))
          .concat(
            D.trade
              .filter((t) => [t.to, t.from].includes(c))
              .map((t) => D.tradeName(t.material)),
          ),
      ).join(" · "),
      () => go("country", { cc: c, p: "" }),
    );
  for (const [n, m, label, id] of D.companies)
    add("Companies", n, label + " · " + D.name(m), () => inspect(id));
  for (const [a, b, id, role] of D.edges)
    add(
      "Relationships",
      D.name(a) + " → " + D.name(b),
      D.phase(b) + " · " + role,
      () => inspect(id),
    );
  for (const t of D.trade)
    add(
      "Trade",
      D.country(t.from) + " → " + D.country(t.to),
      D.tradeName(t.material) + " · " + t.note,
      () =>
        go("map", {
          p: "",
          map: {
            ...D.initialMap,
            cc: t.to,
            layer: "Trade",
            material: t.material,
          },
        }),
    );
  for (const s of D.sources)
    add("Sources", s.title, s.publisher + " · " + s.metric, () =>
      inspect(s.id),
    );
  for (const x of book.entries)
    add("Saved", x.title, x.folder + " · " + x.note, () => restore(x));
  const filtered = hits
    .filter(
      (x) =>
        (!kind || x.group === kind) &&
        [x.title, x.detail]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.title.toLowerCase().startsWith(q.toLowerCase())) -
        Number(a.title.toLowerCase().startsWith(q.toLowerCase())),
    );
  return (
    <Modal title="Search OpenTrace" close={close}>
      <div className="pad stack">
        <div className="filters">
          <Filter
            query={q}
            set={Q}
            placeholder="Search products, inputs, countries…"
          />
          <Select
            label="Result type"
            value={kind}
            set={K}
            list={D.unique(hits.map((x) => x.group))}
            all="All types"
          />
        </div>
        <small>{filtered.length} results</small>
        <div>
          {filtered.map((x, i) => (
            <button
              key={i}
              className="record"
              onClick={() => {
                close();
                x.action();
              }}
            >
              <div>
                <b>{x.title}</b>
                <small>{x.detail}</small>
              </div>
              <Tag s={x.group} />
            </button>
          ))}
        </div>
        {!filtered.length &&
          emptyMessage("No results. Try lithium, China or Apple.")}
      </div>
    </Modal>
  );
}
