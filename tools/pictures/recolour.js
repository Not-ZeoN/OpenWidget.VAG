// Paints the master pictures in every colour and writes the widget's car pictures,
// one folder per car. Usage: node recolour.js [output folder]
const sharp = require("sharp");
const { mkdirSync } = require("node:fs");
const { join, resolve } = require("node:path");

const SOURCE = join(__dirname, "source");
const OUT = resolve(process.argv[2] || join(__dirname, "..", "..", "widgets", "cars"));

// Body colour, how strongly highlights turn white, and how quickly shadows darken.
// null is the master picture's own colour; a shape can set its own silver instead.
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
  "crystal-blue": ["#3f7cae", 0.5, 1],
  "arctic-silver": ["#93b0b6", 0.65, 0.9],
  "olive-gold": ["#7c8a2f", 0.5, 1],
  "cappuccino-beige": ["#8d807a", 0.55, 0.95],
};

// The Slavia and Kylaq masters are each a different silver, so they share this one.
const SILVER = ["#a8abb0", 0.8, 0.9];

// ---- outlines, in pixels of the 1536 x 1024 master pictures

// ---- Kushaq

const at = (points) => points.map(([x, y]) => [x + 20, y + 200]);

const WINDOWS = at([[452, 212], [492, 188], [548, 150], [600, 112], [660, 77], [720, 61], [870, 54], [1130, 61], [1162, 68], [1192, 82], [1226, 125], [1249, 152], [1240, 163], [1200, 173], [1130, 187], [850, 205], [575, 216], [470, 222]]);
const MIRROR = at([[486, 190], [500, 176], [540, 154], [562, 158], [576, 180], [573, 190], [530, 192], [494, 207]]);
const RAILS = at([[690, 52], [735, 27], [800, 14], [980, 12], [1150, 19], [1218, 33], [1244, 51], [1150, 47], [1145, 37], [793, 37], [785, 42], [715, 50]]);
const TRIM = [
  [[384, 209], [520, 112], [640, 58], [652, 66], [535, 127], [416, 209]],
  [[436, 446], [828, 431], [1078, 424], [1090, 460], [436, 460]],
  [[1297, 92], [1326, 94], [1426, 182], [1388, 185]],
].map(at);
const KUSHAQ = {
  size: [480, 196],
  body: at([[0, 0], [1500, 0], [1500, 452], [0, 452]]),
  trim: [WINDOWS, RAILS, ...TRIM],
  mirror: MIRROR,
  wheels: [[294, 690, 132], [1252, 690, 132]], // with their arches: centre and radius
};

const LAMP = [[1362, 420], [1375, 409], [1400, 402], [1464, 403], [1474, 411], [1474, 421], [1468, 430], [1467, 442], [1460, 464], [1440, 467], [1412, 483]];
const REFLECTOR = [[1428, 501], [1475, 500], [1475, 521], [1442, 521]];

const KUSHAQ_SHAPES = [
  {
    ...KUSHAQ,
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
    ...KUSHAQ,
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

// ---- Slavia. The whole body is painted, so only the exceptions are outlined.

const SLAVIA_MIRROR = [[497, 378], [520, 361], [545, 353], [558, 357], [569, 373], [569, 384], [522, 392], [504, 395]];
const SLAVIA_2026_MIRROR = [[471, 380], [490, 365], [518, 358], [532, 367], [537, 376], [537, 387], [495, 391], [490, 398], [480, 396]];

const SLAVIA_SHAPES = [
  {
    source: "slavia.png",
    prefix: "",
    crop: [21, 240, 1496, 518],
    size: [480, 166],
    silver: SILVER,
    mirror: SLAVIA_MIRROR,
    // Only the roof panel is black, a thin strip from the side, and the mirrors.
    roof: [[[630, 274], [640, 264], [700, 249], [800, 238], [950, 238], [1060, 246], [1150, 272], [1150, 283], [1060, 259], [950, 250], [850, 248], [760, 251], [700, 260], [650, 275]], SLAVIA_MIRROR],
    wheels: [[292, 644, 120], [1213, 646, 120]],
    trim: [
      [[437, 407], [475, 380], [495, 370], [535, 348], [600, 312], [650, 287], [700, 272], [750, 265], [800, 262], [900, 262], [950, 264], [1000, 268], [1050, 276], [1090, 284], [1125, 295], [1170, 310], [1210, 326], [1237, 344], [1246, 355], [1242, 363], [1220, 371], [1170, 381], [1000, 389], [800, 398], [600, 409], [500, 416], [465, 416], [445, 413]], // windows and chrome
      [[380, 393], [500, 330], [570, 293], [630, 266], [653, 273], [600, 297], [500, 346], [424, 384], [400, 393]], // windscreen
      [[1146, 274], [1220, 300], [1300, 328], [1372, 356], [1362, 359], [1290, 332], [1220, 306], [1149, 281]], // rear screen
      [[362, 392], [372, 383], [395, 382], [402, 391], [385, 395]], // wiper
      [[1052, 258], [1075, 238], [1105, 239], [1099, 263]], // aerial
      [[734, 448], [800, 444], [815, 441], [813, 451], [800, 456], [755, 460], [738, 458]], // door handles
      [[1071, 432], [1140, 427], [1151, 427], [1148, 434], [1135, 438], [1080, 441], [1072, 438]],
      [[378, 455], [451, 446], [448, 466], [415, 468]], // wing badge
    ],
    unpainted: [
      [[53, 480], [100, 469], [150, 458], [166, 459], [175, 466], [173, 473], [141, 508], [108, 519], [90, 519], [48, 514], [51, 500]], // headlamp
      [[28, 484], [45, 474], [54, 474], [54, 482], [51, 505], [49, 514], [33, 548], [28, 530]], // grille
      [[37, 559], [103, 549], [117, 626], [112, 631], [100, 633], [36, 639], [30, 594], [40, 593], [60, 619], [99, 619], [96, 600], [68, 596], [52, 580]], // front intakes
      [[1377, 428], [1380, 422], [1388, 420], [1484, 417], [1492, 420], [1492, 436], [1484, 438], [1486, 471], [1423, 475]], // tail lamp
      [[1477, 588], [1488, 579], [1513, 575], [1513, 579], [1506, 599], [1487, 602]], // reflector
    ],
    paints: ["candy-white", "brilliant-silver", "carbon-steel", "carbon-steel-matte", "tornado-red", "cherry-red", "crystal-blue", "lava-blue", "shimla-green", "steel-grey", "deep-black"],
    blackRoof: ["candy-white", "brilliant-silver", "tornado-red", "cherry-red", "crystal-blue", "lava-blue", "shimla-green", "steel-grey"],
  },
  {
    source: "slavia-2026.png",
    prefix: "2026-",
    crop: [26, 245, 1488, 503],
    size: [480, 162],
    silver: SILVER,
    mirror: SLAVIA_2026_MIRROR,
    roof: [[[618, 282], [630, 270], [700, 252], [800, 243], [920, 243], [1040, 252], [1122, 273], [1122, 285], [1040, 265], [920, 256], [800, 256], [700, 266], [640, 283]], SLAVIA_2026_MIRROR],
    wheels: [[274, 637, 117], [1192, 635, 117]],
    trim: [
      [[417, 409], [430, 397], [465, 378], [500, 356], [550, 331], [600, 309], [650, 289], [700, 277], [750, 270], [800, 266], [900, 266], [950, 270], [1000, 275], [1050, 285], [1100, 297], [1150, 314], [1190, 334], [1213, 350], [1216, 356], [1211, 363], [1190, 371], [1140, 380], [1000, 388], [800, 398], [600, 410], [500, 416], [440, 419], [422, 415]],
      [[380, 395], [500, 325], [560, 296], [620, 276], [630, 280], [560, 306], [500, 338], [412, 386], [395, 394]],
      [[1118, 274], [1200, 302], [1280, 332], [1346, 356], [1336, 359], [1270, 337], [1190, 306], [1120, 281]],
      [[345, 396], [362, 390], [393, 390], [393, 396], [375, 398]],
      [[1035, 259], [1068, 246], [1086, 243], [1080, 267], [1058, 263]],
      [[708, 447], [745, 443], [786, 440], [783, 450], [760, 453], [728, 456], [711, 455]],
      [[1047, 429], [1070, 427], [1127, 423], [1124, 432], [1100, 434], [1070, 437], [1051, 436]],
      [[358, 455], [428, 449], [425, 465], [400, 469], [385, 467]],
    ],
    unpainted: [
      [[52, 480], [100, 467], [145, 460], [155, 461], [160, 467], [156, 475], [127, 508], [98, 519], [50, 515], [47, 508]],
      [[36, 495], [52, 479], [54, 482], [49, 512], [56, 516], [39, 536], [36, 525]],
      [[28, 578], [84, 572], [94, 626], [89, 635], [84, 632], [56, 594], [40, 594], [42, 631], [28, 631]], // front slot and intake
      [[1353, 425], [1357, 418], [1370, 416], [1475, 416], [1483, 420], [1489, 437], [1485, 440], [1478, 463], [1475, 467], [1404, 472]],
      [[1465, 583], [1474, 574], [1512, 566], [1512, 571], [1503, 591], [1475, 597]],
    ],
    paints: ["arctic-silver", "brilliant-silver", "candy-white", "cappuccino-beige", "carbon-steel", "cherry-red", "deep-black", "lava-blue", "shimla-green", "steel-grey"],
    blackRoof: ["brilliant-silver", "candy-white", "cappuccino-beige", "cherry-red", "shimla-green", "steel-grey"],
  },
];

// ---- Kylaq. One shape so far.

const KYLAQ_MIRROR = [[520, 368], [535, 353], [560, 345], [575, 344], [588, 352], [597, 362], [596, 376], [555, 379], [545, 386], [527, 386]];

const KYLAQ_SHAPES = [
  {
    source: "kylaq.png",
    prefix: "",
    crop: [46, 210, 1427, 584],
    size: [480, 196],
    silver: SILVER,
    mirror: KYLAQ_MIRROR,
    // The black roof takes in the windscreen pillar, the spoiler and the mirrors.
    roof: [[[425, 393], [500, 328], [600, 280], [660, 249], [715, 236], [800, 220], [1240, 220], [1290, 238], [1348, 246], [1342, 260], [1330, 272], [1305, 274], [1185, 264], [980, 253], [890, 251], [800, 254], [700, 268], [650, 285], [560, 336], [505, 369], [472, 395]], KYLAQ_MIRROR],
    wheels: [], // inside the cladding outline
    trim: [
      [[470, 393], [505, 365], [560, 332], [600, 305], [650, 281], [700, 264], [750, 254], [800, 250], [890, 247], [980, 249], [1100, 255], [1185, 261], [1200, 283], [1236, 360], [1200, 368], [1100, 378], [980, 385], [900, 390], [700, 399], [600, 404], [545, 409], [510, 408]], // windows
      [[415, 391], [500, 330], [580, 289], [660, 253], [680, 252], [676, 257], [600, 293], [500, 344], [434, 391]], // windscreen
      [[398, 386], [424, 386], [424, 393], [398, 394]], // wiper
      [[712, 243], [735, 229], [770, 218], [800, 213], [900, 208], [980, 208], [1100, 211], [1200, 217], [1242, 219], [1242, 230], [1268, 244], [1240, 243], [1180, 237], [1100, 232], [980, 228], [850, 229], [780, 233], [740, 242]], // roof rails
      [[1305, 273], [1326, 265], [1336, 270], [1432, 370], [1400, 362], [1383, 351], [1340, 308]], // rear screen
      // bumpers, wheel arches and sills, with everything below them
      [[40, 566], [56, 569], [62, 588], [72, 614], [82, 630], [90, 632], [154, 630], [158, 610], [165, 585], [175, 562], [190, 537], [205, 520], [222, 508], [245, 500], [262, 497], [272, 490], [335, 487], [345, 489], [353, 496], [400, 508], [425, 525], [440, 550], [455, 585], [462, 625], [515, 623], [540, 613], [560, 603], [580, 599], [700, 593], [850, 586], [970, 582], [985, 584], [1005, 592], [1045, 606], [1092, 606], [1100, 580], [1115, 546], [1135, 523], [1160, 508], [1190, 500], [1205, 497], [1215, 489], [1280, 488], [1293, 496], [1320, 500], [1346, 511], [1365, 530], [1380, 560], [1387, 578], [1406, 576], [1420, 562], [1438, 540], [1448, 534], [1460, 533], [1480, 570], [1480, 800], [40, 800]],
    ],
    unpainted: [
      [[86, 456], [130, 447], [198, 437], [170, 457], [135, 467], [100, 477], [87, 482], [78, 498], [66, 520], [60, 495], [70, 470]], // upper lamp and grille
      [[61, 547], [64, 540], [80, 507], [90, 499], [114, 496], [120, 503], [120, 543], [82, 543]], // headlamp
      [[116, 555], [121, 555], [120, 602], [115, 599]], // bumper slit
      [[1349, 392], [1360, 383], [1380, 378], [1415, 378], [1442, 391], [1444, 433], [1432, 454], [1405, 454], [1395, 443]], // tail lamp
    ],
    paints: ["brilliant-silver", "candy-white", "carbon-steel", "cherry-red", "deep-black", "lava-blue", "olive-gold", "tornado-red"],
    blackRoof: ["brilliant-silver", "candy-white", "cappuccino-beige", "cherry-red", "steel-grey"],
  },
];

const CARS = { kushaq: KUSHAQ_SHAPES, slavia: SLAVIA_SHAPES, kylaq: KYLAQ_SHAPES };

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
const circle = ([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;

const readPixels = (name) => sharp(join(SOURCE, name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function paintShape(shape, folder) {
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
    fill("#fff", [shape.body || [[0, 0], [width, 0], [width, height], [0, height]], ...(shape.alsoPainted || [])].map(polygon).join("")) +
      fill("#000", [...shape.trim, ...shape.unpainted].map(polygon).join("") + shape.wheels.map(circle).join("")) +
      fill("#fff", polygon(shape.mirror))
  );
  const roof = await mask(fill("#fff", shape.roof.map(polygon).join("")));
  const mirror = await mask(fill("#fff", polygon(shape.mirror)));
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
      .resize(...shape.size, { kernel: "lanczos3", fit: "fill" })
      .png({ compressionLevel: 9 })
      .toFile(join(folder, `${shape.prefix}${name}.png`));

  const paint = async (name, blackRoof) => {
    const recipe = PAINTS[name] || shape.silver;
    const out = Buffer.from(data);
    for (let i = 0; i < width * height; i++) {
      const amount = blackRoof && shape.silverMirror ? painted[i] * (1 - mirror(i)) : painted[i];
      if (amount <= 0) continue;
      let colour = recipe ? shade(recipe, light[i]) : colourAt(i);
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
  let count = 0;
  for (const [car, shapes] of Object.entries(CARS)) {
    const folder = join(OUT, car);
    mkdirSync(folder, { recursive: true });
    for (const shape of shapes) count += await paintShape(shape, folder);
  }
  console.log(`${count} pictures in ${OUT}`);
})();
