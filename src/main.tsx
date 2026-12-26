import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef, Component, ReactNode } from "react";
import {
  LayoutDashboard,
  Boxes,
  Map,
  Layers3,
  ShieldCheck,
  Leaf,
  FlaskConical,
  Columns2,
  BookOpen,
  Bookmark,
  Settings2,
  Search,
  PanelLeft,
  ChevronRight,
  Sun,
  Moon,
  Menu,
  Database,
  Check,
  Download,
  FileText,
  Table2,
  Braces,
  Folder,
  Activity,
  Globe2,
  Info,
} from "lucide-react";
import * as D from "./engine";
import {
  Page,
  pageNames,
  View,
  initial,
  Notebook,
  empty,
  Entry,
  readLocal,
  writeLocal,
  readBook,
  saveBook,
  WorkspaceError,
} from "./storage";
import { IconButton, Modal, EvidenceDetails, Context, Note } from "./ui";
import { Dashboard, MapPage, CountryPage, Products } from "./explore";
import { Resources, Risk, Environment, Compare, Simulator } from "./analysis";
import { Evidence, SearchDialog, Saved, Settings, Edit } from "./research";
import { exportReport } from "./reports";
const pages = {
  dashboard: Dashboard,
  map: MapPage,
  country: CountryPage,
  products: Products,
  resources: Resources,
  risk: Risk,
  environment: Environment,
  simulator: Simulator,
  compare: Compare,
  evidence: Evidence,
  saved: Saved,
  settings: Settings,
};
const groups: [string, [Page, typeof Map][]][] = [
  [
    "Workspace",
    [
      ["dashboard", LayoutDashboard],
      ["products", Boxes],
      ["map", Map],
    ],
  ],
  [
    "Intelligence",
    [
      ["resources", Layers3],
      ["risk", ShieldCheck],
      ["environment", Leaf],
    ],
  ],
  [
    "Research",
    [
      ["simulator", FlaskConical],
      ["compare", Columns2],
      ["evidence", BookOpen],
      ["saved", Bookmark],
    ],
  ],
];
function Logo() {
  return (
    <svg className="logo" viewBox="0 0 36 36" fill="none">
      <path
        d="M18 2 33 10.5 18 19 3 10.5Z"
        stroke="currentColor"
        strokeWidth="3.3"
        strokeLinejoin="round"
      />
      <path
        d="m3 18 15 8 15-8M3 25l15 8 15-8"
        stroke="currentColor"
        strokeWidth="3.3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="18" cy="10.5" r="2.7" fill="currentColor" />
    </svg>
  );
}
class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="pad">
        <h2>Unable to display this view</h2>
        <p>
          Open another section or reload the application. Saved records are
          unchanged.
        </p>
        <button className="btn" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function App() {
  const [v, V] = useState<View>(initial),
    [light, L] = useState<boolean>(() => readLocal("light", false)),
    [collapsed, A] = useState(false),
    [mobile, M] = useState(false);
  const [modal, O] = useState(""),
    [entry, E] = useState<Entry>(),
    [message, T] = useState(""),
    [recent, R] = useState<string[]>(() => {
      const a = readLocal<unknown>("recent", []);
      return Array.isArray(a)
        ? D.unique(a.filter((id) => D.prod(id))).slice(0, 6)
        : [];
    });
  const [book, B] = useState<Notebook>(empty),
    [loaded, Q] = useState<"wait" | "ready" | "error">("wait");
  const [includeTitle, setTitle] = useState(false);
  const savedView = book.entries.find((x) => x.view === v);
  const [reporting, G] = useState(false);
  const timer = useRef(0);
  function notify(s: string) {
    T(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => T(""), 3500);
  }
  const close = () => O("");
  const update = (u: Partial<View>) => {
    V((prev) => {
      if (
        u.ran === true &&
        (prev.page !== "simulator" || prev.scenario !== v.scenario)
      )
        return prev;
      const next = { ...prev, ...u };
      if (u.p !== undefined && u.p !== prev.p && prev.page === "products")
        next.filters = {};
      if (u.sid && !D.inProduct(prev.p, D.getSeries(u.sid).material))
        next.p = "";
      return next;
    });
  };
  const go = (page: Page, u: Partial<View> = {}) => {
    const p = u.p ?? v.p;
    const next: View = { ...v, page, p, filters: {}, ...u };
    if (page === "map" && !u.map) next.map = D.initialMap;
    if (page === "simulator" && !u.scenario) {
      next.p = p || "ev";
      next.scenario = D.defaultScenario(next.p);
      next.ran = false;
    }
    if (page === "country" && !D.countriesFor(p).includes(next.cc)) next.p = "";
    if (page === "resources" && !D.inProduct(p, D.getSeries(next.sid).material))
      next.p = "";
    if (page === "simulator" && u.scenario) next.p = u.scenario.product;
    V(next);
    close();
    M(false);
    window.scrollTo(0, 0);
  };
  function restore(x: Entry) {
    V(x.view);
    close();
    M(false);
    window.scrollTo(0, 0);
    notify("Reopened " + x.title);
  }
  const saving = useRef(false);
  const currentBook = useRef(book);
  currentBook.current = book;
  async function persist(next: Notebook, explain?: (s: string) => void) {
    const fail = (s: string) => {
      if (explain) explain(s);
      else notify(s);
      return false;
    };
    if (loaded !== "ready" || saving.current || currentBook.current !== book)
      return fail("The workspace is busy or changed. Try again.");
    saving.current = true;
    try {
      await saveBook(next);
      currentBook.current = next;
      B(next);
      return true;
    } catch (e) {
      return fail(
        e instanceof WorkspaceError
          ? e.message
          : e instanceof DOMException && e.name === "QuotaExceededError"
            ? "Browser storage is full. Free space and try again."
            : "Unable to confirm the save. Reload to check the local workspace.",
      );
    } finally {
      saving.current = false;
    }
  }
  useEffect(() => {
    readBook()
      .then((b) => {
        B(b);
        Q("ready");
      })
      .catch(() => Q("error"));
    const key = (e: KeyboardEvent) => {
      if (
        !document.querySelector("dialog[open]") &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        O("search");
      }
      if (e.key === "Escape") M(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (v.page === "products" && v.p) {
      const next = D.unique([v.p, ...recent]).slice(0, 6);
      R(next);
      try {
        writeLocal("recent", next);
      } catch {
        notify("Recent items cannot be stored in this browser.");
      }
    }
  }, [v.page, v.p]);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    try {
      writeLocal("light", light);
    } catch {}
  }, [light]);
  useEffect(() => {
    if (!mobile) return;
    const wide = matchMedia("(min-width: 1001px)");
    const exit = () => {
      if (wide.matches) M(false);
    };
    wide.addEventListener("change", exit);
    document
      .querySelector<HTMLElement>("aside .selected, aside .brand")
      ?.focus();
    return () => {
      wide.removeEventListener("change", exit);
      document
        .querySelector<HTMLElement>('[aria-label="Open menu"]')
        ?.focus({ preventScroll: true });
    };
  }, [mobile]);
  const theme = () => L(!light);
  const Current = pages[v.page];
  const edit = (x?: Entry) => {
    E(x);
    O("edit");
  };
  const nav = (page: Page, Icon: typeof Map) => (
    <button
      key={page}
      className={"navItem " + (v.page === page ? "selected" : "")}
      aria-current={v.page === page ? "page" : undefined}
      aria-label={pageNames[page]}
      title={pageNames[page]}
      onClick={() =>
        go(
          page,
          page === "products" || page === "dashboard"
            ? { p: "" }
            : page === "resources"
              ? {
                  sid: D.inProduct(v.p, D.getSeries(v.sid).material)
                    ? v.sid
                    : D.forProduct(v.p)[0].id,
                }
              : {},
        )
      }
    >
      <Icon />
      <span>{pageNames[page]}</span>
    </button>
  );
  return (
    <Context.Provider
      value={{
        v,
        go,
        update,
        inspect: (id) => O("source/" + id),
        book,
        edit,
        ready: loaded === "ready",
        persist,
        restore,
        notify,
        recent,
        report: () => {
          setTitle(false);
          O("report");
        },
        light,
        theme,
      }}
    >
      <div
        className={
          "app " +
          (collapsed ? "collapsed " : "") +
          (mobile ? "mobileOpen" : "")
        }
      >
        {mobile && (
          <button
            className="veil"
            aria-label="Close menu"
            onClick={() => M(false)}
          />
        )}
        <aside>
          <button
            aria-label="OpenTrace home"
            className="brand"
            onClick={() => go("dashboard", { p: "" })}
          >
            <Logo />
            <span>OpenTrace</span>
          </button>
          {mobile && (
            <button className="btn" onClick={() => M(false)}>
              Close navigation
            </button>
          )}
          <nav aria-label="Main navigation">
            {groups.map(([group, items]) => (
              <div key={group} className="navGroup">
                <div className="eyebrow">{group}</div>
                {items.map(([id, Icon]) => nav(id, Icon))}
              </div>
            ))}
          </nav>
          <div className="sideBottom">
            {nav("settings", Settings2)}
            <button
              className="dataset"
              onClick={() => go("evidence", { p: "" })}
              title="Review bundled evidence"
            >
              <span className="status" />
              <div>
                <b>Offline dataset</b>
                <small>{D.sources.length} evidence records</small>
              </div>
            </button>
          </div>
        </aside>
        <main inert={mobile}>
          <header className="top">
            <div className="row crumbs">
              <span className="desktop">
                <IconButton
                  label="Toggle sidebar"
                  onClick={() => A(!collapsed)}
                >
                  <PanelLeft />
                </IconButton>
              </span>
              <span className="mobile">
                <IconButton label="Open menu" onClick={() => M(true)}>
                  <Menu />
                </IconButton>
              </span>
              <span className="mobile logoMobile">
                <Logo />
                OpenTrace
              </span>
              <span className="breadcrumb">
                <span>
                  {groups.find((g) => g[1].some((i) => i[0] === v.page))?.[0] ||
                    "Workspace"}
                </span>
                <ChevronRight />
                {pageNames[v.page]}
              </span>
            </div>
            <div className="row headerActions">
              <button
                className="searchButton"
                aria-label="Search OpenTrace"
                aria-keyshortcuts="Control+k Meta+k"
                onClick={() => O("search")}
              >
                <Search />
                <span>Search OpenTrace</span>
                <kbd
                  aria-hidden="true"
                  data-key={/Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}
                />
              </button>
              <IconButton label="Toggle theme" onClick={theme}>
                {light ? <Moon /> : <Sun />}
              </IconButton>
              <div className="sep" />
              <IconButton label="Saved workspace" onClick={() => go("saved")}>
                <Bookmark />
              </IconButton>
            </div>
          </header>
          <div className="content">
            {loaded === "wait" && <small>Loading saved investigations…</small>}
            {loaded === "error" && (
              <Note>
                Saved investigations could not be read. Writes are disabled to
                protect existing data. Reopen this file in a regular browser or
                restart the local server.
              </Note>
            )}
            <ErrorBoundary key={v.page}>
              <Current />
            </ErrorBoundary>
            <footer>
              <span>OpenTrace · The Hidden Journey of Everything</span>
              <button
                className="text"
                onClick={() => go("evidence", { p: "" })}
              >
                Evidence & methodology
              </button>
            </footer>
          </div>
        </main>
        {modal === "search" && <SearchDialog close={close} />}
        {modal === "edit" && <Edit entry={entry} close={close} />}
        {modal.startsWith("source/") && (
          <Modal title="Evidence record" close={close}>
            <EvidenceDetails id={modal.slice(7)} />
          </Modal>
        )}
        {modal === "report" && (
          <Modal title="Export report" close={close}>
            <div className="pad stack">
              <h3>{pageNames[v.page]}</h3>
              <p>
                Include supporting observations, assumptions and sources for the
                current scope. Data tables include all available periods.
                Environmental studies respect the selected filters. Private
                notes are excluded.
              </p>
              {savedView && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={includeTitle}
                    onChange={(e) => setTitle(e.target.checked)}
                  />
                  Include this investigation’s title
                </label>
              )}
              {(["pdf", "csv", "json"] as const).map((format, i) => {
                const Icon = [FileText, Table2, Braces][i];
                return (
                  <button
                    disabled={reporting}
                    key={format}
                    className="record"
                    onClick={() => {
                      G(true);
                      setTimeout(() => {
                        try {
                          exportReport(
                            v,
                            format,
                            includeTitle ? savedView?.title : undefined,
                          );
                          close();
                          notify(format.toUpperCase() + " report generated");
                        } catch {
                          notify("Export failed. Try another format.");
                        } finally {
                          G(false);
                        }
                      }, 60);
                    }}
                  >
                    <Icon />
                    <div>
                      <b>{format.toUpperCase()}</b>
                      <small>
                        {
                          [
                            "Formatted research report",
                            "Spreadsheet-ready observations",
                            "Structured data and evidence metadata",
                          ][i]
                        }
                      </small>
                    </div>
                    <Download />
                  </button>
                );
              })}
              {reporting && <small>Preparing report…</small>}
            </div>
          </Modal>
        )}
        {message && (
          <div className="toast" role="status">
            {message}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
