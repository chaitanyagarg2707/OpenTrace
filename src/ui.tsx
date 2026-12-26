import { createContext, useContext, ReactNode, useEffect, useRef } from "react";
import {
  ChevronDown,
  X,
  BookOpen,
  ExternalLink,
  Search,
  ChevronRight,
  Bookmark,
  Download,
  Info,
  Database,
} from "lucide-react";
import * as D from "./engine";
import { View, Page, Notebook, Entry } from "./storage";
declare const __FLAGS__: Record<string, string>;
const flags = __FLAGS__;
export type AppContext = {
  v: View;
  update: (u: Partial<View>) => void;
  go: (page: Page, u?: Partial<View>) => void;
  inspect: (id: string) => void;
  book: Notebook;
  edit: (x?: Entry) => void;
  ready: boolean;
  persist: (b: Notebook, explain?: (s: string) => void) => Promise<boolean>;
  restore: (x: Entry) => void;
  notify: (s: string) => void;
  recent: string[];
  report: () => void;
  light: boolean;
  theme: () => void;
};
export const Context = createContext<AppContext>(null!);
export const useApp = () => useContext(Context);
export const Flag = ({ cc }: { cc: string }) => (
  <img className="flag" src={flags[cc]} alt="" />
);
export const IconButton = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    className="icon"
    onClick={onClick}
    title={label}
    aria-label={label}
  >
    {children}
  </button>
);
export function Select({
  value,
  list,
  set,
  all,
  label,
}: {
  value: string;
  list: (string | { id: string; name: string })[];
  set: (v: string) => void;
  all?: string;
  label: string;
}) {
  return (
    <div className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {all && <option value="">{all}</option>}
        {list.map((v) =>
          typeof v === "string" ? (
            <option key={v} value={v}>
              {v}
            </option>
          ) : (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ),
        )}
      </select>
      <ChevronDown />
    </div>
  );
}
export function ProductSelect({ all = false }: { all?: boolean }) {
  const { v, update } = useApp();
  return (
    <Select
      label="Product"
      value={v.p}
      set={(p) =>
        update({
          p,
          map: D.initialMap,
          scenario: D.defaultScenario(p || "ev"),
          ran: false,
        })
      }
      list={D.products}
      all={all ? "All products" : undefined}
    />
  );
}
export const Segment = ({
  values,
  value,
  set,
}: {
  values: string[];
  value: string;
  set: (s: string) => void;
}) => (
  <div className="segment">
    {values.map((l) => (
      <button key={l} aria-pressed={value === l} onClick={() => set(l)}>
        {l}
      </button>
    ))}
  </div>
);
export const Filter = ({
  query,
  set,
  placeholder,
}: {
  query: string;
  set: (s: string) => void;
  placeholder: string;
}) => (
  <div className="field">
    <Search />
    <input
      autoFocus={placeholder.startsWith("Search products,")}
      type="search"
      aria-label={placeholder}
      placeholder={placeholder}
      value={query}
      onChange={(e) => set(e.target.value)}
    />
  </div>
);
export const emptyMessage = (s: string) => (
  <div className="empty">
    <Database />
    {s}
  </div>
);
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const prior = document.activeElement;
    d.showModal();
    d.querySelector<HTMLInputElement>(
      'input[type="search"],form input',
    )?.focus();
    return () => {
      d.close();
      if (prior instanceof HTMLElement && prior.isConnected)
        prior.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="panelHead">
          <h2>{title}</h2>
          <IconButton label="Close" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Source({ id, long = false }: { id: string; long?: boolean }) {
  const { inspect } = useApp(),
    s = D.source(id);
  return (
    <button className="source" onClick={() => inspect(id)} title={s.title}>
      <BookOpen />
      {long
        ? s.title
        : s.publisher
            .replace("U.S. Geological Survey", "USGS")
            .replace("International Energy Agency", "IEA")
            .replace("World Bank WITS / UN Comtrade", "WITS") +
          " · " +
          s.period}
    </button>
  );
}
export function EvidenceDetails({ id }: { id: string }) {
  const s = D.source(id);
  return (
    <div className="pad stack">
      <span className="tag">{s.kind}</span>
      <h2>{s.title}</h2>
      <dl>
        {Object.entries({
          Publisher: s.publisher,
          Published: s.date,
          "Data period": s.period,
          Metric: s.metric,
          Unit: s.unit,
          Geography: s.scope,
          Method: s.method,
          Limitations: s.limitations,
          Retrieved: s.retrieved,
        }).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <a
        className="btn primary"
        href={s.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <ExternalLink />
        Open original source
      </a>
    </div>
  );
}
export function Country({ cc }: { cc: string }) {
  const { go } = useApp();
  return (
    <button className="country" onClick={() => go("country", { cc })}>
      <Flag cc={cc} />
      {D.country(cc)}
    </button>
  );
}
export function Art({ p }: { p: string }) {
  const i = D.products.findIndex((x) => x.id === p);
  return (
    <div
      aria-hidden
      className="art"
      style={{
        backgroundPosition: (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%",
      }}
    />
  );
}
export const Panel = ({
  title,
  action,
  children,
  cls = "",
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  cls?: string;
}) => (
  <section className={"panel " + cls}>
    <div className="panelHead">
      <h2>{title}</h2>
      {action}
    </div>
    <div className="pad">{children}</div>
  </section>
);
export const Note = ({ children }: { children: ReactNode }) => (
  <div className="note">
    <Info />
    <div>{children}</div>
  </div>
);
export const Meter = ({
  n,
  color = "var(--accent)",
}: {
  n: number;
  color?: string;
}) => (
  <div className="meter" aria-hidden="true">
    <div style={{ width: Math.min(100, n) + "%", background: color }} />
  </div>
);
export function Tag({ s }: { s: string }) {
  return <span className={"tag " + s.toLowerCase().split(" ")[0]}>{s}</span>;
}
export function Header({
  title,
  sub,
  children,
  save = true,
  report = true,
}: {
  title: string;
  sub: string;
  children?: ReactNode;
  save?: boolean;
  report?: boolean;
}) {
  const app = useApp();
  return (
    <div className="pageTitle">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      <div className="row wrap">
        {children}
        {save && (
          <button
            className="btn"
            disabled={!app.ready}
            onClick={() => app.edit()}
          >
            <Bookmark />
            Save
          </button>
        )}
        {report && (
          <button className="btn primary" onClick={app.report}>
            <Download />
            Export report
          </button>
        )}
      </div>
    </div>
  );
}
export function SeriesLink({ s }: { s: D.Series }) {
  const { go } = useApp();
  return (
    <button className="lineLink" onClick={() => go("resources", { sid: s.id })}>
      {D.seriesName(s)}
      <ChevronRight />
    </button>
  );
}
export const count = (xs: unknown[]) => xs.length;
export function TradeTable({ links }: { links: typeof D.trade }) {
  return links.length ? (
    <div
      className="scroll"
      role="region"
      aria-label="Reported trade by partner"
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            <th>Exporter</th>
            <th>Importer</th>
            <th>Input</th>
            <th>Reported imports</th>
            <th>Evidence</th>
          </tr>
        </thead>
        <tbody>
          {links.map((t) => (
            <tr key={t.id}>
              <td>
                <Country cc={t.from} />
              </td>
              <td>
                <Country cc={t.to} />
              </td>
              <td title={t.note}>
                {D.tradeName(t.material)}
                <small>{t.note.split(" · ")[1]?.split(".")[0]}</small>
              </td>
              <td>
                {D.num(t.value)} {t.unit}
                <small>
                  {t.period} ·{" "}
                  {t.unit === "USD" ? "import value" : "commodity mass"}
                </small>
              </td>
              <td>
                <Source id={t.source} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    emptyMessage("No bilateral trade observations for this selection.")
  );
}
export function ScenarioButton({
  s,
  cc,
  p,
}: {
  s: D.Series;
  cc?: string;
  p?: string;
}) {
  const { go } = useApp();
  const product =
    p && D.inProduct(p, s.material) ? p : D.dependent(s.material)[0].id;
  return (
    <button
      className="btn"
      onClick={() =>
        go("simulator", {
          p: product,
          ran: false,
          scenario: {
            ...D.defaultScenario(product),
            target: s.id,
            cc: cc || D.stats(s).leader.cc,
          },
        })
      }
    >
      Simulate disruption
    </button>
  );
}
