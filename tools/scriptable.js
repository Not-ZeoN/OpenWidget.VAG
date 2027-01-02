// Stand-ins for the Scriptable APIs the widgets use, so scripts can run in Node.
// Views are recorded as plain objects, which preview.html draws.
const { existsSync, readFileSync } = require("node:fs");
const { dirname, join } = require("node:path");

const AsyncFunction = (async () => {}).constructor;

class Color {
  constructor(hex, alpha = 1) {
    this.css = hex + Math.round(alpha * 255).toString(16).padStart(2, "0");
  }
  static dynamic(light, dark) {
    return { css: `light-dark(${light.css}, ${dark.css})` };
  }
}

// Rough drawings of the few SF Symbols the widgets use.
const SYMBOLS = {
  "mappin.and.ellipse": '<path d="M12 2a5 5 0 0 0-5 5c0 4 5 9 5 9s5-5 5-9a5 5 0 0 0-5-5zm0 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/><path d="M7 15c-3 .6-5 1.700-5 3 0 2 4.500 3.500 10 3.500S22 20 22 18c0-1.300-2-2.400-5-3l-1 1.500c2.400.4 4 1 4 1.500 0 .8-3.500 2-8 2s-8-1.200-8-2c0-.5 1.600-1.100 4-1.500z"/>',
  "arrow.triangle.turn.up.right.diamond.fill": '<path fill-rule="evenodd" d="M12 1 23 12 12 23 1 12zM8 16v-4a2 2 0 0 1 2-2h3V7l4 4-4 4v-3h-3v4z"/>',
  "fuelpump.fill": '<path fill-rule="evenodd" d="M4 3h9v8h2v6a1 1 0 0 0 2 0V9l-2-2 1-1 4 3v8a3 3 0 0 1-6 0v-4h-1v8H4zm2 2v5h5V5z"/>',
  speedometer: '<path fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 2.200a8.800 8.800 0 1 1 0 17.600 8.800 8.800 0 0 1 0-17.600z"/><path d="M17.500 7.500 13.800 13.200a2.200 2.200 0 1 1-2.400-2.100z"/><circle cx="6.500" cy="13" r="1.200"/><circle cx="8" cy="8.500" r="1.200"/><circle cx="12" cy="6.500" r="1.200"/><circle cx="17.500" cy="13" r="1.200"/>',
  "arrow.clockwise": '<path d="M12 4a8 8 0 1 0 8 8h-2.300A5.700 5.700 0 1 1 12 6.300V10l6-5-6-5z"/>',
};

const font = (weight, rounded) => (size) => ({ size, weight, rounded });

class Stack {
  constructor(vertical) {
    this.node = { type: "stack", vertical, center: false, spacing: 0, children: [] };
  }
  set spacing(n) {
    this.node.spacing = n;
  }
  set backgroundGradient(g) {
    this.node.gradient = g.colors.map((c) => c.css);
  }
  set backgroundColor(c) {
    this.node.background = c.css;
  }
  set backgroundStyle(s) {
    this.node.transparent = s === "transparent";
  }
  set borderWidth(n) {
    this.node.borderWidth = n;
  }
  set borderColor(c) {
    this.node.borderColor = c.css;
  }
  set cornerRadius(n) {
    this.node.cornerRadius = n;
  }
  set size(s) {
    this.node.size = s;
  }
  set url(u) {
    this.node.url = u;
  }
  set addAccessoryWidgetBackground(on) {
    this.node.disc = on;
  }
  setAction(label) {
    this.node.action = label;
  }
  setPadding(...sides) {
    this.node.padding = sides;
  }
  layoutVertically() {
    this.node.vertical = true;
  }
  centerAlignContent() {
    this.node.center = true;
  }
  addSpacer(length = null) {
    this.node.children.push({ type: "spacer", length });
  }
  addStack() {
    const s = new Stack(false);
    this.node.children.push(s.node);
    return s;
  }
  addProgress(value, { progressColor, trackColor, thickness }) {
    const s = this.addStack();
    s.node.ring = { value: Math.min(100, Math.max(0, value)), color: progressColor.css, track: trackColor.css, thickness };
    s.centerAlignContent();
    return s;
  }
  addImage(image) {
    const i = { type: "image", src: image.src };
    this.node.children.push(i);
    return i;
  }
  addText(value) {
    const t = { type: "text", value: String(value) };
    this.node.children.push(t);
    return t;
  }
}

// A PNG keeps its size in its first bytes.
function readPng(path) {
  const file = readFileSync(path);
  return { src: `data:image/png;base64,${file.toString("base64")}`, size: { width: file.readUInt32BE(16), height: file.readUInt32BE(20) } };
}

function describe(url) {
  const u = new URL(url);
  const path = u.pathname.split("/").map((p) => (/\d{5,}|^[0-9a-f-]{16,}$/i.test(p) ? "…" : p)).join("/");
  return u.host + path;
}

module.exports = async function runScript({ script, screen = 393, inWidget, family, parameter, keychain, prompt, show, log }) {
  class ListWidget extends Stack {
    constructor() {
      super(true);
    }
    async presentSmall() {
      show(this.node, "small");
    }
    async presentMedium() {
      show(this.node, "medium");
    }
    async presentLarge() {
      show(this.node, "large");
    }
  }
  // The script's own folder plays the part of Scriptable's folder on the phone.
  const files = {
    documentsDirectory: () => dirname(script),
    joinPath: join,
    fileExists: existsSync,
    isFileDownloaded: () => true,
    readImage: readPng,
  };
  const globals = {
    Color,
    ListWidget,
    LinearGradient: class {},
    SFSymbol: {
      named: (name) =>
        SYMBOLS[name]
          ? { applyFont() {}, image: { src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${SYMBOLS[name]}</svg>`)}` } }
          : null,
    },
    Size: class {
      constructor(width, height) {
        Object.assign(this, { width, height });
      }
    },
    Device: { screenSize: () => ({ width: screen, height: Math.round(screen * 2.17) }) },
    FileManager: { iCloud: () => files, local: () => files },
    Font: {
      systemFont: font(400),
      semiboldSystemFont: font(600),
      boldRoundedSystemFont: font(700, true),
    },
    Request: class {
      constructor(url) {
        this.url = url;
        this.method = "GET";
        this.headers = {};
        this.timeoutInterval = 60;
      }
      async loadString() {
        const line = `${this.method} ${describe(this.url)}`;
        try {
          const res = await fetch(this.url, {
            method: this.method,
            headers: this.headers,
            body: this.body,
            signal: AbortSignal.timeout(this.timeoutInterval * 1000),
          });
          this.response = { statusCode: res.status, headers: Object.fromEntries(res.headers) };
          log(`${line} → ${res.status}`);
          return await res.text();
        } catch (e) {
          log(`${line} → failed (${(e.cause && e.cause.code) || e.name})`);
          throw e;
        }
      }
    },
    Keychain: {
      contains: (k) => keychain.has(k),
      get: (k) => keychain.get(k),
      set: (k, v) => void keychain.set(k, v),
      remove: (k) => void keychain.delete(k),
    },
    Timer: { schedule: (ms, repeats, done) => setTimeout(done, ms) },
    UUID: { string: () => crypto.randomUUID().toUpperCase() },
    Alert: class {
      actions = [];
      addTextField(placeholder) {
        this.field = placeholder;
        return { setNumberPadKeyboard() {} };
      }
      addAction(label) {
        this.actions.push(label);
      }
      addCancelAction(label) {
        this.cancel = label;
      }
      async presentAlert() {
        const { title, message, field, actions, cancel } = this;
        this.answer = await prompt({ title, message, field, actions, cancel });
        return this.answer.button;
      }
      presentSheet() {
        return this.presentAlert();
      }
      textFieldValue() {
        return this.answer.text || "";
      }
    },
    config: { runsInWidget: inWidget, widgetFamily: family },
    args: { widgetParameter: parameter },
    Script: { setWidget: (w) => show(w.node, family), complete() {} },
  };
  await new AsyncFunction(...Object.keys(globals), readFileSync(script, "utf8"))(...Object.values(globals));
};
