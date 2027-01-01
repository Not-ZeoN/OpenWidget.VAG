// The first picture in the README: each car's widget on a drawn iPhone. Used by readme-images.js.
// The icons come from Windows' own icon font, so redraw this one on Windows.

const PHONES = [
  {
    family: "medium",
    style: "kushaq modern2 dark lava blue",
    wallpaper: "radial-gradient(circle at 15% 10%, #5f93c9, transparent 55%), radial-gradient(circle at 90% 65%, #1c4f7c, transparent 60%), #27466b",
  },
  {
    family: "medium",
    style: "slavia ring light cherry red",
    wallpaper: "radial-gradient(circle at 85% 8%, #f0a58c, transparent 55%), radial-gradient(circle at 10% 70%, #8a2f4a, transparent 60%), #b4566a",
  },
  {
    family: "large",
    style: "kylaq modern dark olive gold",
    wallpaper: "radial-gradient(circle at 20% 8%, #c9cf7a, transparent 55%), radial-gradient(circle at 90% 70%, #3e5a2c, transparent 60%), #75853f",
  },
];

// Name, character in the icon font, background, colour.
const APPS = [
  ["Calendar", "E787", "#fff", "#d8433b"],
  ["Photos", "EB9F", "#fff", "#8a5cd0"],
  ["Camera", "E722", "#d9dcdf", "#333"],
  ["Mail", "E715", "#2f86ea", "#fff"],
  ["Clock", "E823", "#1b1c1e", "#fff"],
  ["Weather", "E706", "#4aa3e8", "#ffe27a"],
  ["Notes", "E70B", "#f8d65a", "#5a4a12"],
  ["Maps", "E707", "#58b368", "#fff"],
  ["Music", "E8D6", "#ec4a62", "#fff"],
  ["Health", "EB51", "#fff", "#ec4a62"],
  ["Calculator", "E8EF", "#2a2b2e", "#ff9f2e"],
  ["Settings", "E713", "#8b9095", "#fff"],
  ["Contacts", "E77B", "#c9b79c", "#4d4233"],
  ["Videos", "E714", "#35b6a5", "#fff"],
  ["Files", "E8B7", "#fff", "#2f86ea"],
  ["Browser", "E774", "#3b6fe0", "#fff"],
];

const PHONE_STYLE = `
  #phones { position: relative; width: 1600px; height: 900px; overflow: hidden; background: radial-gradient(circle at 50% 0, #2b4a3a, transparent 65%), #0e1814; font-family: "Segoe UI Variable Display", "Segoe UI", sans-serif; color: #fff; text-align: center }
  #phones h1 { font-size: 58px; line-height: 1; font-weight: 700; letter-spacing: -1px; margin: 0; padding-top: 34px }
  #phones > p { font-size: 27px; line-height: 1.2; color: #c3d3ca; margin: 14px 0 0 }
  #phones .phones { position: absolute; top: 176px; left: 0; right: 0; display: flex; justify-content: center; gap: 44px }
  #phones .slot { width: 475px; height: 740px; position: relative }
  #phones .phone { position: absolute; left: 0; top: 0; transform: scale(1.14); transform-origin: 0 0; width: 393px; height: 852px; border: 12px solid #050606; border-radius: 66px; box-shadow: 0 0 0 2px #7d8783, 0 24px 50px #0009; overflow: hidden }
  #phones .bar { position: absolute; top: 17px; left: 0; right: 0; height: 22px; font-weight: 600; font-size: 16px }
  #phones .bar b { position: absolute; left: 48px }
  #phones .bar svg { position: absolute; right: 36px; top: 5px }
  #phones .island { position: absolute; top: 11px; left: 50%; margin-left: -61px; width: 122px; height: 35px; border-radius: 18px; background: #000 }
  #phones .home { position: absolute; top: 72px; left: 27px; width: 338px }
  #phones .widget { width: 338px; height: 158px; box-shadow: none; text-align: left }
  #phones .widget.large { height: 354px }
  #phones .label { font-size: 12px; line-height: 16px; margin-top: 5px }
  #phones .icons { display: grid; grid-template-columns: repeat(4, 62px); justify-content: space-between; row-gap: 15px; margin-top: 15px; padding: 0 2px }
  #phones .icons i { display: flex; align-items: center; justify-content: center; width: 62px; height: 62px; border-radius: 15px; font: normal 31px "Segoe Fluent Icons", "Segoe MDL2 Assets" }`;

// Runs in the browser. drawWidget comes from preview.html.
async function drawPhones({ phones, apps }) {
  const host = Object.assign(document.createElement("div"), { id: "phones" });
  host.innerHTML = '<h1>Dude, where’s my Škoda?</h1><p>Free iPhone widgets for the Kushaq, Slavia and Kylaq. Unofficial.</p><div class="phones"></div>';
  document.body.prepend(host);
  const signal = '<svg width="46" height="13" viewBox="0 0 46 13" fill="#fff"><rect y="8" width="3" height="5" rx="1"/><rect x="4.5" y="5.5" width="3" height="7.5" rx="1"/><rect x="9" y="3" width="3" height="10" rx="1"/><rect x="13.5" width="3" height="13" rx="1"/><rect x="22" y=".5" width="21" height="12" rx="3.5" fill="none" stroke="#fff" opacity=".5"/><rect x="24" y="2.5" width="17" height="8" rx="2"/><rect x="44" y="4.5" width="1.5" height="4" rx=".7" opacity=".5"/></svg>';
  for (const [index, { family, style, wallpaper }] of phones.entries()) {
    const slot = Object.assign(document.createElement("div"), { className: "slot" });
    slot.innerHTML = `<div class="phone" style="background: ${wallpaper}"><div class="bar"><b>9:41</b>${signal}</div><div class="island"></div><div class="home"></div></div>`;
    const sample = await fetch(`/sample?family=${family}&screen=393&style=${encodeURIComponent(style)}`);
    const widget = drawWidget(await sample.json(), family);
    widget.style.colorScheme = style.includes("light") ? "light" : "dark";
    // The sample data uses the current time; move it to match the phone's clock.
    for (const line of widget.querySelectorAll(".text")) line.textContent = line.textContent.replace(/as of \d\d:\d\d/, "as of 09:29").replace(/Parked \d\d:\d\d/, "Parked 08:06");
    const label = Object.assign(document.createElement("div"), { className: "label", textContent: "Scriptable" });
    const icons = Object.assign(document.createElement("div"), { className: "icons" });
    const shown = [...apps.slice(index * 4), ...apps.slice(0, index * 4)].slice(0, family === "large" ? 8 : 16);
    icons.innerHTML = shown.map(([name, code, background, colour]) => `<div><i style="background: ${background}; color: ${colour}">&#x${code};</i><div class="label">${name}</div></div>`).join("");
    slot.querySelector(".home").append(widget, label, icons);
    host.querySelector(".phones").append(slot);
  }
  await Promise.all([...host.querySelectorAll("img")].map((image) => image.decode()));
}

module.exports = { PHONE_STYLE, drawPhones, input: { phones: PHONES, apps: APPS } };
