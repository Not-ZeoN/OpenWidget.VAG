// Runs a Scriptable widget on this PC and draws it in the browser.
// Usage: node tools/preview.js [script] [port]
// Sign-in data is kept in memory only and is gone when this process stops.
const http = require("node:http");
const { readFileSync } = require("node:fs");
const { join, resolve, basename } = require("node:path");

const SCRIPT = resolve(process.argv[2] || join(__dirname, "..", "widgets", "openWidgetVAG.js"));
const PORT = Number(process.argv[3]) || 4173;

// Reloaded on every run, so edits show up without a restart (which would erase the sign-in).
function runScript(options) {
  const path = require.resolve("./scriptable.js");
  delete require.cache[path];
  return require(path)({ script: SCRIPT, ...options });
}

// ---- one interactive run at a time

const keychain = new Map();
let current = null;
let nextId = 1;

function start() {
  if (current && current.answer) current.answer({ button: -1 });
  const run = { id: nextId++, running: true, prompt: null, widget: null, family: null, log: [], error: null, answer: null };
  current = run;
  runScript({
    inWidget: false,
    keychain,
    log: (line) => run.log.push(line),
    show: (widget, family) => Object.assign(run, { widget, family }),
    prompt: (details) =>
      new Promise((done) => {
        run.prompt = { ...details, id: nextId++ };
        run.answer = (value) => {
          run.prompt = run.answer = null;
          done(value);
        };
      }),
  })
    .catch((e) => (run.error = e.message))
    .finally(() => (run.running = false));
}

function state() {
  if (!current) return { running: false, signedIn: false, log: [] };
  const { answer, ...visible } = current;
  return { ...visible, signedIn: [...keychain.keys()].some((k) => k.endsWith(".session")) };
}

async function sample(family, style, screen) {
  let node = null;
  await runScript({
    inWidget: true,
    family,
    screen,
    parameter: `demo ${style}`,
    keychain: new Map(),
    log() {},
    show: (n) => (node = n),
    prompt: async () => ({ button: -1 }),
  });
  return node;
}

// ---- web page

const page = () => readFileSync(join(__dirname, "preview.html"), "utf8").replaceAll("{{SCRIPT}}", basename(SCRIPT));

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10000) throw new Error("Too large");
  }
  return raw ? JSON.parse(raw) : {};
}

const ORIGINS = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];

const server = http.createServer(async (req, res) => {
  const send = (status, body, type = "application/json") => {
    res.writeHead(status, { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store" });
    res.end(type === "application/json" ? JSON.stringify(body) : body);
  };
  try {
    // Stops other websites open in the browser from driving this page.
    if (!ORIGINS.includes(req.headers.host)) return send(403, { error: "Forbidden" });
    if (req.method === "POST" && !ORIGINS.some((o) => req.headers.origin === `http://${o}`)) return send(403, { error: "Forbidden" });

    const route = `${req.method} ${req.url}`;
    if (route === "GET /") return send(200, page(), "text/html");
    if (route.startsWith("GET /sample?")) {
      const query = new URL(req.url, "http://localhost").searchParams;
      return send(200, await sample(query.get("family"), query.get("style"), Number(query.get("screen")) || undefined));
    }
    if (route === "GET /state") return send(200, state());
    if (route === "POST /start") {
      start();
      return send(200, {});
    }
    if (route === "POST /answer") {
      const { id, button, text } = await readBody(req);
      if (current && current.prompt && current.prompt.id === id) current.answer({ button: Number(button), text: String(text || "") });
      return send(200, {});
    }
    send(404, { error: "Not found" });
  } catch (e) {
    send(500, { error: e.message });
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`Preview of ${basename(SCRIPT)}: http://127.0.0.1:${PORT}`));