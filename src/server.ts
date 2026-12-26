import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import * as D from "./engine";
import {
  validateNotebook,
  empty,
  Notebook,
  MAX_BYTES,
  serializeBackup,
} from "./storage";
export function init(db: DatabaseSync) {
  D.validate();
  db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS workspace_revision(singleton INTEGER PRIMARY KEY CHECK(singleton=1), revision INTEGER NOT NULL);
 INSERT OR IGNORE INTO workspace_revision VALUES (1,0);
 CREATE TABLE IF NOT EXISTS folder(name TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS investigation(id TEXT PRIMARY KEY,title TEXT,note TEXT,folder TEXT REFERENCES folder(name),saved TEXT,view TEXT);
 CREATE TEMP TABLE source(id TEXT PRIMARY KEY,title TEXT,metadata TEXT);
 CREATE TEMP TABLE region(code TEXT PRIMARY KEY,name TEXT);
 CREATE TEMP TABLE node(id TEXT PRIMARY KEY,label TEXT,stage TEXT,kind TEXT);
 CREATE TEMP TABLE edge(origin TEXT REFERENCES node(id),destination TEXT REFERENCES node(id),evidence TEXT REFERENCES source(id),use TEXT,PRIMARY KEY(origin,destination));
 CREATE TEMP TABLE company(name TEXT,node TEXT REFERENCES node(id),role TEXT,source TEXT REFERENCES source(id));
 CREATE TEMP TABLE facility(id TEXT PRIMARY KEY,company TEXT,region TEXT REFERENCES region(code),source TEXT REFERENCES source(id));
 CREATE TEMP TABLE series(id TEXT PRIMARY KEY,node TEXT REFERENCES node(id),stage TEXT,unit TEXT,source TEXT REFERENCES source(id));
 CREATE TEMP TABLE production(series TEXT REFERENCES series(id),region TEXT REFERENCES region(code),year INTEGER,amount REAL,estimated INTEGER,PRIMARY KEY(series,region,year));
 CREATE INDEX temp.by_region ON production(region,year);
 CREATE TEMP TABLE trade(id TEXT PRIMARY KEY,node TEXT REFERENCES node(id),origin TEXT REFERENCES region(code),destination TEXT REFERENCES region(code),amount REAL,unit TEXT,period TEXT,source TEXT REFERENCES source(id));
 CREATE TEMP TABLE indicator(id TEXT PRIMARY KEY,product TEXT REFERENCES node(id),metric TEXT,value REAL,unit TEXT,basis TEXT,source TEXT REFERENCES source(id),details TEXT);
 BEGIN;`);
  const add = (table: string, ...row: (number | string | null)[]) =>
    db
      .prepare(
        "INSERT INTO " +
          table +
          " VALUES (" +
          row.map(() => "?").join(",") +
          ")",
      )
      .run(...row);
  for (const s of D.sources) add("source", s.id, s.title, JSON.stringify(s));
  for (const cc of D.unique([
    ...D.countries,
    ...D.series.flatMap((s) => Object.keys(s.rows)),
  ]))
    add("region", cc, D.country(cc));
  for (const [id, label] of Object.entries(D.labels))
    add(
      "node",
      id,
      label,
      D.phase(id),
      D.prod(id) ? "product" : D.mat(id) ? "material" : "component",
    );
  for (const e of D.edges) add("edge", ...e);
  for (const co of D.companies) add("company", ...co);
  for (const s of D.series) {
    add("series", s.id, s.material, s.stage, s.unit, s.source);
    for (const [cc, rows] of Object.entries(s.rows))
      rows.forEach((v, i) =>
        add(
          "production",
          s.id,
          cc,
          s.years[i],
          v,
          Number(
            s.estimated[i] ||
              (s.years[i] === 2023 && !!s.estimated2023?.includes(cc)),
          ),
        ),
      );
  }
  for (const t of D.trade)
    add(
      "trade",
      t.id,
      t.material,
      t.from,
      t.to,
      t.value,
      t.unit,
      t.period,
      t.source,
    );
  for (const i of D.indicators)
    add(
      "indicator",
      i.id,
      i.product,
      i.metric,
      i.value,
      i.unit,
      i.basis,
      i.source,
      JSON.stringify(i),
    );
  db.exec("COMMIT");
}
export function load(db: DatabaseSync): Notebook {
  const folders = db
    .prepare("SELECT name FROM folder ORDER BY rowid")
    .all()
    .map((x) => String(x.name));
  if (!folders.length) return empty;
  const entries = db
    .prepare("SELECT * FROM investigation ORDER BY rowid")
    .all()
    .map((x) => ({
      id: String(x.id),
      title: String(x.title),
      note: String(x.note),
      folder: String(x.folder),
      date: String(x.saved),
      view: JSON.parse(String(x.view)),
    }));
  return validateNotebook({ folders, entries });
}
export function revision(db: DatabaseSync) {
  return (
    '"' +
    String(
      db
        .prepare("SELECT revision FROM workspace_revision WHERE singleton=1")
        .get()!.revision,
    ) +
    '"'
  );
}
class Conflict extends Error {}
export function save(db: DatabaseSync, n: Notebook, expected?: string) {
  serializeBackup(n);
  db.exec("BEGIN IMMEDIATE");
  try {
    if (expected !== undefined && expected !== revision(db))
      throw new Conflict();
    db.exec("DELETE FROM investigation;DELETE FROM folder;");
    for (const f of n.folders)
      db.prepare("INSERT INTO folder VALUES (?)").run(f);
    for (const x of n.entries)
      db.prepare("INSERT INTO investigation VALUES (?,?,?,?,?,?)").run(
        x.id,
        x.title,
        x.note,
        x.folder,
        x.date,
        JSON.stringify(x.view),
      );
    db.exec("UPDATE workspace_revision SET revision=revision+1");
    const tag = revision(db);
    db.exec("COMMIT");
    return tag;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
export function backend(
  db: DatabaseSync,
  html: string,
  port: number,
  previewPort = port,
) {
  return createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    const reply = (status: number, value: unknown) => {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    };
    try {
      const path = req.url || "",
        host = req.headers.host || "";
      if (
        ![port, previewPort].some((p) =>
          ["localhost:" + p, "127.0.0.1:" + p].includes(host),
        ) ||
        (req.headers.origin && req.headers.origin !== "http://" + host)
      )
        return reply(403, "Local access only");
      if (req.method === "GET") {
        if (path === "/" || path === "/index.html") {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(
            html.replace('data-backend="offline"', 'data-backend="local"'),
          );
          return;
        }
        if (path === "/api/investigations") {
          db.exec("BEGIN");
          try {
            res.setHeader("ETag", revision(db));
            const n = load(db);
            db.exec("COMMIT");
            return reply(200, n);
          } catch (e) {
            if (db.isTransaction) db.exec("ROLLBACK");
            throw e;
          }
        }
        if (path === "/api/catalog")
          return reply(200, {
            products: D.products,
            series: D.series,
            indicators: D.indicators,
            trade: D.trade,
            sources: D.sources,
            edges: D.edges,
            materials: D.materials,
          });
        if (
          /^\/api\/country\/[A-Z]{2}$/.test(path) &&
          D.countries.includes(path.slice(-2))
        )
          return reply(
            200,
            db
              .prepare(
                "SELECT p.*,s.unit,s.stage,s.source FROM production p JOIN series s ON s.id=p.series WHERE region=? ORDER BY year DESC",
              )
              .all(path.slice(-2)),
          );
        if (path === "/api/risks") return reply(200, D.ranking(""));
      }
      if (
        (path === "/api/investigations" && req.method === "PUT") ||
        (path === "/api/scenario" && req.method === "POST")
      ) {
        if (
          req.headers["x-opentrace"] !== "workspace" ||
          req.headers["content-type"] !== "application/json"
        )
          return reply(403, "Invalid request");
        let size = 0;
        const bytes: Buffer[] = [];
        for await (const block of req) {
          size += block.length;
          if (size > MAX_BYTES) return reply(413, "Request too large");
          bytes.push(block);
        }
        const data = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(
            Buffer.concat(bytes),
          ),
        );
        if (path === "/api/scenario") return reply(200, D.simulate(data));
        res.setHeader("ETag", save(db, data, req.headers["if-match"] ?? '"0"'));
        return reply(200, { ok: true });
      }
      reply(404, "Unknown resource");
    } catch (e) {
      if (e instanceof Conflict)
        return reply(409, "Workspace changed. Reload before saving.");
      console.error("Request failed", e instanceof Error ? e.name : "error");
      reply(400, "Request could not be processed");
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.env.OPENTRACE_HOME || join(homedir(), ".opentrace");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(root, "workspace.sqlite"));
  init(db);
  const portArg = process.argv.indexOf("--port");
  const port = Number(
    portArg >= 0 ? process.argv[portArg + 1] : process.env.PORT || 4180,
  );
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Select a valid port from 1 to 65535.");
  const html = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "index.html"),
    "utf8",
  );
  const previewIndex = process.argv.indexOf("--preview-port");
  const previewPort =
    previewIndex >= 0 ? Number(process.argv[previewIndex + 1]) : port;
  if (!Number.isInteger(previewPort) || previewPort < 1 || previewPort > 65535)
    throw Error("Invalid preview port.");
  backend(db, html, port, previewPort).listen(port, "127.0.0.1", () =>
    console.log("OpenTrace is available at http://127.0.0.1:" + port),
  );
}
