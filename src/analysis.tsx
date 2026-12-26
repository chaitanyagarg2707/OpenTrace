import { useState } from "react";
import {
  FlaskConical,
  Leaf,
  BookOpen,
  GitBranch,
  Play,
  Scale,
  Network,
  ShieldAlert,
  ChevronRight,
} from "lucide-react";
import * as D from "./engine";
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
  Segment,
} from "./ui";
import { Paths } from "./explore";
import { serverMode } from "./storage";
const hhi = (a: D.Stat) =>
  D.unique([a.low, a.high].map((n) => D.num(n, 0))).join("–");
function Method() {
  return (
    <details className="panel method">
      <summary>How concentration scores work</summary>
      <div className="stack">
        <p>
          Square each country’s percentage share, then add the squares. This is
          the Herfindahl–Hirschman Index (HHI). The low bound leaves the
          unallocated share dispersed. The upper bound puts it in one additional
          country. A small residual may reflect rounding.
        </p>
        <p>
          The score is HHI ÷ 100. Geographic concentration has 100% weight.
          Scores of 50 or more correspond to at most two equally sized
          producers, and 25 corresponds to four. A lower bound of 50 is high, a
          range from 25 to below 50 is moderate and an upper bound below 25 is
          lower. A crossing range is uncertain. Above 20% unresolved share we
          withhold the score.
        </p>
        <p>
          These are screening rules. Price, substitution time, firm-level
          dependency, politics, inventory and shipping capacity are unscored. We
          highlight the highest lower bound in a chain without averaging
          unrelated stages. A high value indicates exposure to concentrated
          production, not a probability of disruption.
        </p>
      </div>
    </details>
  );
}
export function Resources() {
  const { v, update, go } = useApp(),
    s = D.getSeries(v.sid),
    m = D.mat(s.material);
  const year = v.filters?.year || "",
    Y = (year: string) => update({ filters: { year } }),
    i = s.years.findIndex((y) => String(y) === year),
    idx = i < 0 ? s.years.length - 1 : i;
  const a = D.stats(s, idx),
    ps = D.dependent(m.id);
  const impacts = D.indicators.filter((t) => t.material === m.id);
  const choose = (id: string) => {
    Y("");
    update({ sid: id });
  };
  return (
    <>
      <Header
        title="Resource intelligence"
        sub="Compare production, processing and capacity on their own terms."
      >
        <Select
          label="Resource"
          list={D.materials}
          value={m.id}
          set={(x) => choose(D.forMaterial(x)[0].id)}
        />
      </Header>
      <div className="between wrap">
        <div>
          <h2>{m.name}</h2>
          <p>{m.use}</p>
        </div>
        <div className="row wrap">
          <Segment
            values={D.forMaterial(m.id).map((x) => x.stage)}
            value={s.stage}
            set={(stage) =>
              choose(D.forMaterial(m.id).find((x) => x.stage === stage)!.id)
            }
          />
          <Select
            label="Reporting year"
            list={s.years.map((x, i) => ({
              id: String(x),
              name: D.period(s, i),
            }))}
            value={String(s.years[idx])}
            set={Y}
          />
        </div>
      </div>
      <div className="split">
        <Panel
          title={
            s.id === "chips" ? "Wafer fabrication capacity" : "Country shares"
          }
          action={<Source id={s.source} />}
        >
          <p>
            {D.source(s.source).scope} · {D.period(s, idx)}{" "}
            {s.estimated[idx] ? "estimate" : ""} ·{" "}
            {s.unit === "%"
              ? "published shares"
              : "reported total " + D.num(a.reported) + " " + s.unit}
          </p>
          <div className="bars">
            {a.rows.map((r) => (
              <div className="barRow" key={r.cc}>
                <Country cc={r.cc} />
                <Meter n={r.share} />
                <b>{D.pct(r.share)}</b>
                {s.unit !== "%" && (
                  <small>
                    {D.num(r.v)}
                    {r.estimated ? " est." : ""}
                  </small>
                )}
              </div>
            ))}
          </div>
          <small>
            {s.unit !== "%"
              ? "Shares calculated from country quantities. "
              : ""}
            Unallocated share {D.pct(a.residual)}.{" "}
            {a.base > a.reported
              ? "Named figures exceed the rounded total. Shares use their sum of " +
                D.num(a.base) +
                " " +
                s.unit +
                "."
              : ""}
          </small>
          <p>{s.note}</p>
        </Panel>
        <div className="stack">
          <Panel
            title="Geographic concentration"
            action={<Tag s={a.usable ? a.band : "Uncertain"} />}
          >
            <div className="big">{D.scoreText(a)}</div>
            <small>
              {a.usable
                ? "HHI " + hhi(a) + " · Derived calculation"
                : "Score withheld because " +
                  D.pct(a.residual) +
                  " of the base is unresolved."}
            </small>
            <p>
              {D.country(a.leader.cc)} accounts for {D.pct(a.leader.share)} of
              the reference base.
            </p>
            <div className="row wrap">
              {idx === s.years.length - 1 && <ScenarioButton s={s} p={v.p} />}
              <button
                className="text"
                onClick={() =>
                  go("map", { p: "", map: { ...D.initialMap, material: m.id } })
                }
              >
                Map input
              </button>
            </div>
          </Panel>
          <Panel title="Sourcing considerations">
            <p>{m.alternative}</p>
            <p>{m.impact}</p>
            <Source id={m.source} />
            <small>
              Review prompts are qualitative. Firm-level spare capacity is
              unknown.
            </small>
          </Panel>
          <Panel title="Downstream reach">
            <p>
              {ps.length} of {D.products.length} products use this input in the
              reference graph.
            </p>
            {ps.map((p) => (
              <button
                className="record"
                key={p.id}
                onClick={() => go("products", { p: p.id })}
              >
                {p.name}
                <ChevronRight />
              </button>
            ))}
          </Panel>
        </div>
      </div>
      <Method />
      <Panel title="Change by reporting period">
        {s.years.length > 1 ? (
          <div
            className="scroll"
            tabIndex={0}
            role="region"
            aria-label="Changes by reporting period"
          >
            <table>
              <thead>
                <tr>
                  <th>Country</th>
                  {s.years.map((y, j) => (
                    <th key={y}>
                      {D.period(s, j)} · {s.unit}
                    </th>
                  ))}
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(s.rows).map(([c, vs]) => (
                  <tr key={c}>
                    <td>
                      <Country cc={c} />
                    </td>
                    {vs.map((x, j) => (
                      <td key={j}>
                        {x == null
                          ? "Unavailable"
                          : D.num(x) +
                            (s.estimated[j] ||
                            (s.estimated2023?.includes(c) &&
                              s.years[j] === 2023)
                              ? " est."
                              : "")}
                      </td>
                    ))}
                    <td>
                      {vs[0] && vs[1] != null
                        ? D.pct((vs[1] / vs[0] - 1) * 100)
                        : "Unavailable"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          emptyMessage(
            "Only one reference period is available for this series.",
          )
        )}
      </Panel>
      <Panel title="Concentration across stages · latest periods">
        <div className="bars">
          {D.ranking("").map((b) => (
            <div key={b.s.id} className="barRow wide">
              <SeriesLink s={b.s} />
              <Meter n={b.low / 100} color="#83aeff" />
              <b>{b.usable ? D.num(b.low / 100, 1) : "N/A"}</b>
              <small>{D.period(b.s)}</small>
            </div>
          ))}
        </div>
        <small>
          Lower bound, HHI ÷ 100. Each series uses its own reporting period.
          Unscored rows show only the known contribution.
        </small>
      </Panel>
      {impacts.length > 0 && <ImpactCards list={impacts} />}
    </>
  );
}
export function Risk() {
  const { v, go, update } = useApp(),
    p = v.p;
  const data = D.ranking(p),
    rank = D.rankCountries(p).filter((x) => x.count);
  const band = v.filters?.band || "",
    B = (band: string) => update({ filters: { band } }),
    [more, M] = useState(false);
  const top = data.find((x) => x.usable)!;
  const ccs = rank.slice(0, 6).map((r) => r.cc);
  return (
    <>
      <Header
        title="Risk intelligence"
        sub="Screen geographic concentration at each stage of production."
      >
        <ProductSelect all />
      </Header>
      <div className="two">
        {top ? (
          <Panel title="Most concentrated stage" action={<Tag s={top.band} />}>
            <SeriesLink s={top.s} />
            <div className="big">
              {D.scoreText(top)} <small>/ 100</small>
            </div>
            <p>
              {D.country(top.leader.cc)} accounts for {D.pct(top.leader.share)}{" "}
              of the {D.period(top.s)} reference base.
            </p>
            <div className="row wrap">
              <ScenarioButton s={top.s} p={p} />
              <Source id={top.s.source} />
            </div>
          </Panel>
        ) : (
          emptyMessage("Coverage is insufficient for a score.")
        )}
        <Panel title="Coverage & uncertainty">
          <p>
            {p
              ? D.prod(p).concern
              : "The reference graph screens each product separately. It assigns no political or geopolitical ratings."}
          </p>
          <p>
            {data.filter((a) => a.usable).length} of {data.length} series pass
            the coverage rule.{" "}
            {p
              ? D.prod(p).gap
              : "Buyer-specific reliance and substitute capacity remain unknown."}
          </p>
          {(!p || D.inProduct(p, "chips")) && (
            <>
              <p>
                For foundries, the OECD reports a combined share of about 80%
                for five firms. Individual shares are insufficient for a
                supplier HHI.
              </p>
              <Source id="oecd-chip" />
            </>
          )}
        </Panel>
      </div>
      <Method />
      <Panel
        title="Resource vulnerability matrix"
        action={
          <Select
            label="Risk band"
            value={band}
            set={B}
            all="All bands"
            list={["High", "Moderate", "Lower", "Uncertain"]}
          />
        }
      >
        <div
          className="scroll"
          tabIndex={0}
          role="region"
          aria-label="Concentration by series"
        >
          <table>
            <thead>
              <tr>
                <th>Input & stage</th>
                <th>Top producer</th>
                <th>Score / 100</th>
                <th>Band</th>
                <th>Other producers</th>
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {data
                .filter(
                  (a) => !band || band === (a.usable ? a.band : "Uncertain"),
                )
                .map((a) => (
                  <tr key={a.s.id}>
                    <td>
                      <SeriesLink s={a.s} />
                      <small>
                        {D.period(a.s)} · {D.pct(a.residual)} unresolved
                      </small>
                    </td>
                    <td>
                      <Country cc={a.leader.cc} /> {D.pct(a.leader.share)}
                    </td>
                    <td>{D.scoreText(a)}</td>
                    <td>
                      <Tag s={a.usable ? a.band : "Uncertain"} />
                    </td>
                    <td>
                      {a.rows
                        .slice(1, 3)
                        .filter((r) => r.v > 0)
                        .map((r) => D.country(r.cc))
                        .join(", ") || "Unresolved"}
                    </td>
                    <td>
                      <Source id={a.s.source} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {band &&
          !data.some((a) => band === (a.usable ? a.band : "Uncertain")) &&
          emptyMessage("No series match this band.")}
        <small>
          Other producers are leads for investigation. Their output may differ
          in grade, availability and certification.
        </small>
      </Panel>
      <Panel title="Country exposure heatmap">
        <div
          className="scroll"
          tabIndex={0}
          role="region"
          aria-label="Country share heatmap"
        >
          <table className="heat">
            <thead>
              <tr>
                <th>Share of series</th>
                {ccs.map((c) => (
                  <th key={c}>
                    <Country cc={c} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.s.id}>
                  <td>
                    <SeriesLink s={a.s} />
                    <small>{D.period(a.s)}</small>
                  </td>
                  {ccs.map((c) => {
                    const r = a.rows.find((r) => r.cc === c);
                    return (
                      <td
                        key={c}
                        style={{
                          background: r
                            ? "rgba(32,190,172," + (0.06 + r.share / 205) + ")"
                            : "",
                        }}
                      >
                        {r ? D.pct(r.share) : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          Top six economies by positive series count. Darker or more saturated
          teal means larger shares. A dash indicates no separate figure.
        </small>
      </Panel>
      <Panel
        title="Country dependency ranking"
        action={
          <button className="text" onClick={() => M(!more)}>
            {more ? "Show fewer" : "Show all"}
          </button>
        }
      >
        {rank.slice(0, more ? rank.length : 6).map((x) => (
          <div key={x.cc} className="barRow">
            <Country cc={x.cc} />
            <Meter n={(x.count / data.length) * 100} />
            <b>{x.count} series</b>
            <small>Leads {x.leads}</small>
          </div>
        ))}
      </Panel>
      <Panel title="Product screening">
        {D.products
          .filter((x) => !p || x.id === p)
          .map((x) => {
            const a = D.ranking(x.id).find((x) => x.usable)!;
            return (
              <button
                className="record"
                key={x.id}
                onClick={() => go("products", { p: x.id })}
              >
                <div>
                  <b>{x.name}</b>
                  <small>{x.concern}</small>
                </div>
                <span>
                  {a
                    ? D.seriesName(a.s) +
                      " · " +
                      D.period(a.s) +
                      " · " +
                      D.scoreText(a)
                    : "Insufficient coverage"}
                </span>
              </button>
            );
          })}
      </Panel>
    </>
  );
}
export function ImpactCards({ list }: { list: D.Indicator[] }) {
  return (
    <div className="two impacts">
      {list.map((i) => (
        <Panel key={i.id} title={i.metric} action={<Source id={i.source} />}>
          <Tag s={D.source(i.source).kind} />
          <div className="big">
            {D.num(i.value)} <small>{i.unit}</small>
          </div>
          <b>{i.basis}</b>
          <p>
            {i.scope} · {i.period} · {i.stage}
          </p>
          {i.parts && (
            <div className="bars">
              <small>Derived from this study’s rounded stage shares</small>
              {D.aggregateParts(i).map((x) => (
                <div className="barRow" key={x.label}>
                  <span>{x.label}</span>
                  <Meter n={x.percent} />
                  <b>{x.percent}%</b>
                  <small>
                    ≈ {D.num(x.value, 2)} {i.unit}
                  </small>
                </div>
              ))}
            </div>
          )}
          <h3>System boundary</h3>
          <p>{i.boundary}</p>
          <small>{i.note}</small>
        </Panel>
      ))}
    </div>
  );
}
export function Environment() {
  const { v, update } = useApp(),
    f = v.filters || {};
  const stage = f.stage || "",
    c = f.region || "",
    m = f.impact || "";
  const S = (stage: string) => update({ filters: { ...f, stage } }),
    C = (region: string) => update({ filters: { ...f, region } }),
    M = (impact: string) => update({ filters: { ...f, impact } });
  const data = D.indicators.filter(
    (i) =>
      (!v.p || i.product === v.p) &&
      (!stage || i.stage === stage) &&
      (!c || i.countries?.includes(c)) &&
      (!m || i.material === m),
  );
  return (
    <>
      <Header
        title="Environmental impact"
        sub="Published examples with separate functional units and system boundaries."
      >
        <ProductSelect all />
      </Header>
      <div className="filters">
        <Select
          label="Impact stage"
          list={D.unique(D.indicators.map((i) => i.stage))}
          value={stage}
          set={S}
          all="All stages"
        />
        <Select
          label="Geography"
          list={D.unique(D.indicators.flatMap((i) => i.countries || [])).map(
            (id) => ({ id, name: D.country(id) }),
          )}
          value={c}
          set={C}
          all="All geographies"
        />
        <Select
          label="Input"
          list={D.materials}
          value={m}
          set={M}
          all="All inputs"
        />
        <button
          className="text"
          onClick={() => {
            update({ filters: {} });
          }}
        >
          Reset
        </button>
      </div>
      <Note>
        Results refer to specific studies and configurations. Never add figures
        across incompatible boundaries. Stage equivalents use rounded shares of
        a single published total. Country filters select explicit study
        locations.
      </Note>
      {!data.length &&
        emptyMessage("No compatible indicator in this selection.")}
      {D.products
        .filter((x) => data.some((i) => i.product === x.id))
        .map((x) => (
          <section key={x.id} className="stack">
            <h2>
              <Leaf />
              {x.name}
            </h2>
            <ImpactCards list={data.filter((i) => i.product === x.id)} />
          </section>
        ))}
    </>
  );
}
function Range({
  title,
  value,
  max,
  min = 0,
  unit,
  set,
}: {
  title: string;
  value: number;
  max: number;
  min?: number;
  unit: string;
  set: (n: number) => void;
}) {
  return (
    <label>
      <span className="between">
        {title}
        <strong>
          {value}
          {unit}
        </strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        aria-label={title}
        aria-valuetext={value + unit}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export function Simulator() {
  const { v, update, notify } = useApp(),
    x = v.scenario;
  const [busy, W] = useState(false);
  const set = (u: Partial<D.Scenario>) =>
    update({ scenario: { ...x, ...u }, ran: false });
  const options = D.forProduct(x.product),
    links = D.trade.filter((t) => D.inProduct(x.product, t.material));
  const isTrade = x.type === "Import restriction",
    s = D.getSeries(x.target);
  const pick = (id: string) =>
    set({
      target: id,
      cc: isTrade
        ? D.trade.find((t) => t.id === id)!.from
        : D.stats(D.getSeries(id)).leader.cc,
    });
  const sim = D.simulate(x);
  const run = async () => {
    W(true);
    try {
      if (serverMode()) {
        const r = await fetch("/api/scenario", {
          method: "POST",
          body: JSON.stringify(x),
          headers: {
            "Content-Type": "application/json",
            "X-OpenTrace": "workspace",
          },
        });
        // Display names can differ between the browser's and Node's locale tables.
        const comparable = (result: typeof sim) =>
          JSON.stringify({ ...result, scope: undefined });
        if (!r.ok || comparable(await r.json()) !== comparable(sim))
          throw Error("Calculation mismatch");
      }
      update({ ran: true });
    } catch {
      notify("Calculation could not be verified. Check the local server.");
    } finally {
      W(false);
    }
  };
  return (
    <>
      <Header
        title="Disruption simulator"
        sub="Test a hypothetical shock and trace the exposed dependencies."
        report={v.ran}
      />
      <div className="simulation">
        <Panel
          title={
            <>
              <FlaskConical />
              Scenario inputs
            </>
          }
        >
          <fieldset disabled={busy} className="stack">
            <label>
              Product
              <Select
                label="Scenario product"
                list={D.products}
                value={x.product}
                set={(product) =>
                  update({
                    p: product,
                    scenario: D.defaultScenario(product),
                    ran: false,
                  })
                }
              />
            </label>
            <label>
              Disruption type
              <Select
                label="Disruption type"
                list={[...D.scenarioTypes]}
                value={x.type}
                set={(type) => {
                  const trade = type === "Import restriction",
                    a =
                      (!isTrade ? s : undefined) ??
                      options.find((s) => s.material === sim.material) ??
                      options[0],
                    link =
                      links.find((t) => t.material === sim.material) ||
                      links[0];
                  set({
                    type: type as D.Scenario["type"],
                    target: trade ? link.id : a.id,
                    cc: trade
                      ? link.from
                      : !isTrade &&
                          a.rows[x.cc] &&
                          Number(a.rows[x.cc].at(-1)) > 0
                        ? x.cc
                        : D.stats(a).leader.cc,
                    severity: type === "Temporary shutdown" ? 100 : 50,
                  });
                }}
              />
            </label>
            <label>
              {isTrade ? "Reported trade link" : "Input and stage"}
              <Select
                label="Scenario target"
                value={x.target}
                set={pick}
                list={
                  isTrade
                    ? links.map((t) => ({
                        id: t.id,
                        name:
                          D.tradeName(t.material) +
                          " · " +
                          D.country(t.from) +
                          " → " +
                          D.country(t.to),
                      }))
                    : options.map((s) => ({ id: s.id, name: D.seriesName(s) }))
                }
              />
            </label>
            {!isTrade && (
              <label>
                Producer country
                <Select
                  label="Producer country"
                  value={x.cc}
                  set={(cc) => set({ cc })}
                  list={D.stats(s)
                    .rows.filter((r) => r.v > 0)
                    .map((r) => ({
                      id: r.cc,
                      name: D.country(r.cc) + " · " + D.pct(r.share),
                    }))}
                />
              </label>
            )}
            {x.type !== "Temporary shutdown" && (
              <Range
                title="Severity"
                value={x.severity}
                max={100}
                unit="%"
                set={(severity) => set({ severity })}
              />
            )}
            <Range
              title="Duration"
              value={x.days}
              max={365}
              min={1}
              unit=" days"
              set={(days) => set({ days })}
            />
            <Range
              title="Assumed buffer"
              value={x.buffer}
              max={365}
              unit=" days"
              set={(buffer) => set({ buffer })}
            />
            <button className="btn primary" onClick={run}>
              <Play />
              {busy ? "Calculating…" : "Run simulation"}
            </button>
          </fieldset>
        </Panel>
        <div className="stack">
          {!v.ran ? (
            <Panel title="Baseline exposure" action={<Tag s="Hypothetical" />}>
              <h2>
                {D.country(x.cc)} · {D.name(sim.material)}
              </h2>
              <div className="big">
                {isTrade
                  ? D.num(sim.link!.value) + " " + sim.unit
                  : D.pct(sim.share)}
              </div>
              <p>{sim.scope}</p>
              <p>{sim.link?.note || s.note}</p>
              <Source id={sim.source} />
              <Paths
                product={x.product}
                start={sim.material}
                stage={sim.baselineStage}
              />
              <Note>
                Run the scenario to measure exposure over the selected period.
                No product shortage or price change is forecast.
              </Note>
            </Panel>
          ) : (
            <>
              <Panel
                title="Simulated exposure"
                action={<Tag s="Hypothetical" />}
              >
                <h3>{sim.scope}</h3>
                <p>
                  {isTrade ? "Bilateral flow" : "Producer input"} ·{" "}
                  {D.num(sim.baselineValue)} {sim.baselineUnit}{" "}
                  {!isTrade &&
                    sim.baselineUnit !== "%" &&
                    "of " +
                      D.num(sim.baselineTotal) +
                      " " +
                      sim.baselineUnit +
                      " "}
                  {sim.baselineEstimated ? "(estimate)" : "(reported)"}.{" "}
                  {sim.residual !== null &&
                    D.pct(sim.residual) + " of the series remains unassigned."}
                </p>
                <div className="two result">
                  <div>
                    <div className="big">{D.pct(sim.acute)}</div>
                    <small>Immediate share exposed</small>
                  </div>
                  <div>
                    <div className="big">{D.pct(sim.annual)}</div>
                    <small>Annual equivalent after buffer</small>
                  </div>
                </div>
                <Meter n={sim.acute} color="#faac65" />
                <p>
                  {D.country(x.cc)} · {sim.severity}% reduction for {x.days}{" "}
                  days. The assumed buffer leaves {sim.uncovered} uncovered
                  days.
                </p>
                {isTrade && (
                  <p>
                    {D.num(sim.quantity!, 1)} {sim.unit} of the reference flow
                    exposed on a yearly basis. {sim.link?.note}
                  </p>
                )}
                <p>
                  {D.pct(sim.share)} × {sim.severity}% × {sim.uncovered} / 365 ={" "}
                  {D.pct(sim.annual)} of{" "}
                  {isTrade
                    ? "the selected bilateral flow"
                    : "the series baseline"}
                  . Values use unrounded inputs.
                </p>
                <Source id={sim.source} />
              </Panel>
              <Panel title="Dependency propagation">
                <b>Direct process links</b>
                <p>{sim.direct.map(D.name).join(", ")}</p>
                <Paths
                  product={x.product}
                  start={sim.material}
                  stage={sim.baselineStage}
                />
                <h3>Possible downstream dependencies</h3>
                <p>{sim.downstream.map(D.name).join(", ")}</p>
                <h3>
                  Alternative{" "}
                  {isTrade ? "trade partners" : "producer locations"}
                </h3>
                <div className="chips">
                  {sim.alternatives.slice(0, 6).map((cc) => (
                    <Country key={cc} cc={cc} />
                  ))}
                  {!sim.alternatives.length && "No other quantified producers"}
                </div>
                <p>{D.prod(x.product).concern}</p>
                <p>{D.mat(sim.material).alternative}</p>
              </Panel>
            </>
          )}
          <Note>
            The model assumes a flat daily baseline, full restoration at the end
            of the shock and no replacement supply. The buffer covers the
            affected stream first. Indirect links describe reachability only.
            Actual contracts, inventories, spare capacity, recovery schedules
            and losses are unknown. This measures input exposure only.
          </Note>
        </div>
      </div>
    </>
  );
}
export function Compare() {
  const { v, update, go } = useApp(),
    ids = v.compare;
  return (
    <>
      <Header
        title="Product comparison"
        sub="Compare two or three reference chains across the same dimensions."
      />
      <div className="filters">
        {ids.map((id, i) => (
          <Select
            key={i}
            label={"Product " + (i + 1)}
            list={D.products.filter((p) => id === p.id || !ids.includes(p.id))}
            value={id}
            set={(val) =>
              update({ compare: ids.map((x, j) => (j === i ? val : x)) })
            }
          />
        ))}
        <button
          className="btn"
          onClick={() =>
            update({
              compare:
                ids.length === 3
                  ? ids.slice(0, 2)
                  : [...ids, D.products.find((x) => !ids.includes(x.id))!.id],
            })
          }
        >
          {ids.length === 3 ? "Remove third" : "+ Add product"}
        </button>
      </div>
      <div className={"comparison " + (ids.length === 3 ? "three" : "two")}>
        {ids.map((id) => {
          const p = D.prod(id),
            data = D.ranking(id),
            a = data.find((x) => x.usable)!,
            i = D.indicators.find((x) => x.product === id)!,
            n = D.upstream(id);
          return (
            <Panel
              title={p.name}
              key={id}
              action={
                <button
                  className="text"
                  onClick={() => go("products", { p: id })}
                >
                  Explore
                </button>
              }
            >
              <div className="stack">
                <Art p={id} />
                <div>
                  <h3>Tracked resources · {D.resourceList(id).length}</h3>
                  <Meter
                    n={
                      (100 * D.resourceList(id).length) /
                      D.resourceList("").length
                    }
                  />
                  <p>
                    {D.resourceList(id)
                      .map((m) => m.name)
                      .join(", ")}
                  </p>
                </div>
                <div>
                  <h3>Mapped economies · {D.countriesFor(id).length}</h3>
                  <Meter
                    n={(100 * D.countriesFor(id).length) / D.countries.length}
                    color="#79a7ff"
                  />
                  <p>
                    {[
                      "Design",
                      "Cultivation",
                      "Extraction",
                      "Processing",
                      "Manufacturing",
                      "Assembly",
                      "Trade",
                      "Distribution",
                    ]
                      .filter((s) => n.some((x) => D.phase(x) === s))
                      .join(" · ")}
                  </p>
                </div>
                <div>
                  {a ? (
                    <>
                      <h3>Highest concentration · {D.scoreText(a)}</h3>
                      <small>
                        {D.period(a.s)} · geographic score / 100 · bar shows
                        lower bound
                      </small>
                      <Meter n={a.low / 100} color="#f6ad61" />
                      <SeriesLink s={a.s} />
                      <Source id={a.s.source} />
                    </>
                  ) : (
                    <p>Insufficient coverage for a score.</p>
                  )}
                  <p>{p.concern}</p>
                </div>
                <div>
                  <h3>{i.metric}</h3>
                  <small>
                    Study example · {i.period} · {i.scope}
                  </small>
                  <p>
                    {D.num(i.value)} {i.unit} {i.basis}
                  </p>
                  <small>{i.boundary}</small>
                  <Source id={i.source} />
                </div>
                <div>
                  <h3>Coverage</h3>
                  <p>
                    {data.filter((d) => d.usable).length} of {data.length}{" "}
                    series scored. {D.evidence(id).length} source records.{" "}
                    {p.gap}
                  </p>
                </div>
              </div>
            </Panel>
          );
        })}
      </div>
      <Panel title="Common dependencies">
        <div className="chips">
          {D.materials
            .filter((m) => ids.every((p) => D.inProduct(p, m.id)))
            .map((m) => (
              <button
                key={m.id}
                className="chip"
                onClick={() =>
                  go("resources", { sid: D.forMaterial(m.id)[0].id })
                }
              >
                {m.name}
              </button>
            ))}
          {!D.materials.some((m) => ids.every((p) => D.inProduct(p, m.id))) &&
            "No shared inputs in these reference chains."}
        </div>
      </Panel>
      <Note>
        Bars use library counts for resources and economies, and a 0–100 scale
        for geographic concentration. The environmental figures have different
        functional units. None of these metrics establishes overall superiority.
      </Note>
    </>
  );
}
