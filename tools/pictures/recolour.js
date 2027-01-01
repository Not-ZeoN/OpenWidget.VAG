// Paints the master pictures in every colour and writes the widget's car pictures.
// Usage: node recolour.js [output folder]
const sharp = require("sharp");
const { mkdirSync } = require("node:fs");
const { join, resolve } = require("node:path");

const SOURCE = join(__dirname, "source");
const OUT = resolve(process.argv[2] || join(__dirname, "..", "..", "widgets", "cars", "kushaq"));

// Body colour, how strongly highlights turn white, and how quickly shadows darken.
// Brilliant Silver is the master picture's own colour.
const PAINTS = {
  "candy-white": ["#eceeed", 0.9, 0.55],
  "brilliant-silver": null,
  "carbon-steel": ["#4b4d50", 0.5, 1],
  "carbon-steel-matte": ["#4a4b4d", 0.14, 0.75],
  "tornado-red": ["#bd1522", 0.42, 1],
  "cherry-red": ["#6e1226", 0.42, 1],
  "honey-orange": ["#d25f27", 0.45, 1],
  "lava-blue": ["#1a416b", 0.45, 1],
  "deep-black": ["#1b1d21", 0.42, 1],
  "shimla-green": ["#4d5e48", 0.45, 1],
  "steel-grey": ["#686a6f", 0.5, 1],
};

// ---- outlines, in pixels of the 1536 x 1024 master pictures

const at = (points) => points.map(([x, y]) => [x + 20, y + 200]);

const WINDOWS = at([[452, 212], [492, 188], [548, 150], [600, 112], [660, 77], [720, 61], [870, 54], [1130, 61], [1162, 68], [1192, 82], [1226, 125], [1249, 152], [1240, 163], [1200, 173], [1130, 187], [850, 205], [575, 216], [470, 222]]);
const MIRROR = at([[486, 190], [500, 176], [540, 154], [562, 158], [576, 180], [573, 190], [530, 192], [494, 207]]);
const RAILS = at([[690, 52], [735, 27], [800, 14], [980, 12], [1150, 19], [1218, 33], [1244, 51], [1150, 47], [1145, 37], [793, 37], [785, 42], [715, 50]]);
const TRIM = [
  [[384, 209], [520, 112], [640, 58], [652, 66], [535, 127], [416, 209]],
  [[436, 446], [828, 431], [1078, 424], [1090, 460], [436, 460]],
  [[1297, 92], [1326, 94], [1426, 182], [1388, 185]],
].map(at);
const WHEEL_ARCHES = [274, 1232];

const LAMP = [[1362, 420], [1375, 409], [1400, 402], [1464, 403], [1474, 411], [1474, 421], [1468, 430], [1467, 442], [1460, 464], [1440, 467], [1412, 483]];
const REFLECTOR = [[1428, 501], [1475, 500], [1475, 521], [1442, 521]];

const SHAPES = [
  {
    source: "kushaq.png",
    lampSource: "kushaq-lamp.png", // has the brighter tail lamp
    prefix: "",
    crop: [30, 217, 1472, 605],
    roof: [at([[672, 60], [700, 49], [790, 40], [980, 36], [1150, 40], [1262, 54], [1262, 58], [1160, 52], [980, 47], [860, 47], [720, 55]]), MIRROR],
    unpainted: [
      [[69, 476], [185, 457], [197, 462], [162, 499], [72, 506]], // headlamp
      [[76, 516], [149, 508], [152, 513], [128, 545], [62, 552]], // fog lamp
      [[58, 480], [70, 475], [72, 506], [67, 514], [57, 560], [46, 566], [38, 555], [38, 490]], // grille and its chrome edge
      [[30, 590], [44, 584], [56, 577], [92, 576], [99, 582], [117, 657], [112, 672], [30, 672]], // side vent and chrome strip
      [[388, 470], [402, 465], [475, 460], [472, 493], [436, 493]], // wing badge
      LAMP,
      REFLECTOR,
      [[1400, 609], [1520, 595], [1520, 660], [1400, 660]], // lower bumper
    ],
    alsoPainted: [[[111, 640], [141, 640], [137, 658], [117, 658]]], // below the usual line
    paints: ["candy-white", "brilliant-silver", "carbon-steel", "carbon-steel-matte", "tornado-red", "honey-orange", "lava-blue", "deep-black"],
    blackRoof: ["candy-white", "brilliant-silver", "tornado-red", "lava-blue"],
  },
  {
    source: "kushaq-2026.png",
    prefix: "2026-",
    crop: [35, 215, 1465, 601],
    // The facelift's black roof takes in the windscreen pillar and the spoiler.
    roof: [at([[400, 206], [536, 112], [640, 50], [700, 20], [790, 10], [980, 10], [1150, 14], [1264, 44], [1364, 60], [1352, 82], [1300, 99], [1284, 84], [1264, 60], [1200, 64], [1160, 64], [980, 60], [860, 60], [724, 68], [650, 94], [548, 154], [470, 212]])],
    silverMirror: true, // with a black roof
    unpainted: [
      [[61, 484], [70, 477], [196, 460], [204, 468], [182, 490], [168, 508], [66, 514]], // headlamp
      [[69, 552], [75, 541], [123, 533], [122, 546], [73, 553]], // fog lamp
      [[40, 500], [62, 480], [70, 512], [52, 553], [40, 545]], // grille
      [[30, 586], [42, 590], [81, 649], [142, 653], [142, 740], [30, 740]], // front bumper
      [[407, 470], [470, 466], [469, 493], [436, 490]], // wing badge
      [[1353, 420], [1376, 408], [1402, 402], [1464, 402], [1479, 410], [1479, 426], [1453, 429], [1445, 450], [1431, 466], [1410, 483]], // tail lamp
      [[1398, 607], [1500, 597], [1500, 660], [1398, 660]], // lower bumper
    ],
    hidden: [[1447, 428], [1481, 424], [1472, 468], [1426, 471], [1439, 450]], // a smudge behind the tail lamp
    paints: ["candy-white", "brilliant-silver", "carbon-steel", "cherry-red", "lava-blue", "shimla-green", "steel-grey", "deep-black"],
    blackRoof: ["candy-white", "brilliant-silver", "cherry-red", "shimla-green", "steel-grey"],
  },
];

// ---- colour arithmetic

const CHANNELS = [0, 1, 2];
const smooth = (from, to, v) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const brightness = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const colourfulness = (c) => Math.max(...c) - Math.min(...c);
const fromHex = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const polygon = (points) => `<polygon points="${points.map((p) => p.join(",")).join(" ")}"/>`;
const fill = (colour, shapes) => `<g fill="${colour}">${shapes}</g>`;
const arch = (x) => `<circle cx="${x + 20}" cy="690" r="132"/>`;

const readPixels = (name) => sharp(join(SOURCE, name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function paintShape(shape) {
  const { data, info: { width, height } } = await readPixels(shape.source);
  const colourAt = (i) => CHANNELS.map((c) => data[i * 4 + c] / 255);

  // A soft-edged mask: 0 to 1 for each pixel.
  const mask = async (shapes) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#000"/>${shapes}</svg>`;
    const { data: grey, info } = await sharp(Buffer.from(svg)).blur(0.8).greyscale().raw().toBuffer({ resolveWithObject: true });
    return (i) => grey[i * info.channels] / 255;
  };
  const blend = (i, amount, colour) => CHANNELS.forEach((c) => (data[i * 4 + c] = Math.round(data[i * 4 + c] * (1 - amount) + colour[c] * amount)));

  const body = await mask(
    fill("#fff", [at([[0, 0], [1500, 0], [1500, 452], [0, 452]]), ...(shape.alsoPainted || [])].map(polygon).join("")) +
      fill("#000", [WINDOWS, RAILS, ...TRIM, ...shape.unpainted].map(polygon).join("") + WHEEL_ARCHES.map(arch).join("")) +
      fill("#fff", polygon(MIRROR))
  );
  const roof = await mask(fill("#fff", shape.roof.map(polygon).join("")));
  const mirror = await mask(fill("#fff", polygon(MIRROR)));
  const hidden = shape.hidden ? await mask(fill("#fff", polygon(shape.hidden))) : () => 0;

  if (shape.hidden)
    for (let y = 415; y < 475; y++)
      for (let x = 1420; x < 1490; x++) {
        const i = y * width + x;
        const clean = (486 * width + Math.min(x, 1460)) * 4;
        if (hidden(i) > 0) blend(i, hidden(i), data.subarray(clean, clean + 3));
      }

  if (shape.lampSource) {
    // Lamp and reflector from the other picture, stretched to this one's outline.
    const { data: other } = await readPixels(shape.lampSource);
    const lamp = await mask(fill("#fff", polygon(LAMP)));
    const reflector = await mask(fill("#fff", polygon(REFLECTOR)));
    for (let y = 395; y < 530; y++)
      for (let x = 1350; x < 1490; x++) {
        const i = y * width + x;
        const inLamp = lamp(i) >= reflector(i);
        const amount = Math.max(lamp(i), reflector(i));
        if (amount <= 0) continue;
        const fromX = inLamp ? 1361 + ((x - 1362) * 118) / 112 : 1426 + ((x - 1428) * 50) / 47;
        const fromY = inLamp ? y : 501 + ((y - 501) * 18) / 20;
        const j = (Math.round(fromY) * width + Math.round(fromX)) * 4;
        blend(i, amount, other.subarray(j, j + 3));
      }
    // Turn the clear parts of the lamp red as well.
    for (let i = 0; i < width * height; i++) {
      const amount = lamp(i);
      if (amount <= 0) continue;
      const colour = colourAt(i);
      const light = brightness(colour);
      const grey = 1 - smooth(0.08, 0.25, colourfulness(colour));
      const red = [0.16 + 0.6 * light, 0.02 + 0.09 * light, 0.05 + 0.1 * light];
      colour.forEach((v, c) => {
        const target = (v * (1 - grey) + red[c] * grey) * (c ? 1 : 0.9);
        data[i * 4 + c] = Math.round(255 * (v * (1 - amount) + target * amount));
      });
    }
  }

  // Paint is where the outline says so and the picture is neither dark nor colourful.
  const light = new Float32Array(width * height);
  const painted = new Float32Array(width * height);
  const solid = [];
  for (let i = 0; i < width * height; i++) {
    const colour = colourAt(i);
    const l = (light[i] = brightness(colour));
    painted[i] = Math.max(body(i), hidden(i)) * smooth(0.235, 0.31, l) * (1 - smooth(0.12, 0.22, colourfulness(colour)));
    if (painted[i] > 0.95 && data[i * 4 + 3] > 250) solid.push(l);
    if (data[i * 4 + 3] < 24) data[i * 4 + 3] = 0;
  }
  solid.sort((a, b) => a - b);
  const middle = solid[solid.length >> 1];

  const shade = ([hex, gloss, contrast], l) => {
    const t = l / middle;
    return fromHex(hex).map((v) => (t < 1 ? v * Math.pow(t, contrast * 1.25) : v + (1 - v) * gloss * Math.pow((t - 1) / (1 / middle - 1), 1.35)));
  };
  const [left, top, cropWidth, cropHeight] = shape.crop;
  const save = (pixels, name) =>
    sharp(pixels, { raw: { width, height, channels: 4 } })
      .extract({ left, top, width: cropWidth, height: cropHeight })
      .resize(480, 196, { kernel: "lanczos3", fit: "fill" })
      .png({ compressionLevel: 9 })
      .toFile(join(OUT, `${shape.prefix}${name}.png`));

  const paint = async (name, blackRoof) => {
    const out = Buffer.from(data);
    for (let i = 0; i < width * height; i++) {
      const amount = blackRoof && shape.silverMirror ? painted[i] * (1 - mirror(i)) : painted[i];
      if (amount <= 0) continue;
      let colour = PAINTS[name] ? shade(PAINTS[name], light[i]) : colourAt(i);
      if (blackRoof && roof(i) > 0) {
        const black = shade(PAINTS["deep-black"], light[i]);
        colour = colour.map((v, c) => v + (black[c] - v) * roof(i));
      }
      CHANNELS.forEach((c) => (out[i * 4 + c] = Math.round(255 * ((data[i * 4 + c] / 255) * (1 - amount) + Math.min(1, colour[c]) * amount))));
    }
    await save(out, name + (blackRoof ? "-black-roof" : ""));
  };
  for (const name of shape.paints) await paint(name, false);
  for (const name of shape.blackRoof) await paint(name, true);

  // White and see-through, for iOS Clear and Tinted icons.
  const clear = Buffer.from(data);
  for (let i = 0; i < width * height; i++) {
    clear[i * 4 + 3] = Math.round(clear[i * 4 + 3] * Math.min(1, 0.1 + 1.05 * Math.pow(light[i], 1.15)));
    clear.fill(255, i * 4, i * 4 + 3);
  }
  await save(clear, "clear");
  return shape.paints.length + shape.blackRoof.length + 1;
}

(async () => {
  mkdirSync(OUT, { recursive: true });
  let count = 0;
  for (const shape of SHAPES) count += await paintShape(shape);
  console.log(`${count} pictures in ${OUT}`);
})();
