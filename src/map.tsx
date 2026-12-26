import { useMemo, useState, useRef } from "react";
import {
  geoCentroid,
  geoEquirectangular,
  geoPath,
  geoGraticule10,
} from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-110m.json";
import { Plus, Minus, LocateFixed, Maximize2, Globe2 } from "lucide-react";
import * as D from "./engine";
import { IconButton, Select, Segment, emptyMessage, Flag } from "./ui";
const projection = geoEquirectangular()
  .scale(1000 / (Math.PI * 2))
  .translate([500, 240]);
const path = geoPath(projection);
const points: Record<string, [number, number]> = {
  US: [-100, 39],
  CA: [-106, 58],
  FR: [2, 46],
  RU: [94, 59],
  CN: [104, 35],
  AU: [134, -25],
  JP: [139, 37],
  ID: [116, -4],
  KR: [128, 36],
  PH: [123, 12],
  FI: [26, 64],
  TW: [121, 24],
  NC: [165, -21],
  BH: [50.6, 26],
  NO: [10, 62],
  MY: [102, 4],
  NZ: [173, -41],
  CL: [-71, -31],
  VN: [107, 15],
  CD: [23, -4],
  IN: [79, 22],
  BR: [-52, -10],
  AR: [-64, -35],
};
const borders = (
  feature(atlas as any, atlas.objects.countries as any) as any
).features
  .map((g: any) => {
    const cc = D.codes[String(g.id || "").padStart(3, "0")];
    if (cc && !points[cc]) points[cc] = geoCentroid(g);
    return { cc, d: path(g), label: g.properties.name };
  })
  .filter((b: any) => b.cc !== "AQ");
const xy = (cc: string) => projection(points[cc])!;
const grid = path(geoGraticule10());
export const colors: Record<string, string> = {
  Extraction: "#29e1c4",
  Cultivation: "#29e1c4",
  Processing: "#ffb666",
  Manufacturing: "#ab96ff",
  Assembly: "#ab96ff",
  Trade: "#66b7ff",
};
export function MapPanel({
  p,
  f,
  set,
  open,
  full,
  expand,
}: {
  p: string;
  f: D.MapState;
  set: (x: Partial<D.MapState>) => void;
  open: (c: string) => void;
  full?: boolean;
  expand?: () => void;
}) {
  const [hover, H] = useState(""),
    [edge, E] = useState("");
  const group = useRef<SVGSVGElement>(null);
  const drag = useRef<number[] | null>(null),
    moved = useRef(false);
  const data = useMemo(
    () => D.mapped(p, f),
    [p, f.material, f.stage, f.cc, f.band, f.coverage, f.layer],
  );
  const { nodes, codes, links } = data;
  const [z, dx, dy] = [f.zoom, f.dx, f.dy];
  const zoom = (v: number) => {
    const next = Math.max(1, Math.min(8, v));
    set({
      zoom: next,
      dx: next === 1 ? 0 : (dx * next) / z,
      dy: next === 1 ? 0 : (dy * next) / z,
    });
  };
  const reset = () => set({ zoom: 1, dx: 0, dy: 0 });
  const selected = links.find((t) => t.id === edge);
  const list = nodes.filter((n) => n.cc === hover);
  const pos = (cc: string) => {
    const [x, y] = xy(cc);
    return [(x - 500) * z + 500 + dx, (y - 212) * z + 212 + dy];
  };
  const key = hover || selected?.to;
  const [x, y] = key ? pos(key) : [0, 0];
  const markerOrder = codes
    .filter((c) => points[c])
    .map((cc) => ({
      cc,
      all: nodes.filter((n) => n.cc === cc).sort((a, b) => b.weight - a.weight),
    }))
    .sort((a, b) => a.all[0].weight - b.all[0].weight);
  return (
    <section className={"panel atlas " + (full ? "large" : "")}>
      <div className="panelHead">
        <h2>
          <Globe2 />
          Supply chain network
        </h2>
        <div className="row">
          <Segment
            values={D.layers}
            value={f.layer}
            set={(layer) =>
              set(
                layer === "Trade"
                  ? { layer, band: "", stage: "", coverage: "" }
                  : layer === "Production" && f.stage === "Trade"
                    ? { layer, stage: "" }
                    : { layer },
              )
            }
          />
          {expand && (
            <IconButton label="Expand map" onClick={expand}>
              <Maximize2 />
            </IconButton>
          )}
        </div>
      </div>
      <div className="mapSurface">
        <svg
          viewBox="0 0 1000 424"
          ref={group}
          role="img"
          aria-label={
            "World map of documented production and trade. " +
            codes.length +
            " economies, " +
            links.length +
            " schematic trade links. Use the country controls on the full map for details."
          }
          onPointerDown={(e) => {
            moved.current = false;
            drag.current = [e.clientX, e.clientY, dx, dy];
          }}
          onPointerMove={(e) => {
            if (!drag.current || !e.buttons) return;
            const [x, y, a, b] = drag.current,
              k = 1000 / group.current!.getBoundingClientRect().width;
            if (Math.hypot(e.clientX - x, e.clientY - y) < 4 && !moved.current)
              return;
            group.current!.setPointerCapture(e.pointerId);
            moved.current = true;
            H("");
            E("");
            const maxX = z * 500 - 200,
              maxY = z * 212 - 120;
            set({
              dx: Math.min(maxX, Math.max(-maxX, a + (e.clientX - x) * k)),
              dy: Math.min(maxY, Math.max(-maxY, b + (e.clientY - y) * k)),
            });
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={() => {
            H("");
            E("");
            drag.current = null;
          }}
        >
          <defs>
            <pattern
              id="dots"
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r=".9" fill="var(--landDot)" />
            </pattern>
            <linearGradient id="link">
              <stop stopColor="#25e5bd" />
              <stop offset="1" stopColor="#52baff" />
            </linearGradient>
            <marker
              id="tip"
              viewBox="0 0 10 10"
              refX="10"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 0L10 5L0 10Z" fill="#61dcff" />
            </marker>
          </defs>
          <g
            transform={`translate(${dx + 500} ${dy + 212}) scale(${z}) translate(-500 -212)`}
          >
            <path
              d={grid || ""}
              fill="none"
              stroke="var(--grid)"
              strokeWidth=".55"
            />
            {borders.map(({ d, cc, label }: any, i: number) => (
              <path
                key={i}
                d={d}
                fill={
                  cc && cc === hover
                    ? "var(--focusLand)"
                    : codes.includes(cc)
                      ? "var(--activeLand)"
                      : "var(--land)"
                }
                stroke="var(--coast)"
                strokeWidth=".72"
                className={codes.includes(cc) ? "click" : ""}
                onPointerEnter={() => {
                  if (codes.includes(cc)) H(cc);
                }}
                onPointerLeave={() => H("")}
                onClick={() => !moved.current && codes.includes(cc) && open(cc)}
              />
            ))}
            <path
              d={borders.map((b: any) => b.d).join(" ")}
              fill="url(#dots)"
              pointerEvents="none"
            />
            {links.map((t, i) => {
              const [ax, ay] = xy(t.from),
                [bx, by] = xy(t.to),
                bend = Math.min(
                  174,
                  Math.max(18, Math.abs(bx - ax) * 0.24 + (i % 4) * 8),
                );
              const d = `M${ax},${ay} Q${(ax + bx) / 2},${Math.max(-12, (ay + by) / 2 - bend)} ${bx},${by}`;
              const active = t.id === edge || [t.to, t.from].includes(hover);
              return (
                <g
                  key={t.id}
                  fill="none"
                  className="click"
                  onPointerEnter={() => E(t.id)}
                  onPointerLeave={() => E("")}
                  onClick={() => !moved.current && open(t.to)}
                >
                  <path d={d} stroke="transparent" strokeWidth={6 / z} />
                  <path
                    d={d}
                    stroke={active ? "#fff" : "url(#link)"}
                    strokeWidth={(active ? 2.6 : 1.45) / Math.sqrt(z)}
                    opacity={active ? 1 : edge || hover?.length ? 0.19 : 0.72}
                    markerEnd="url(#tip)"
                  />
                </g>
              );
            })}
            {markerOrder.map(({ cc, all }) => {
              const [x, y] = xy(cc),
                n = all[0],
                big =
                  n.weight > 28 ||
                  all.length >= 5 ||
                  [hover, f.cc].includes(cc),
                r = big ? 5.7 : all.length > 1 ? 3.5 : 2.5;
              const color = colors[n.stage];
              return (
                <g
                  key={cc}
                  data-cc={cc}
                  className="click marker"
                  transform={`translate(${x},${y}) scale(${1 / Math.sqrt(z)})`}
                  onClick={() => !moved.current && open(cc)}
                  onPointerEnter={() => H(cc)}
                  onPointerLeave={() => H("")}
                >
                  <circle
                    r={r * 2.45}
                    fill={color}
                    opacity={big ? 0.15 : 0.07}
                  />
                  {big && (
                    <circle
                      r={r * 1.75}
                      fill="none"
                      stroke={color}
                      opacity=".6"
                      strokeWidth="1"
                    />
                  )}
                  <circle
                    r={r}
                    stroke="var(--sea)"
                    strokeWidth="1.35"
                    fill={color}
                  />
                  {big && <circle r="2.1" fill="white" />}
                </g>
              );
            })}
          </g>
        </svg>
        {!codes.length && (
          <div className="noMap">
            {emptyMessage("No mapped records match these filters.")}
          </div>
        )}
        {key && (
          <div
            className="tip"
            style={{
              left:
                "clamp(4px, " +
                (x / 10 + 2) +
                "%, 100% - min(245px, 54%) - 4px)",
              top: Math.min(45, Math.max(1, y / 4.24)) + "%",
            }}
          >
            {selected ? (
              <>
                <b>
                  {D.country(selected.from)} → {D.country(selected.to)}
                </b>
                <span>
                  {D.tradeName(selected.material)} · {selected.period}
                </span>
                <span>
                  {D.num(selected.value)} {selected.unit}
                </span>
              </>
            ) : (
              <>
                <b>
                  <Flag cc={hover} />
                  {D.country(hover)}
                </b>
                {list.slice(0, 3).map((n, i) => (
                  <span key={i}>
                    {n.label} · {n.stage}
                  </span>
                ))}
              </>
            )}
          </div>
        )}
        <div className="mapControls">
          <IconButton label="Zoom in" onClick={() => zoom(z * 1.45)}>
            <Plus />
          </IconButton>
          <IconButton label="Zoom out" onClick={() => zoom(z / 1.45)}>
            <Minus />
          </IconButton>
          <IconButton label="Centre map" onClick={reset}>
            <LocateFixed />
          </IconButton>
        </div>
      </div>
      <div className="legend">
        {[
          ["Extraction", "Mining / crops"],
          ["Processing", "Processing"],
          ["Manufacturing", "Manufacturing"],
          ["Trade", "Trade"],
        ].map(([s, t]) => (
          <span key={s}>
            <i style={{ background: colors[s] }} />
            {t}
          </span>
        ))}
        <small>{links.length} schematic trade links</small>
      </div>
    </section>
  );
}
export function MapFilters({
  p,
  f,
  set,
}: {
  p: string;
  f: D.MapState;
  set: (v: Partial<D.MapState>) => void;
}) {
  return (
    <div className="filters">
      <Select
        label="Material"
        value={f.material}
        set={(material) => set({ material })}
        list={D.materialList(p)}
        all="All inputs"
      />
      <Select
        label="Stage"
        value={f.stage}
        set={(stage) => set({ stage })}
        list={D.mapStages}
        all="All stages"
      />
      <Select
        label="Country"
        value={f.cc}
        set={(cc) => set({ cc })}
        list={D.countriesFor(p).map((c) => ({ id: c, name: D.country(c) }))}
        all="All countries"
      />
      <Select
        label="Concentration"
        value={f.band}
        set={(band) => set({ band })}
        list={["High", "Moderate", "Lower", "Uncertain"]}
        all="All risk bands"
      />
      <Select
        label="Coverage"
        value={f.coverage}
        set={(coverage) => set({ coverage })}
        list={["Numeric", "Context"]}
        all="All evidence"
      />
      <button className="text" onClick={() => set(D.initialMap)}>
        Reset
      </button>
    </div>
  );
}
