// Redraws the pictures in docs/ from the PC preview, using sample data.
// Usage: node readme-images.js [output folder]
// Uses the installed Microsoft Edge; set BROWSER=chrome for Google Chrome.
const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const { mkdirSync, readdirSync, readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");

const ROOT = join(__dirname, "..", "..");
const CARS = join(ROOT, "widgets", "cars");
const OUT = resolve(process.argv[2] || join(ROOT, "docs"));
const PORT = 4199;

const STYLE = `
  main { display: none !important }
  body { padding: 0 !important; margin: 0 !important; background: #fff !important }
  #shot { display: inline-grid; gap: 22px 26px; padding: 28px; background: #dfe5e2 }
  #shot figure { margin: 0 }
  #shot figcaption { font: 600 14px "Segoe UI", sans-serif; color: #39433e; margin: 0 0 8px 4px }
  #shot .row { display: flex; align-items: center; gap: 18px }
  #shot .widget { box-shadow: 0 6px 18px #0003; flex: none }
  #shot .stage { padding: 16px; width: auto }
  #shot .stage .widget { box-shadow: none }
  #colours { display: inline-block; padding: 28px; background: #26302b; font-family: "Segoe UI", sans-serif }
  #colours h2 { font-size: 18px; font-weight: 600; color: #fff; margin: 6px 0 14px }
  #colours div { display: grid; grid-template-columns: repeat(5, 200px); gap: 16px 22px; margin-bottom: 22px }
  #colours figure { margin: 0 }
  #colours figcaption { font-size: 12px; color: #c5d0ca; text-align: center; margin-top: 4px }`;

const ALL_DESIGNS = ["modern", "modern2", "showroom", "bento", "week", "activity", "trip", "month", "ring", "classic", "minimal"];
const title = (name) => name.replace(/^./, (c) => c.toUpperCase()).replace(/(\d)$/, " $1");

const SHOTS = {
  "hero.png": [3, ["dark", "light"].flatMap((theme) => ["kushaq lava blue", "slavia cherry red", "kylaq olive gold"].map((car) => ({ style: `modern2 ${theme} ${car}` })))],
  "cars.png": [2, [
    { caption: "Kushaq", style: "modern2 dark lava blue" },
    { caption: "Slavia", style: "slavia modern2 dark crystal blue" },
    { caption: "Kushaq, 2026 facelift", style: "modern2 dark cherry red" },
    { caption: "Slavia, 2026 facelift", style: "slavia modern2 dark arctic silver" },
    { caption: "Kylaq", style: "kylaq modern2 dark olive gold" },
    { caption: "Kylaq with black roof", style: "kylaq modern2 dark cappuccino beige" },
  ]],
  "designs.png": [3, ALL_DESIGNS.map((design) => ({ caption: title(design), style: `${design} dark` }))],
  "sizes.png": [3, [
    { caption: "Small", family: ["small"], style: "modern2 dark" },
    { caption: "Large", family: ["large"], style: "modern2 dark" },
    { caption: "Large, data designs", family: ["large"], style: "bento dark" },
  ]],
  "themes.png": [2, [
    { caption: "Light", style: "modern2 light", stage: "light" },
    { caption: "Dark", style: "modern2 dark", stage: "dark" },
    { caption: "Transparent", style: "modern2 transparent", stage: "wallpaper" },
    { caption: "Clear or Tinted icons", style: "modern2 clear", stage: "wallpaper glass" },
  ]],
  "lock-screen.png": [1, [{ family: ["accessoryCircular", "accessoryRectangular", "accessoryInline"], style: "", stage: "wallpaper" }]],
};

// Runs in the browser. drawWidget comes from preview.html.
async function drawShot({ columns, items }) {
  const host = Object.assign(document.createElement("div"), { id: "shot" });
  host.style.gridTemplateColumns = `repeat(${columns}, max-content)`;
  document.body.prepend(host);
  for (const { caption, family = ["medium"], style, stage } of items) {
    const figure = document.createElement("figure");
    if (caption) figure.append(Object.assign(document.createElement("figcaption"), { textContent: caption }));
    const holder = document.createElement("div");
    holder.className = stage ? `stage ${stage}` : "";
    if (family.length > 1) holder.classList.add("row");
    holder.style.colorScheme = style.includes("light") ? "light" : "dark";
    for (const size of family) {
      const sample = await fetch(`/sample?family=${size}&style=${encodeURIComponent(style)}`);
      holder.append(drawWidget(await sample.json(), size));
    }
    figure.append(holder);
    host.append(figure);
  }
  await Promise.all([...host.querySelectorAll("img")].map((image) => image.decode().catch(() => {})));
}

async function drawColours(groups) {
  const host = Object.assign(document.createElement("div"), { id: "colours" });
  document.body.prepend(host);
  for (const [heading, cars] of groups) {
    const grid = document.createElement("div");
    for (const { caption, src } of cars) {
      const figure = document.createElement("figure");
      figure.append(Object.assign(new Image(200), { src }), Object.assign(document.createElement("figcaption"), { textContent: caption }));
      grid.append(figure);
    }
    host.append(Object.assign(document.createElement("h2"), { textContent: heading }), grid);
  }
  await Promise.all([...host.querySelectorAll("img")].map((image) => image.decode()));
}

function carPictures(car, facelift) {
  return readdirSync(join(CARS, car))
    .filter((file) => file.startsWith("2026-") === facelift && !file.includes("clear"))
    .map((file) => ({
      caption: title(file.replace(/^2026-|\.png$/g, "").replace(/-/g, " ")),
      src: `data:image/png;base64,${readFileSync(join(CARS, car, file), "base64")}`,
    }));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const preview = spawn(process.execPath, [join(ROOT, "tools", "preview.js"), join(ROOT, "widgets", "openWidgetVAG.js"), String(PORT)], { stdio: ["ignore", "pipe", "inherit"] });
  let browser;
  try {
    await new Promise((ready, failed) => {
      preview.stdout.once("data", ready);
      preview.once("exit", () => failed(new Error("The preview did not start")));
    });
    browser = await chromium.launch({ channel: process.env.BROWSER || "msedge" });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1400 }, deviceScaleFactor: 1.5 });
    const shoot = async (name, selector, draw, input) => {
      await page.goto(`http://127.0.0.1:${PORT}/`);
      await page.addStyleTag({ content: STYLE });
      await page.evaluate(draw, input);
      await page.locator(selector).screenshot({ path: join(OUT, name) });
      console.log(name);
    };
    for (const [name, [columns, items]] of Object.entries(SHOTS)) await shoot(name, "#shot", drawShot, { columns, items });
    await shoot("colours-kylaq.png", "#colours", drawColours, [["Kylaq", carPictures("kylaq", false)]]);
    for (const [name, car] of [["colours.png", "kushaq"], ["colours-slavia.png", "slavia"]])
      await shoot(name, "#colours", drawColours, [["Before the 2026 facelift", carPictures(car, false)], ["2026 facelift", carPictures(car, true)]]);
  } finally {
    if (browser) await browser.close();
    preview.kill();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
