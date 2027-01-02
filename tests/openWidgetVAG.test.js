// Runs the widget script in Node with stand-ins for Scriptable's APIs and a fake
// Skoda service. Usage: node --test tests/openWidgetVAG.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const SOURCE = readFileSync(join(__dirname, "..", "widgets", "openWidgetVAG.js"), "utf8");
const AsyncFunction = (async () => {}).constructor;
const KEYS = { data: "testkeyA", request: "testkeyB" };
const MOBILE = "9999999999";
const VIN = "TESTVIN0000000001";

let des;

class View {
  constructor(log) {
    this.log = log;
  }
  addText(value) {
    this.log.push(value);
    return {};
  }
  addStack() {
    const child = new View(this.log);
    (this.children ||= []).push(child);
    return child;
  }
  addImage(image) {
    this.log.push(`[${image}]`);
    const { log } = this;
    return { set imageSize(size) { if (image.size) log.pictures.push(size); } };
  }
  addProgress(value) {
    this.log.push(`(ring ${value})`);
    return new View(this.log);
  }
  addSpacer(length) {
    (this.spacers ||= []).push(length);
  }
  setPadding() {}
  centerAlignContent() {}
  layoutVertically() {}
  async presentSmall() {}
  async presentMedium() {}
  async presentLarge() {}
}

// answers: queued replies to prompts. A string fills the text field, a number picks a button, { text, button } does both.
async function run({ server, keychain = new Map(), inWidget = true, family = "medium", parameter = null, answers = [], picture = false }) {
  const out = { texts: Object.assign([], { pictures: [] }), alerts: [], widget: null, calls: [], keychain };
  const color = function () {};
  color.dynamic = () => ({});

  const globals = {
    Request: class {
      constructor(url) {
        this.url = url;
        this.method = "GET";
        this.headers = {};
      }
      async loadString() {
        out.calls.push(`${this.method} ${this.url}`);
        const reply = server ? server(this) : null;
        if (!reply) throw new Error("offline");
        this.response = { statusCode: reply.status || 200, headers: reply.headers || {} };
        return typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body);
      }
    },
    Keychain: {
      contains: (k) => keychain.has(k),
      get: (k) => keychain.get(k),
      set: (k, v) => void keychain.set(k, v),
      remove: (k) => void keychain.delete(k),
    },
    Timer: { schedule: (ms, repeats, done) => setTimeout(done, 5) },
    UUID: { string: () => "TEST-DEVICE" },
    Color: color,
    LinearGradient: class {},
    Size: class {
      constructor(width, height) {
        Object.assign(this, { width, height });
      }
    },
    SFSymbol: { named: (name) => ({ image: name, applyFont() {} }) },
    Device: { screenSize: () => ({ width: 390, height: 844 }) },
    FileManager: {
      iCloud() {
        throw new Error("iCloud Drive is off");
      },
      local: () => ({
        documentsDirectory: () => "docs",
        joinPath: (a, b) => `${a}/${b}`,
        fileExists: () => Boolean(picture),
        isFileDownloaded: () => true,
        readImage: (path) => ({ size: picture.width ? picture : { width: 480, height: 196 }, toString: () => path }),
      }),
    },
    Font: { systemFont: () => ({}), semiboldSystemFont: () => ({}), boldRoundedSystemFont: () => ({}) },
    ListWidget: class extends View {
      constructor() {
        super(out.texts);
        out.widget = this;
      }
    },
    Alert: class {
      addTextField() {
        return { setNumberPadKeyboard() {} };
      }
      addAction() {}
      addCancelAction() {}
      async present() {
        out.alerts.push(`${this.title}: ${this.message || ""}`);
        const informational = ["Something went wrong", "Could not update"].includes(this.title);
        this.answer = informational ? 0 : answers.shift();
        assert.notEqual(this.answer, undefined, `Unexpected prompt: ${this.title}`);
        if (typeof this.answer === "string") this.answer = { text: this.answer, button: 0 };
        return this.answer.button ?? this.answer;
      }
      presentAlert() {
        return this.present();
      }
      presentSheet() {
        return this.present();
      }
      textFieldValue() {
        return this.answer.text || "";
      }
    },
    config: { runsInWidget: inWidget, widgetFamily: family },
    args: { widgetParameter: parameter },
    Script: { setWidget: () => {}, complete: () => {} },
  };
  const script = new AsyncFunction(...Object.keys(globals), `${SOURCE}\nreturn { DES, paintFrom, paintLabel, paintFile, CARS };`);
  out.exports = await script(...Object.values(globals));
  out.text = out.texts.join(" | ");
  out.pictures = out.texts.pictures;
  return out;
}

const readings = (over = {}) => ({
  telemetry: {
    timestamp: Date.now() - 60000,
    engine: "OFF",
    FuelLevel: { value: 50 },
    Odometer: { value: 128416 },
    ControlModuleVoltage: { value: 12.6 },
    IsMILOn: { value: false },
    ...over,
  },
});

const events = {
  events: [
    { type: "engine", event: "off", timestamp: 1700000000, location: { latitude: 10, longitude: 20 } },
    { type: "engine", event: "off", timestamp: 1760000000, location: { latitude: 18.5, longitude: 73.8 } },
    { type: "engine", event: "on", timestamp: 1770000000, location: { latitude: 1, longitude: 2 } },
  ],
};

// Fake service. `over` replaces or adds handlers by URL fragment.
function fakeServer(over = {}) {
  const seal = (body) => ({ body: { data: des.encrypt(JSON.stringify(body), KEYS.request) } });
  const routes = {
    "openvw/main/client/crypto.js": () => ({
      body: `const KEYS = { ENCRYPTION_DATA: "${KEYS.data}", ENCRYPTION_REQUEST: "${KEYS.request}" };`,
    }),
    appInstallation: () => ({ body: { installationID: 11 } }),
    authenticationEncryption: () => seal({ accessToken: "app-token" }),
    registerUser: (req) => {
      assert.equal(des.decrypt(JSON.parse(req.body).mobileNo, KEYS.data), MOBILE);
      return { body: { isSuccessful: true, loginId: 22, userId: 33 } };
    },
    verifyLoginOTPEncryption: (req) => {
      const sent = JSON.parse(des.decrypt(JSON.parse(req.body).rqt, KEYS.request));
      return seal(sent.otp === "123456" ? { isSuccessful: true, signStamp: 44 } : { isSuccessful: false, message: "Invalid OTP" });
    },
    getUserInfoEncryption: () =>
      seal({ vehicle: [{ vinNo: VIN, model: "Kushaq", telematicsMobileNo: des.encrypt("8888888888", KEYS.data) }] }),
    "CerenceToken/1.0": () => ({ body: { cerenceToken: "service-token" } }),
    "users/end-user/token": () => ({ body: { loginInfo: { tokenInfo: { accessToken: "car-token" } } } }),
    "/api/v1/car?vin=": () => ({ body: { cars: [{ _id: "car-1" }] } }),
    "/events": () => ({ body: events }),
    "/trips": () => ({ body: { trips: [] } }),
    "/api/v1/car/car-1": () => ({ body: readings() }),
    ...over,
  };
  return (req) => {
    const name = Object.keys(routes).find((n) => req.url.includes(n));
    assert.ok(name, `Unexpected request: ${req.url}`);
    return routes[name](req);
  };
}

function signedIn(extra = {}) {
  const session = {
    mobile: MOBILE, deviceId: "d", keys: KEYS, installationId: 11, loginId: 22, userId: 33, signStamp: 44,
    vin: VIN, carPhone: "8888888888", route: "dongle", carToken: "car-token", carId: "car-1", ...extra,
  };
  return new Map([["kushaq.session", JSON.stringify(session)]]);
}

const refused = () => ({ status: 401, body: {} });

test.before(async () => {
  des = (await run({ parameter: "demo" })).exports.DES;
});

test("DES matches OpenSSL", () => {
  const vectors = [
    ["hello", "BA16C6A0257125AF"],
    ["9999999999", "0734338091244AE9C68BFCE75C848A34"],
    ['{"brand":"VW","signStamp":0}', "284EDA23FA1DB7563D87F5B13AC64631201F075F2534881D2524A9BA14159DEF"],
    ["", "FEB959B7D4642FCB"],
    ["Ā€😀", "EB604E4F04C8AFDF7671AD0626BB47B3"],
  ];
  for (const [plain, hex] of vectors) {
    assert.equal(des.encrypt(plain, "12345678"), hex);
    assert.equal(des.decrypt(hex, "12345678"), plain);
  }
});

test("demo widget needs no account or network", async () => {
  const r = await run({ parameter: "demo" });
  assert.match(r.text, /62%.*28,416 km.*Range \(est\.\) \| ~350 km.*12\.6 V/);
  assert.equal(r.calls.length, 0);
});

test("asks to sign in when there is no session, without contacting the service", async () => {
  const r = await run({});
  assert.match(r.text, /sign in/i);
  assert.equal(r.calls.length, 0);
});

test("first sign-in works, and a mistyped code does not send another SMS", async () => {
  const r = await run({ server: fakeServer(), inWidget: false, answers: [0, MOBILE, "000000", "123456"] });
  assert.match(r.text, /50%.*1,28,416 km/);
  assert.equal(r.calls.filter((c) => c.includes("registerUser")).length, 1);
  assert.equal(JSON.parse(r.keychain.get("kushaq.session")).route, "dongle");
});

test("tapping opens MySkoda Plus, or the newest engine-off location with 'maps'", async () => {
  for (const [design, family] of [["ring", "medium"], ["modern", "small"], ["modern", "medium"], ["modern", "large"], ["", "accessoryCircular"]]) {
    const options = { server: fakeServer(), keychain: signedIn(), family };
    assert.equal((await run({ ...options, parameter: design })).widget.url, "shortcuts://run-shortcut?name=MySkoda");
    assert.match((await run({ ...options, parameter: `${design} maps` })).widget.url, /google\.com\/maps\/search\/.*query=18\.5%2C73\.8$/);
  }
});

test("renews an expired car token and saves it", async () => {
  const server = fakeServer({
    "/api/v1/car/car-1": (req) => (req.headers.Authorization === "Bearer car-token" ? { body: readings() } : refused()),
  });
  const r = await run({ server, keychain: signedIn({ carToken: "old" }) });
  assert.match(r.text, /50%/);
  assert.equal(JSON.parse(r.keychain.get("kushaq.session")).carToken, "car-token");
});

test("a refused session keeps the last reading, asks for sign-in and never sends an SMS", async () => {
  const keychain = signedIn();
  await run({ server: fakeServer(), keychain });
  const r = await run({ server: fakeServer({ "/api/v1/car/car-1": refused }), keychain });
  assert.match(r.text, /50%.*Sign in again/);
  assert.equal(r.widget.url, undefined);
  assert.ok(!r.calls.some((c) => /registerUser|\/otp/.test(c)));
});

test("a rejected renewal asks for sign-in", async () => {
  const keychain = signedIn({ route: "dongle-code", refreshToken: "stale" });
  await run({ server: fakeServer(), keychain });
  const server = fakeServer({
    "/api/v1/car/car-1": refused,
    "refresh/token": () => ({ status: 400, body: { message: "bad token" } }),
  });
  assert.match((await run({ server, keychain })).text, /Sign in again/);
});

test("two widgets renewing at once both stay signed in", async () => {
  const keychain = signedIn({ route: "dongle-code", carToken: "old", refreshToken: "r1" });
  let valid = "r1"; // each renewal code works once
  const server = fakeServer({
    "refresh/token": (req) => {
      if (JSON.parse(req.body).refreshToken !== valid) return { status: 400, body: { message: "bad token" } };
      valid = "r2";
      return { body: { tokenInfo: { accessToken: "car-token", refreshToken: "r2" } } };
    },
    "/api/v1/car/car-1": (req) => (req.headers.Authorization === "Bearer car-token" ? { body: readings() } : refused()),
  });
  for (const r of await Promise.all([run({ server, keychain }), run({ server, keychain })])) {
    assert.match(r.text, /50%/);
    assert.doesNotMatch(r.text, /Sign in again/);
  }
  const saved = JSON.parse(keychain.get("kushaq.session"));
  assert.deepEqual([saved.carToken, saved.refreshToken], ["car-token", "r2"]);
});

test("offline keeps the last reading", async () => {
  const keychain = signedIn();
  await run({ server: fakeServer(), keychain });
  const r = await run({ keychain });
  assert.match(r.text, /50%.*Offline · as of/);
});

test("falls back to the eSIM service when the dongle service does not know the car", async () => {
  const server = fakeServer({
    "users/end-user/token": () => ({ status: 400, body: { message: "Mobile was not registered" } }),
    getAuthCode: () => ({ body: { data: des.encrypt('{"authCode":"abc"}', KEYS.request) } }),
    "requestaccess/accessToken": () => ({ body: "", headers: { JwtToken: "Bearer esim-token" } }),
  });
  const r = await run({ server, inWidget: false, answers: [0, MOBILE, "123456"] });
  const saved = JSON.parse(r.keychain.get("kushaq.session"));
  assert.deepEqual([saved.route, saved.carToken], ["esim", "esim-token"]);
  assert.match(r.text, /50%/);
});

test("links through a second code when the car service refuses the account", async () => {
  const server = fakeServer({
    "users/end-user/token": () => ({ status: 400, body: { message: "Not allowed" } }),
    "end-user/otp": () => ({ body: { result: { sessionId: "sid" } } }),
    "end-user/login": () => ({ body: { loginInfo: { tokenInfo: { accessToken: "car-token", refreshToken: "renew" } } } }),
  });
  const r = await run({ server, inWidget: false, answers: [0, MOBILE, "123456", 0, "4321"] });
  const saved = JSON.parse(r.keychain.get("kushaq.session"));
  assert.deepEqual([saved.route, saved.refreshToken], ["dongle-code", "renew"]);
});

const carService = {
  "end-user/otp": () => ({ body: { result: { sessionId: "sid" } } }),
  "end-user/login": () => ({ body: { loginInfo: { tokenInfo: { accessToken: "car-token", refreshToken: "renew" } } } }),
  "cars/user-mapped": () => ({ body: [{ vin: VIN, carId: "car-1", model: "Kushaq" }] }),
};

test("no SMS: send again, then switch to the car service", async () => {
  const server = fakeServer({ ...carService, resendLoginOTP: () => ({ body: { isSuccessful: true } }) });
  const r = await run({ server, inWidget: false, answers: [0, MOBILE, 1, 2, "4321"] });
  assert.equal(r.calls.filter((c) => c.includes("resendLoginOTP")).length, 1);
  assert.equal(JSON.parse(r.keychain.get("kushaq.session")).route, "dongle-code");
  assert.match(r.text, /50%/);
});

test("can go straight to the car service without contacting Skoda", async () => {
  const r = await run({ server: fakeServer(carService), inWidget: false, answers: [0, { text: MOBILE, button: 1 }, "4321"] });
  assert.match(r.text, /50%/);
  assert.ok(!r.calls.some((c) => c.includes("savwconnect.com")));
});

test("medium widget puts the car between the metrics; small stays text only", async () => {
  const medium = await run({ parameter: "demo", picture: true });
  assert.match(medium.text, /62%.*~350 km.*\[docs\/cars\/kushaq\/brilliant-silver\.png\].*28,416 km.*12\.6 V.*Parked .* · as of/);
  const small = await run({ parameter: "demo", picture: true, family: "small" });
  assert.doesNotMatch(small.text, /\.png/);
});

test("every design and theme shows the fuel level in both sizes", async () => {
  for (const design of ["modern", "modern2", "classic", "showroom", "ring", "minimal", "bento", "week", "activity", "trip", "month"])
    for (const theme of ["auto", "light", "dark", "transparent", "clear"])
      for (const family of ["small", "medium", "large"])
        for (const picture of [true, false]) {
          const r = await run({ parameter: `${design} ${theme} demo`, family, picture });
          assert.match(r.text, /62%/, `${design} ${theme} ${family} ${picture}`);
          if (family === "medium" && !design.startsWith("modern")) assert.equal(r.text.match(/as of/g).length, 1, `${design} ${theme} ${family} ${picture}`);
          if (family === "medium" && ["classic", "showroom", "ring", "minimal"].includes(design)) assert.match(r.text, /28,416 km.*12\.6 V/, `${design} ${theme} ${picture}`);
        }
});

test("classic shows fuel and odometer dials, even when a reading is missing", async () => {
  const shown = async (over) => (await run({ server: fakeServer({ "/api/v1/car/car-1": () => ({ body: readings(over) }) }), keychain: signedIn(), parameter: "classic", family: "small" })).text;
  assert.match(await shown({}), /\(ring 50\) \| \[fuelpump\.fill\] \| 50% \| \(ring 84\.16\) \| \[speedometer\] \| 1,28,416 km/);
  assert.match(await shown({ Odometer: { value: -9999 } }), /\(ring 0\) \| \[speedometer\] \| —/);
});

test("the clear theme uses the see-through picture", async () => {
  assert.match((await run({ parameter: "clear demo", picture: true })).text, /\[docs\/cars\/kushaq\/clear\.png\]/);
});

test("a design chosen in the app is used by widgets unless their parameter says otherwise", async () => {
  const keychain = signedIn();
  await run({ keychain, inWidget: false, answers: [3, 4, 3] });
  assert.deepEqual(JSON.parse(keychain.get("kushaq.style")), { design: "ring", theme: "transparent" });
  const saved = await run({ server: fakeServer(), keychain });
  assert.match(saved.text, /\(ring 50\)/);
  assert.equal(saved.widget.backgroundStyle, "transparent");
  const overridden = await run({ server: fakeServer(), keychain, parameter: "Minimal, dark" });
  assert.doesNotMatch(overridden.text, /ring/);
  assert.equal(overridden.widget.backgroundStyle, undefined);
});

test("low fuel is marked with a symbol, not only a colour", async () => {
  const server = fakeServer({ "/api/v1/car/car-1": () => ({ body: readings({ FuelLevel: { value: 9 } }) }) });
  assert.match((await run({ server, keychain: signedIn() })).text, /⚠︎ 9%/);
});

const seconds = (ago) => Math.floor((Date.now() - ago) / 1000);
const HOUR = 3600000;
const trips = {
  trips: [
    { startTime: seconds(200 * HOUR), endTime: seconds(199 * HOUR), distance: 50000, endLocation: { latitude: 1, longitude: 1 } },
    { startTime: seconds(30 * HOUR), endTime: seconds(29 * HOUR), distance: 20000, endLocation: { latitude: 2, longitude: 2 } },
    { startTime: seconds(3 * HOUR), endTime: seconds(2.5 * HOUR), distance: 12400, driverScore: 84, endLocation: { latitude: 12.9, longitude: 77.6 } },
  ],
};

test("large widget shows the last trip and seven-day distance from dongle units", async () => {
  const r = await run({ server: fakeServer({ "/trips": () => ({ body: trips }) }), keychain: signedIn(), family: "large" });
  assert.match(r.text, /Last 7 days \| 32 km \| Last trip \| 12 km \| Trip time \| 30 min \| Driver score \| 84\/100/);
});

test("distances come from the odometer, and from the trip only when it has not moved", async () => {
  const odometer = (from, to) => ({ startOdometer: { value: from }, endOdometer: { value: to } });
  const large = async (list) => (await run({ server: fakeServer({ "/trips": () => ({ body: { trips: list } }) }), keychain: signedIn(), family: "large" })).text;
  const [, before, last] = trips.trips;
  assert.match(await large([{ ...before, ...odometer(1000, 1023) }, { ...last, ...odometer(1023, 1031) }]), /Last 7 days \| 31 km \| Last trip \| 8 km/);
  assert.match(await large([{ ...last, ...odometer(1023, 1023), distance: 600 }]), /Last trip \| 0\.6 km/);
});

test("the end of the last trip gives the parked place when events have none", async () => {
  const server = fakeServer({ "/trips": () => ({ body: trips }), "/events": () => ({ body: { events: [] } }) });
  const r = await run({ server, keychain: signedIn(), parameter: "ring maps" });
  assert.match(r.text, /Parked/);
  assert.match(r.widget.url, /query=12\.9%2C77\.6$/);
});

test("an old engine-on update is not shown as driving", async () => {
  const on = (ago) => fakeServer({ "/api/v1/car/car-1": () => ({ body: readings({ engine: "ON", timestamp: Date.now() - ago }) }) });
  assert.match((await run({ server: on(60000), keychain: signedIn() })).text, /Driving/);
  const old = await run({ server: on(6 * HOUR), keychain: signedIn() });
  assert.doesNotMatch(old.text, /Driving/);
  assert.match(old.text, /Parked \| —/); // the last known stop is older than this drive
});

test("modern shortcuts open the parked place, and only the ones that work are shown", async () => {
  const urls = (r) => {
    const found = [];
    const walk = (v) => (v.children || []).forEach((c) => (c.url && found.push(c.url), walk(c)));
    walk(r.widget);
    return found.join(" ");
  };
  const parked = urls(await run({ server: fakeServer(), keychain: signedIn(), parameter: "modern" }));
  assert.match(parked, /search\/\?api=1&query=18\.5%2C73\.8 .*dir\/\?api=1&destination=18\.5%2C73\.8 .*query=petrol%20pump/);
  const unknown = urls(await run({ server: fakeServer({ "/events": () => ({ body: {} }) }), keychain: signedIn(), parameter: "modern" }));
  assert.doesNotMatch(unknown, /destination|undefined/);
});

// 10% at 0.4 litres each for 60 km is 15 km/l. The refuel in between must not count.
const measuredTrips = [
  { startTime: seconds(50 * HOUR), endTime: seconds(49 * HOUR), distance: 40000, driverScore: 90, startFuelLevel: { value: 60 }, endFuelLevel: { value: 53 } },
  { startTime: seconds(30 * HOUR), endTime: seconds(29 * HOUR), distance: 1000, driverScore: 90, startFuelLevel: { value: 53 }, endFuelLevel: { value: 95 } },
  { startTime: seconds(3 * HOUR), endTime: seconds(2.5 * HOUR), distance: 20000, driverScore: 60, startFuelLevel: { value: 95 }, endFuelLevel: { value: 92 } },
];

test("km/l comes from real trips, skips refuels, and sets the range", async () => {
  const server = fakeServer({ "/trips": () => ({ body: { trips: measuredTrips } }) });
  const r = await run({ server, keychain: signedIn(), parameter: "bento" });
  assert.match(r.text, /15\.0 km\/l/);
  assert.match(r.text, /~300 km left/); // 50% at 0.4 litres each and 15 km/l
  assert.match(r.text, /7 days \| 61 km/);
});

test("too little driving keeps the configured km/l", async () => {
  const server = fakeServer({ "/trips": () => ({ body: { trips: measuredTrips.slice(2) } }) });
  const r = await run({ server, keychain: signedIn(), parameter: "bento" });
  assert.match(r.text, /Economy \| —/);
  assert.match(r.text, /~280 km left/);
});

// Each row is a trip, oldest first: km, fuel % at the start and end, odometer at the start and end.
const economyOf = async (rows, now = {}) => {
  const fuelTrips = rows.map(([km, from, to, startKm, endKm], i) => ({
    startTime: seconds((rows.length - i) * 5 * HOUR),
    endTime: seconds((rows.length - i) * 5 * HOUR - HOUR),
    distance: km * 1000,
    startFuelLevel: { value: from },
    endFuelLevel: { value: to },
    startOdometer: { value: startKm },
    endOdometer: { value: endKm },
  }));
  const live = Object.fromEntries(Object.entries(now).map(([key, value]) => [key, { value }]));
  const server = fakeServer({ "/trips": () => ({ body: { trips: fuelTrips } }), "/api/v1/car/car-1": () => ({ body: readings(live) }) });
  return (await run({ server, keychain: signedIn(), parameter: "bento" })).text;
};

test("driving while the gauge is stuck near full does not raise km/l", async () => {
  const text = await economyOf([[30, 60, 55], [30, 55, 50], [28, 50, 100], [40, 100, 100], [39, 98, 99], [17, 99, 96]]);
  assert.match(text, /15\.0 km\/l/);
});

test("fuel that leaves the gauge between trips counts as used", async () => {
  assert.match(await economyOf([[30, 60, 58], [30, 54, 50]]), /15\.0 km\/l/);
});

test("a refuel between trips, and a trip without readings, are left out of km/l", async () => {
  assert.match(await economyOf([[30, 60, 55], [30, 90, 85]]), /15\.0 km\/l/);
  assert.match(await economyOf([[30, 60, 55], [50, undefined, undefined], [30, 40, 35]]), /15\.0 km\/l/);
});

test("after a full refuel the range counts down by the odometer until the gauge moves", async () => {
  const tank = [55, 60, 50, 1000, 1060]; // 60 km by odometer for 10% is 15 km/l, so 750 km when full
  const refuel = [20, 50, 100, 1060, 1080];
  const range = async (rows, FuelLevel, Odometer) => (await economyOf(rows, { FuelLevel, Odometer })).match(/~(\d+) km left/)[1];
  assert.equal(await range([tank, refuel], 100, 1130), "680"); // 70 km since the trip with the refuel began
  assert.equal(await range([tank], 100, 1070), "740"); // that trip is not listed yet
  assert.equal(await range([tank, refuel], 98, 1400), "570"); // never below what 95% is worth
  assert.equal(await range([tank, [20, 50, 97, 1060, 1080]], 97, 1080), "580"); // not filled to the top
});

test("driving that is missing from the trip list still counts, by odometer", async () => {
  assert.match(await economyOf([[20, 60, 55, 1000, 1020], [20, 55, 50, 1040, 1060]], { FuelLevel: 50, Odometer: 1060 }), /15\.0 km\/l/);
});

test("km/l covers four weeks, not only the last one", async () => {
  const trip = (daysAgo, km, from, to) => ({ startTime: seconds(daysAgo * 24 * HOUR), endTime: seconds(daysAgo * 24 * HOUR - HOUR), distance: km * 1000, startFuelLevel: { value: from }, endFuelLevel: { value: to } });
  const server = fakeServer({ "/trips": () => ({ body: { trips: [trip(25, 60, 90, 70), trip(2, 60, 70, 60)] } }) });
  assert.match((await run({ server, keychain: signedIn(), parameter: "bento" })).text, /10\.0 km\/l/); // 120 km on 12 litres
});

test("driver score is weighted by distance", async () => {
  const server = fakeServer({ "/trips": () => ({ body: { trips: measuredTrips } }) });
  assert.match((await run({ server, keychain: signedIn(), parameter: "activity" })).text, /Driver score \| 80\/100/);
});

test("data designs cope with no trips, and with readings saved by an older version", async () => {
  for (const design of ["bento", "week", "activity", "trip", "month"])
    for (const family of ["small", "medium", "large"]) {
      const none = await run({ server: fakeServer(), keychain: signedIn(), parameter: design, family });
      assert.doesNotMatch(none.text, /NaN|undefined|null|Infinity/, `${design} ${family}`);
      const keychain = signedIn();
      keychain.set("kushaq.last", JSON.stringify({ at: Date.now(), engineOn: false, fuelPct: 50, odometerKm: 1, batteryV: 12, checkEngine: false, parked: null }));
      const old = await run({ keychain, parameter: design, family });
      assert.match(old.text, /Offline/, `${design} ${family}`);
      assert.doesNotMatch(old.text, /NaN|undefined|null|Infinity/, `${design} ${family}`);
    }
});

test("the fuel pill is completely full at 100% and leaves an exact gap otherwise", async () => {
  const pill = async (level) => {
    const server = fakeServer({ "/api/v1/car/car-1": () => ({ body: readings({ FuelLevel: { value: level } }) }) });
    const r = await run({ server, keychain: signedIn(), parameter: "modern" });
    const all = (v) => [v, ...(v.children || []).flatMap(all)];
    return all(r.widget).find((v) => v.size && v.size.height === 12 && v.children);
  };
  const full = await pill(100);
  assert.equal(full.children[0].size.width, full.size.width);
  assert.equal(full.spacers, undefined);
  const half = await pill(50);
  assert.deepEqual(half.spacers, [half.size.width / 2]);
});

test("modern 2 has facts in place of buttons on medium, and keeps the buttons on large", async () => {
  const server = fakeServer({ "/trips": () => ({ body: { trips: measuredTrips } }) });
  for (const parameter of ["modern2", "Modern 2", "modern v2"]) {
    const medium = await run({ server, keychain: signedIn(), parameter });
    assert.match(medium.text, /7 days \| 61 km \| 3 trips \| Last trip \| 20 km \| 30 min \| km\/l \| 15\.0 \| Score 80 \| Odometer \| 1,28,416 \| 12\.6 V/);
  }
  const large = await run({ server, keychain: signedIn(), parameter: "modern2", family: "large" });
  assert.match(large.text, /Find car.*Directions.*Fuel.*Refresh/);
});

test("modern shows the update time only when it differs from the parked time", async () => {
  const at = (ago) => ({ type: "engine", event: "off", timestamp: Date.now() - ago, location: { latitude: 1, longitude: 2 } });
  const shown = async (ago) => {
    const server = fakeServer({ "/events": () => ({ body: { events: [at(ago)] } }) });
    return (await run({ server, keychain: signedIn(), parameter: "modern2" })).text;
  };
  assert.doesNotMatch(await shown(2 * 60000), /as of/);
  assert.match(await shown(3 * HOUR), /as of/);
});

test("reads the colour names Skoda uses", async () => {
  const { paintFrom, paintLabel } = (await run({ parameter: "demo" })).exports;
  const cases = {
    "Candy White": "Candy White",
    "LAVA BLUE METALLIC": "Lava Blue",
    "Carbon Steel Grey": "Carbon Steel",
    "Carbon Steel Matte": "Carbon Steel Matte",
    "Steel Grey": "Steel Grey",
    "Tornado Red With Carbon Steel Painted Roof": "Tornado Red with black roof",
    "Dual Tone Brilliant Silver": "Brilliant Silver with black roof",
    "Candy White Deep/Black Pearlescent": "Candy White with black roof",
    "Cherry Red Dual Tone": "Cherry Red with black roof",
    "Deep Black": "Deep Black",
  };
  for (const [reported, expected] of Object.entries(cases)) assert.equal(paintLabel(paintFrom(reported)), expected, reported);
  for (const unknown of ["", null, "8E8E", "NA"]) assert.equal(paintFrom(unknown), null);
});

test("every colour of every car and shape has its picture in the widgets folder", async () => {
  const { CARS, paintFile } = (await run({ parameter: "demo" })).exports;
  for (const { pictures, shapes } of Object.values(CARS))
    for (const [shape, { paints, blackRoof }] of Object.entries(shapes)) {
      const files = [...paints.map((name) => ({ name })), ...blackRoof.map((name) => ({ name, blackRoof: true }))].map((paint) => paintFile({ ...paint, facelift: shape === "facelift" }));
      for (const file of [...files, shape === "facelift" ? "2026-clear.png" : "clear.png"]) assert.ok(existsSync(join(__dirname, "..", "widgets", pictures, file)), `${pictures}/${file}`);
    }
});

const shownCar = (r) => [r.text.match(/Kushaq|Slavia|Kylaq/)[0], /\[docs\/cars\/(.*?)\]/.exec(r.text)[1]];

test("the car follows the account, and a widget can name another", async () => {
  const shown = async (record, { parameter, ...extra } = {}) => {
    const server = fakeServer({ "cars/user-mapped": () => ({ body: [{ vin: VIN, carId: "car-1", ...record }] }) });
    return shownCar(await run({ server, keychain: signedIn({ route: "dongle-code", keys: undefined, ...extra }), picture: true, parameter }));
  };
  assert.deepEqual(await shown({ model: "SLAVIA Style 1.0 TSI" }), ["Slavia", "slavia/brilliant-silver.png"]);
  assert.deepEqual(await shown({}, { model: "slavia" }), ["Slavia", "slavia/brilliant-silver.png"]);
  assert.deepEqual(await shown({ model: "Octavia" }), ["Kushaq", "kushaq/brilliant-silver.png"]);
  assert.deepEqual(await shown({ model: "Kushaq" }, { parameter: "slavia crystal blue" }), ["Slavia", "slavia/crystal-blue.png"]);
  assert.deepEqual(await shown({ model: "Slavia", colour: "Honey Orange" }), ["Slavia", "slavia/brilliant-silver.png"]); // not a Slavia colour
});

test("a 2026 Slavia has the old shape unless its colour says otherwise", async () => {
  const shown = async (modelYear, colour) => {
    const server = fakeServer({ "cars/user-mapped": () => ({ body: [{ vin: VIN, carId: "car-1", model: "Slavia", modelYear, colour }] }) });
    return shownCar(await run({ server, keychain: signedIn({ route: "dongle-code", keys: undefined }), picture: true }))[1];
  };
  assert.equal(await shown("2026", "Candy White"), "slavia/candy-white.png");
  assert.equal(await shown("2026", "Arctic Silver"), "slavia/2026-arctic-silver.png");
  assert.equal(await shown("2027", "Candy White"), "slavia/2026-candy-white.png");
});

test("a Kylaq colour sold only with a black roof always gets one", async () => {
  const shown = async (colour, parameter) => {
    const server = fakeServer({ "cars/user-mapped": () => ({ body: [{ vin: VIN, carId: "car-1", model: "Kylaq", modelYear: "2027", colour }] }) });
    return shownCar(await run({ server, keychain: signedIn({ route: "dongle-code", keys: undefined }), picture: true, parameter }));
  };
  assert.deepEqual(await shown("Steel Grey"), ["Kylaq", "kylaq/steel-grey-black-roof.png"]);
  assert.deepEqual(await shown("Olive Gold"), ["Kylaq", "kylaq/olive-gold.png"]);
  assert.deepEqual(await shown("Olive Gold", "cappuccino beige facelift"), ["Kylaq", "kylaq/cappuccino-beige-black-roof.png"]); // there is no facelift
  assert.deepEqual(await shown("Steel Grey", "kushaq"), ["Kushaq", "kushaq/2026-steel-grey.png"]);
});

test("the Kylaq's menu has no shape, and does not ask about a roof it cannot choose", async () => {
  const keychain = signedIn({ route: "dongle-code", keys: undefined });
  const server = fakeServer(inventory({ model: "Kylaq" }));
  const change = (...answers) => run({ server, keychain, inWidget: false, picture: true, answers: [4, ...answers] });
  const steelGrey = 9; // after Automatic and eight others
  assert.equal(shownCar(await change(1, steelGrey))[1], "kylaq/steel-grey-black-roof.png");
  assert.equal(shownCar(await change(2))[1], "kylaq/brilliant-silver.png"); // third is Reset, not Shape
});

test("signing in remembers which car it is", async () => {
  const keychain = new Map();
  const server = fakeServer({ getUserInfoEncryption: () => ({ body: { data: des.encrypt(JSON.stringify({ vehicle: [{ vinNo: VIN, model: "Slavia" }] }), KEYS.request) } }) });
  const r = await run({ server, keychain, inWidget: false, picture: true, answers: [0, MOBILE, "123456"] });
  assert.equal(JSON.parse(keychain.get("kushaq.session")).model, "slavia");
  assert.equal(shownCar(r)[0], "Slavia");
});

test("km/l and range use the tank of the car, even when it is first recognised after the reading", async () => {
  const server = fakeServer({ ...inventory({ model: "Slavia" }), "/trips": () => ({ body: { trips: measuredTrips } }) });
  const r = await run({ server, keychain: signedIn({ route: "dongle-code", keys: undefined }), parameter: "bento" });
  assert.match(r.text, /16\.7 km\/l/); // 60 km on 10% at 0.36 litres each
  assert.match(r.text, /~300 km left/);
});

test("pictures keep their own proportions in every design", async () => {
  for (const family of ["small", "medium", "large"])
    for (const design of ["modern", "modern2", "classic", "showroom", "ring", "bento"]) {
      const r = await run({ parameter: `${design} slavia demo`, family, picture: { width: 480, height: 166 } });
      if (family === "medium") assert.ok(r.pictures.length > 0, `${design} ${family}`);
      for (const { width, height } of r.pictures) assert.ok(Math.abs(height - (width * 166) / 480) <= 0.5, `${design} ${family}: ${width} x ${height}`);
    }
});

test("the shape follows the model year, the colour, or the owner's words", async () => {
  const shown = async (vin, parameter, extra = {}) => {
    const keychain = signedIn({ route: "dongle-code", keys: undefined, vin });
    const server = fakeServer({ "cars/user-mapped": () => ({ body: [{ vin, ...extra }] }) });
    return /\[docs\/cars\/kushaq\/(.*?)\]/.exec((await run({ server, keychain, picture: true, parameter })).text)[1];
  };
  const [vin2023, vin2026] = ["TESTVIN00P0000001", "TESTVIN00T0000001"];
  assert.equal(await shown(vin2023), "brilliant-silver.png");
  assert.equal(await shown(vin2026), "2026-brilliant-silver.png");
  assert.equal(await shown(vin2023, null, { modelYear: "2026" }), "2026-brilliant-silver.png");
  assert.equal(await shown(vin2026, null, { colour: "Tornado Red" }), "tornado-red.png"); // never sold as a facelift
  assert.equal(await shown(vin2023, "modern2 cherry red"), "2026-cherry-red.png");
  assert.equal(await shown(vin2023, "modern2 candy white facelift"), "2026-candy-white.png");
  assert.equal(await shown(vin2026, "modern2 pre-facelift"), "brilliant-silver.png");
  assert.equal(await shown(vin2026, "clear"), "2026-clear.png");
});
const inventory = (extra) => ({ "cars/user-mapped": () => ({ body: [{ vin: "OTHER", colour: "Deep Black" }, { vin: VIN, carId: "car-1", ...extra }] }) });
const lookups = (r) => r.calls.filter((c) => c.includes("user-mapped")).length;

test("uses the colour the car service reports, and asks only once", async () => {
  const keychain = signedIn({ route: "dongle-code" });
  const server = fakeServer(inventory({ details: { exteriorColor: "Lava Blue Metallic" } }));
  const first = await run({ server, keychain, picture: true });
  assert.match(first.text, /\/lava-blue\.png/);
  const second = await run({ server, keychain, picture: true });
  assert.match(second.text, /\/lava-blue\.png/);
  assert.deepEqual([lookups(first), lookups(second)], [1, 0]);
});

test("falls back to the Skoda account's colour when the car service has none", async () => {
  const profile = { vehicle: [{ vinNo: VIN, model: "Kushaq", color: "Candy White Dual Tone" }] };
  const server = fakeServer({
    ...inventory({}),
    getUserInfoEncryption: () => ({ body: { data: des.encrypt(JSON.stringify(profile), KEYS.request) } }),
  });
  const r = await run({ server, keychain: signedIn(), picture: true });
  assert.match(r.text, /\/candy-white-black-roof\.png/);
});

test("no reported colour keeps the default picture and is not asked for every refresh", async () => {
  const keychain = signedIn({ route: "dongle-code", keys: undefined });
  const server = fakeServer(inventory({ model: "Kushaq" }));
  const first = await run({ server, keychain, picture: true });
  assert.match(first.text, /docs\/cars\/kushaq\/brilliant-silver\.png/);
  assert.equal(lookups(await run({ server, keychain, picture: true })), 0);
});

test("colour and shape can be changed separately in the app, and reset", async () => {
  const keychain = signedIn({ route: "dongle-code", keys: undefined });
  const server = fakeServer(inventory({ modelYear: "2023" }));
  const shown = async (parameter) => /\[docs\/cars\/kushaq\/(.*?)\]/.exec((await run({ server, keychain, picture: true, parameter })).text)[1];
  const change = (...answers) => run({ server, keychain, inWidget: false, picture: true, answers: [4, ...answers] });
  const [CAR, COLOUR, SHAPE, RESET] = [0, 1, 2, 3];

  const first = await change(SHAPE, 2);
  assert.match(first.alerts[1], /reports: no colour, model year 2023/);
  assert.ok(!first.alerts[1].includes(VIN));
  assert.equal(await shown(), "2026-brilliant-silver.png");

  await change(COLOUR, 2, 1); // Candy White, black roof
  assert.equal(await shown(), "2026-candy-white-black-roof.png");
  await change(SHAPE, 1);
  assert.equal(await shown(), "candy-white-black-roof.png");
  assert.equal(await shown("modern2 lava blue"), "lava-blue.png"); // one widget can still differ

  await change(COLOUR, 11, -1); // backing out half-way changes nothing
  assert.equal(await shown(), "candy-white-black-roof.png");

  await change(RESET);
  assert.equal(await shown(), "brilliant-silver.png");

  const slavia = await change(CAR, 2);
  assert.deepEqual(shownCar(slavia), ["Slavia", "slavia/brilliant-silver.png"]);
  await change(RESET);
  assert.equal(await shown(), "brilliant-silver.png");
});

test("a shape the colour was never sold in is refused with an explanation", async () => {
  const keychain = signedIn({ route: "dongle-code", keys: undefined });
  const server = fakeServer(inventory({ colour: "Cherry Red", modelYear: "2026" }));
  const r = await run({ server, keychain, inWidget: false, picture: true, answers: [4, 2, 1, 0] });
  assert.match(r.alerts.at(-1), /Cherry Red was not sold in that shape/);
  assert.equal(JSON.parse(keychain.get("kushaq.paint")).shape, undefined);
});
test("lock screen widgets show fuel", async () => {
  for (const family of ["accessoryCircular", "accessoryRectangular", "accessoryInline"]) {
    assert.match((await run({ parameter: "demo", family })).text, /62%/, family);
  }
});

test("a number Skoda does not know is reported instead of waiting for a code", async () => {
  const server = fakeServer({
    ...carService,
    registerUser: () => ({ body: { isSuccessful: true, existingUser: false, loginId: 22, userId: 33 } }),
  });
  const r = await run({ server, inWidget: false, answers: [0, MOBILE, 0, "4321"] });
  assert.ok(r.alerts.some((a) => /does not recognise this number/.test(a)));
  assert.match(r.text, /50%/);
});

test("missing readings show as unknown, not as zero", async () => {
  const server = fakeServer({
    "/api/v1/car/car-1": () => ({ body: readings({ FuelLevel: { value: -9999 }, ControlModuleVoltage: undefined }) }),
    "/events": () => ({ status: 500, body: {} }),
  });
  const r = await run({ server, keychain: signedIn(), picture: true });
  assert.match(r.text, /— \| Range unknown/);
  assert.doesNotMatch(r.text, /0%|0\.0 V/);
});

test("warns about the engine light on the small widget", async () => {
  const server = fakeServer({ "/api/v1/car/car-1": () => ({ body: readings({ IsMILOn: { value: true } }) }) });
  const r = await run({ server, keychain: signedIn(), family: "small" });
  assert.match(r.text, /Engine/);
});

test("the version can be released, and shows in the menu", async () => {
  const [, version] = /^const VERSION = "(\d+\.\d+)";/m.exec(SOURCE) || [];
  assert.ok(version, "VERSION must look like 1.0");
  const changelog = readFileSync(join(__dirname, "..", "CHANGELOG.md"), "utf8");
  const [heading, ...notes] = changelog.split(/^## /m)[1].trim().split(/\r?\n/);
  assert.equal(heading, `v${version}`, "the newest changelog entry must be for VERSION");
  assert.ok(notes.join("").trim(), "the changelog entry is empty");
  const r = await run({ inWidget: false, answers: [-1] });
  assert.ok(r.alerts[0].includes(`v${version}`));
});

test("error messages never include the phone number", async () => {
  const server = fakeServer({
    registerUser: () => ({ body: { isSuccessful: false, message: `Number ${MOBILE} is blocked` } }),
  });
  const r = await run({ server, inWidget: false, answers: [0, MOBILE, -1] });
  assert.match(r.alerts.at(-1), /is blocked/);
  assert.ok(!r.alerts.join().includes(MOBILE));
});
