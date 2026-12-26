import { useState } from "react";
import {
  Box,
  Globe2,
  Layers3,
  TriangleAlert,
  ChevronRight,
  Network,
  Map as MapIcon,
  ChartNoAxesColumn,
  ArrowRightLeft,
  GitFork,
  Bookmark,
  BookOpen,
  Leaf,
} from "lucide-react";
import * as D from "./engine";
import { MapPanel, MapFilters } from "./map";
import {
  Header,
  ProductSelect,
  useApp,
  Flag,
  Meter,
  Panel,
  Country,
  Note,
  SeriesLink,
  Source,
  Filter,
  Art,
  TradeTable,
  Tag,
  ScenarioButton,
  Select,
  emptyMessage,
} from "./ui";
export function Tiles({
  ids,
  compact = false,
}: {
  ids: string[];
  compact?: boolean;
}) {
  const { go } = useApp();
  return (
    <div className={compact ? "tiles compact" : "tiles"}>
      {ids.map((id) => {
        const p = D.prod(id);
        return (
          <button
            className="tile"
            key={id}
            onClick={() => go("products", { p: id })}
          >
            <Art p={id} />
            <div>
              <h3>{p.name}</h3>
              <small>
                {D.resourceList(id).length}{" "}
                {D.resourceList(id).length === 1 ? "resource" : "resources"} ·{" "}
                {D.countriesFor(id).length} economies
              </small>
              {!compact && (
                <>
                  <p>{p.overview}</p>
                  <span className="lineLink">
                    Explore chain
                    <ChevronRight />
                  </span>
                </>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
function Watch({ p }: { p: string }) {
  const { go } = useApp();
  const list = D.ranking(p)
    .filter((a) => ["Extraction", "Cultivation"].includes(a.s.stage))
    .sort((a, b) => b.leader.share - a.leader.share);
  const ranks = list.length
    ? list
    : D.ranking(p).sort((a, b) => b.leader.share - a.leader.share);
  return (
    <section className="panel watch">
      <div className="panelHead">
        <h2>
          <ChartNoAxesColumn />
          Concentration watch
        </h2>
        <button className="text" onClick={() => go("risk")}>
          View all
        </button>
      </div>
      <div className="watchInner">
        <small>
          Largest country share ·{" "}
          {list.length ? "mining & crops" : "selected stages"}
        </small>
        {ranks.slice(0, 5).map(({ leader, s }) => (
          <button
            key={s.id}
            className="watchItem"
            onClick={() => go("resources", { sid: s.id })}
          >
            <div className="between">
              <strong>{D.name(s.material)}</strong>
              <span className="muted">
                <Flag cc={leader.cc} />
                {D.country(leader.cc)}
              </span>
              <b>{D.pct(leader.share)}</b>
            </div>
            <Meter
              n={leader.share}
              color={
                leader.share >= 70
                  ? "#fb836d"
                  : leader.share >= 50
                    ? "#f4b464"
                    : "#40cdb8"
              }
            />
          </button>
        ))}
        <div className="watchFoot">
          <BookOpen />
          {list.length
            ? "2024 estimates · USGS / USDA¹"
            : "Estimates · select a row for evidence"}
        </div>
      </div>
    </section>
  );
}
function Distribution({ p }: { p: string }) {
  const { go } = useApp();
  const stats = D.ranking(p);
  const grouped = (keys: string[], a: string[]) =>
    keys
      .map((k) => [k, a.filter((v) => v === k).length] as const)
      .filter(([, n]) => n);
  const risk = grouped(
    ["High", "Moderate", "Lower", "Uncertain"],
    stats.map((a) => (a.usable ? a.band : "Uncertain")),
  );
  const stages = D.orderNodes(p).map((x) => D.phase(x));
  return (
    <div className="three">
      <Panel title="Shared inputs">
        {D.materialList(p)
          .map((m) => ({ ...m, n: D.dependent(m.id).length }))
          .sort((a, b) => b.n - a.n)
          .slice(0, 5)
          .map((m) => (
            <button
              className="dist"
              key={m.id}
              onClick={() =>
                go("resources", { sid: D.forMaterial(m.id)[0].id })
              }
            >
              {m.name}
              <Meter n={(100 * m.n) / D.products.length} />
              {m.n}
            </button>
          ))}
        <small>Products connected to each input across the library</small>
      </Panel>
      <Panel title="Stage distribution">
        {grouped(D.unique(stages), stages).map(([k, n]) => (
          <div className="dist" key={k}>
            {k}
            <Meter n={(100 * n) / stages.length} color="#82a6ff" />
            {n}
          </div>
        ))}
        <small>Distinct nodes by primary stage in the reference graph</small>
      </Panel>
      <Panel title="Concentration bands">
        {risk.map(([k, n]) => (
          <div className="dist" key={k}>
            {k}
            <Meter
              n={(100 * n) / stats.length}
              color={k === "High" ? "#f48470" : "#b29bfc"}
            />
            {n}
          </div>
        ))}
        <small>Series by geographic concentration · HHI method</small>
        <button className="text" onClick={() => go("risk")}>
          Inspect scores
        </button>
      </Panel>
    </div>
  );
}
export function Dashboard() {
  const { v, go, recent, book, restore } = useApp(),
    p = v.p;
  const products = D.products.filter((q) => !p || q.id === p);
  const metrics = [
    {
      label: "Products",
      value: products.length,
      detail: "Reference chains",
      Icon: Box,
      color: "teal",
      act: () => go("products"),
    },
    {
      label: "Countries",
      value: D.countriesFor(p).length,
      detail: "Mapped economies",
      Icon: Globe2,
      color: "blue",
      act: () => go("map"),
    },
    {
      label: "Resources",
      value: D.resourceList(p).length,
      detail: "Tracked inputs",
      Icon: Layers3,
      color: "purple",
      act: () => go("resources", { sid: D.forProduct(p)[0].id }),
    },
    {
      label: "High concentration",
      value: D.ranking(p).filter((a) => a.usable && a.band === "High").length,
      detail: "of " + D.forProduct(p).length + " series",
      Icon: TriangleAlert,
      color: "orange",
      act: () => go("risk"),
    },
  ];
  const [f, F] = useState(D.initialMap);
  return (
    <>
      <Header
        title="Global dashboard"
        sub="Explore supply chains, resource dependencies and concentration risks."
        save={false}
      >
        <ProductSelect all />
      </Header>
      <div className="metrics">
        {metrics.map(({ label, value, Icon, color, detail, act }) => (
          <button key={label} className="metric panel" onClick={act}>
            <div className={"symbol " + color}>
              <Icon />
            </div>
            <div>
              <span>{label}</span>
              <div className="value">
                {value}
                <small>{detail}</small>
              </div>
            </div>
          </button>
        ))}
      </div>
      <div className="hero">
        <MapPanel
          p={p}
          f={f}
          set={(delta) => F({ ...f, ...delta })}
          open={(cc) => go("country", { cc })}
          expand={() => go("map", { map: f })}
        />
        <Watch p={p} />
      </div>
      <div className="between sectionTitle">
        <h2>Explore products</h2>
        <button className="text" onClick={() => go("products", { p: "" })}>
          Product library
          <ChevronRight />
        </button>
      </div>
      <Tiles ids={products.map((p) => p.id)} compact />
      <small className="caption">
        Counts describe this dataset. Watch colours mark leading shares of at
        least 70%, 50% and below 50%, separately from risk scores. Curves
        connect reported trade partners across all end uses. ¹ Coffee uses the
        2024/25 marketing year. Click a row for its scope and source.
      </small>
      <Distribution p={p} />
      <div className="two">
        <Panel
          title={
            <>
              <Leaf />
              Environmental indicators
            </>
          }
        >
          <div className="stack">
            {products.map((x) => {
              const i = D.indicators.find((t) => t.product === x.id)!;
              return (
                <button
                  className="record"
                  key={x.id}
                  onClick={() => go("environment", { p: x.id })}
                >
                  <div>
                    <b>{x.name}</b>
                    <small>
                      {i.metric} · {i.basis}
                    </small>
                  </div>
                  <strong>
                    {D.num(i.value)} {i.unit}
                  </strong>
                </button>
              );
            })}
          </div>
        </Panel>
        <Panel
          title={
            <>
              <Bookmark />
              Your workspace
            </>
          }
          action={
            <button className="text" onClick={() => go("saved")}>
              View saved
            </button>
          }
        >
          <h3>Recently explored</h3>
          <div className="chips">
            {recent.map((id) => (
              <button
                key={id}
                className="chip"
                onClick={() => go("products", { p: id })}
              >
                {D.name(id)}
              </button>
            ))}
          </div>
          {!recent.length && <p>Open a product to see it here.</p>}
          <h3>Saved investigations</h3>
          {book.entries.slice(0, 5).map((x) => (
            <button key={x.id} className="record" onClick={() => restore(x)}>
              {x.title}
              <ChevronRight />
            </button>
          ))}
          {!book.entries.length && (
            <p>
              Save a product, map, comparison or scenario to start a folder.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
export function Products() {
  const { v, go, update } = useApp(),
    p = D.prod(v.p);
  const [q, Q] = useState("");
  const chosen = v.filters?.trace || "",
    stage = v.filters?.graphStage || "",
    C = (trace: string) => update({ filters: { ...v.filters, trace } });
  if (!p) {
    const matches = D.products.filter((x) =>
      [x.name, x.sector, x.overview, ...D.materialList(x.id).map((m) => m.name)]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    );
    return (
      <>
        <Header
          title="Product explorer"
          sub="Choose a reference chain to trace its materials, components and producers."
          save={false}
          report={false}
        >
          <Filter query={q} set={Q} placeholder="Find a product or input" />
        </Header>
        {matches.length ? (
          <Tiles ids={matches.map((x) => x.id)} />
        ) : (
          emptyMessage("No matching products. Try lithium or coffee.")
        )}
      </>
    );
  }
  const nodes = D.orderNodes(p.id),
    inputs = D.materialList(p.id);
  const start = nodes.includes(chosen) ? chosen : inputs[0].id;
  const refs = D.evidence(p.id),
    participants = D.companies.filter((c) => nodes.includes(c[1]));
  return (
    <>
      <Header title={p.name} sub={p.sector + " · Industry reference chain"}>
        <ProductSelect />
      </Header>
      <section className="panel profile">
        <Art p={p.id} />
        <div className="stack">
          <p className="lead">{p.overview}</p>
          <p>{p.boundary}</p>
          <div className="row wrap">
            <Source id={p.source} />
            <Tag s={D.countriesFor(p.id).length + " countries"} />
            <Tag s={refs.length + " evidence records"} />
          </div>
          <div className="row wrap">
            <button className="btn" onClick={() => go("map")}>
              <MapIcon />
              Open map
            </button>
            <button className="btn" onClick={() => go("risk")}>
              Assess risk
            </button>
            <button className="btn" onClick={() => go("environment")}>
              Environmental impact
            </button>
            <button className="btn primary" onClick={() => go("simulator")}>
              Simulate
            </button>
          </div>
        </div>
      </section>
      <Panel
        title={
          <>
            <GitFork />
            Dependency paths
          </>
        }
        action={
          <Select
            value={start}
            set={C}
            label="Trace from"
            list={nodes
              .filter((x) => x !== p.id)
              .map((id) => ({ id, name: D.name(id) }))}
          />
        }
      >
        <div className="chips">
          {inputs.map((m) => (
            <button
              className={"chip " + (start === m.id ? "chosen" : "")}
              key={m.id}
              onClick={() => C(m.id)}
            >
              {m.name}
            </button>
          ))}
        </div>
        <Paths start={start} product={p.id} />
        {D.forMaterial(start).length > 0 && (
          <div className="row wrap">
            <button
              className="btn"
              onClick={() =>
                go("map", { map: { ...D.initialMap, material: start } })
              }
            >
              <MapIcon />
              Map this input
            </button>
            {D.forMaterial(start).map((s) => (
              <SeriesLink s={s} key={s.id} />
            ))}
          </div>
        )}
        <small>
          Each step cites its process evidence. Links describe possible uses
          across the industry. The exact suppliers and distribution route are
          unknown.
        </small>
      </Panel>
      <div className="two">
        <Panel title="Vulnerabilities & coverage">
          <h3>Potential bottleneck</h3>
          <p>{p.concern}</p>
          <h3>Unresolved links</h3>
          <p>{p.gap}</p>
          <p>
            Published process evidence supports{" "}
            {D.edges.filter((e) => nodes.includes(e[1])).length} reference
            links. Confidence in any individual unit’s origin is insufficient.
          </p>
          <button className="text" onClick={() => go("evidence")}>
            Review all evidence
          </button>
        </Panel>
        <Panel title="Industry examples">
          {participants.map(([co, n, label, id]) => (
            <div key={co} className="record">
              <div>
                <b>{co}</b>
                <small>{label}</small>
              </div>
              <Source id={id} />
            </div>
          ))}
          {!participants.length && (
            <p>No individual producer is assigned to this reference chain.</p>
          )}
          {D.roles
            .filter((r) => nodes.includes(r[1]))
            .map(([c, n, , label, id]) => (
              <div key={n + c} className="record">
                <div>
                  <Country cc={c} />
                  <small>{label}</small>
                </div>
                <Source id={id} />
              </div>
            ))}
        </Panel>
      </div>
      <Panel
        title={
          <>
            <Network />
            Most connected nodes
          </>
        }
      >
        <div
          className="scroll"
          tabIndex={0}
          role="region"
          aria-label="Graph centrality"
        >
          <table>
            <thead>
              <tr>
                <th>Node</th>
                <th>Inputs</th>
                <th>Outgoing links</th>
                <th>Downstream nodes</th>
                <th>Degree centrality</th>
              </tr>
            </thead>
            <tbody>
              {D.centrality(p.id)
                .slice(0, 5)
                .map((r) => (
                  <tr key={r.id}>
                    <td>{D.name(r.id)}</td>
                    <td>{r.incoming}</td>
                    <td>{r.out}</td>
                    <td>{r.reach}</td>
                    <td>{D.pct(r.degree * 100)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <small>
          Derived from the links below. Degree centrality divides direct
          connections by the other nodes in this chain. It describes the
          documented network and does not measure commercial importance.
        </small>
      </Panel>
      <Panel
        title="Dependency graph"
        action={
          <Select
            label="Graph input stage"
            value={stage}
            set={(graphStage) =>
              update({ filters: { ...v.filters, graphStage } })
            }
            all="All input stages"
            list={D.unique(D.graphEdges(p.id).map(([a]) => D.phase(a)))}
          />
        }
      >
        <p>
          {D.graphEdges(p.id, stage).length} direct process links. Select an
          input to trace its possible paths to {p.name.toLowerCase()}.
        </p>
        <div
          className="scroll"
          tabIndex={0}
          role="region"
          aria-label="Process dependencies"
        >
          <table>
            <thead>
              <tr>
                <th>Input</th>
                <th>Role</th>
                <th>Feeds into</th>
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {D.graphEdges(p.id, stage).map(([a, b, id, role]) => (
                <tr key={a + b}>
                  <td>
                    <button
                      className="text"
                      onClick={() => {
                        C(a);
                        document
                          .querySelector(".paths")
                          ?.scrollIntoView({ block: "center" });
                      }}
                    >
                      {D.name(a)}
                    </button>
                    <small>{D.phase(a)}</small>
                  </td>
                  <td>{role}</td>
                  <td>
                    {D.name(b)}
                    <small>{D.phase(b)}</small>
                  </td>
                  <td>
                    <Source id={id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <button className="btn" onClick={() => update({ p: "" })}>
        Back to product library
      </button>
    </>
  );
}
export function Paths({
  start,
  product,
  stage,
}: {
  start: string;
  product: string;
  stage?: string;
}) {
  return (
    <div className="paths">
      {D.paths(start, product).map((path) => (
        <div key={path.join()} className="path">
          {path.map((id, i) => (
            <div className="pathStep" key={id}>
              {i > 0 && <ChevronRight />}
              <div>
                <small>{!i && stage ? stage : D.phase(id)}</small>
                <b>{D.name(id)}</b>
                {i > 0 && (
                  <Source
                    id={
                      D.edges.find(
                        (e) => e[0] === path[i - 1] && e[1] === id,
                      )![2]
                    }
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
export function MapPage() {
  const { v, update, go } = useApp(),
    p = v.p,
    f = v.map;
  const set = (u: Partial<D.MapState>) => update({ map: { ...f, ...u } });
  const data = D.mapped(p, f);
  return (
    <>
      <Header
        title="Supply chain map"
        sub="Inspect producer countries and importer-reported trade partners."
      >
        <ProductSelect all />
      </Header>
      <MapFilters p={p} f={f} set={set} />
      <MapPanel
        p={p}
        f={f}
        set={set}
        full
        open={(cc) => go("country", { cc })}
      />
      <Note>
        Curves connect reporting partners, with no physical route or buyer
        implied. A marker shows the stage with the largest reported national
        share at that location. Positions are country-level anchors. Risk
        filters apply only to production or capacity series. Drag to pan and use
        the controls to zoom.
      </Note>
      {f.cc && (
        <Panel title={D.country(f.cc) + " · matching evidence"}>
          {data.nodes
            .filter((n) => n.cc === f.cc)
            .map((n, i) => (
              <div className="record" key={i}>
                <div>
                  {n.label}
                  <small>{n.stage}</small>
                </div>
                <Source id={n.source} />
              </div>
            ))}
          {!data.nodes.length &&
            emptyMessage(
              "No matching records. Try another layer or reset the filters.",
            )}
          <button className="text" onClick={() => go("country", { cc: f.cc })}>
            Open country profile
            <ChevronRight />
          </button>
        </Panel>
      )}
      <Panel title={"Countries in view · " + data.codes.length}>
        <div className="chips">
          {data.codes.map((c) => (
            <Country key={c} cc={c} />
          ))}
        </div>
      </Panel>
      {f.layer !== "Production" && (
        <Panel title="Reported trade">
          <TradeTable links={data.links} />
        </Panel>
      )}
    </>
  );
}
export function CountryPage() {
  const { v, update, go } = useApp(),
    cc = v.cc,
    p = v.p;
  const stats = D.ranking(p).filter((a) =>
      a.rows.some((r) => r.cc === cc && r.v > 0),
    ),
    roles = D.roles.filter((r) => r[0] === cc && D.inProduct(p, r[1])),
    links = D.trade.filter(
      (t) => D.inProduct(p, t.material) && [t.from, t.to].includes(cc),
    );
  return (
    <>
      <Header
        title={D.country(cc)}
        sub={(p ? D.name(p) : "All products") + " · Country-level evidence"}
      >
        <Select
          label="Country"
          list={D.countriesFor(p).map((id) => ({ id, name: D.country(id) }))}
          value={cc}
          set={(cc) => update({ cc })}
        />
      </Header>
      <div className="row wrap">
        <button
          className="btn"
          onClick={() => go("map", { map: { ...D.initialMap, cc } })}
        >
          <MapIcon />
          Focus map
        </button>
        {p && (
          <button className="btn" onClick={() => update({ p: "" })}>
            Include all products
          </button>
        )}
      </div>
      <Panel title="Production & capacity">
        {!stats.length
          ? emptyMessage(
              "No quantified production series for this country and scope.",
            )
          : stats.map((a) => {
              const r = a.rows.find((r) => r.cc === cc)!;
              return (
                <div key={a.s.id} className="record">
                  <div>
                    <SeriesLink s={a.s} />
                    <small>
                      {D.num(r.v)} {a.s.unit} · {D.period(a.s)}{" "}
                      {r.estimated ? "estimate" : ""}
                    </small>
                  </div>
                  <strong>{D.pct(r.share)}</strong>
                  <Source id={a.s.source} />
                  <ScenarioButton s={a.s} cc={cc} p={p} />
                </div>
              );
            })}
        {roles.map((r) => (
          <div className="record" key={r.join()}>
            <span>
              {r[2]} · {r[3]}
            </span>
            <Source id={r[4]} />
          </div>
        ))}
      </Panel>
      <Panel title="Trade partners">
        <TradeTable links={links} />
      </Panel>
      <Note>
        Production shares use the source’s geographic scope. Trade is a
        selection of partner records covering all uses of each commodity.
        Participation cannot establish a brand’s dependence or the country’s
        import reliance.
      </Note>
    </>
  );
}
