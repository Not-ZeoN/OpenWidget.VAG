// Variables used by Scriptable.
// icon-color: green; icon-glyph: car;

// Widget for connected Skoda cars in India, for Scriptable (iPhone). Read-only,
// personal use. Knows the Kushaq, Slavia and Kylaq; see CARS to add another.
//
// Setup: paste into a new Scriptable script, run it once, sign in with your
// MySkoda Plus mobile number, then add a small or medium Scriptable widget and
// pick this script.
//
// Look: choose "Change design" when running the script, or type words into the
// widget's Parameter, e.g. "showroom transparent". Each widget can differ.
//   design: modern, modern2 (medium has data in place of buttons),
//           classic, showroom, ring, minimal
//           bento, week, activity, trip, month (more data, no buttons)
//   theme:  auto (follows the phone), light, dark, transparent (iOS 27.2+),
//           clear (for iOS Clear or Tinted icons)
//   maps:   tapping opens the parked place instead of the MySkoda Plus app
//   demo:   sample data
// Large widgets use modern, or a dashboard for the data designs. Lock Screen widgets have their own layouts.
//
// Tapping: MySkoda Plus has no public link, so make a shortcut in Apple's
// Shortcuts app, named as in SETTINGS.shortcut, with one "Open App" action.
//
// Car pictures: copy the "cars" folder into the Scriptable folder of iCloud
// Drive, next to this script. Each car has its own folder, e.g. cars/kushaq.
// Without pictures the widget uses a layout that has none.
//
// Car, colour and shape: found from your account when it reports them. To show
// something else, choose "Car, colour and shape" when running the script, or name
// them in one widget's Parameter: "modern2 lava blue", "modern2 candy white
// black roof facelift", "slavia ring pre-facelift". Facelift pictures start with 2026-.
//
// Unofficial: not affiliated with or endorsed by Skoda Auto or Volkswagen.
// It uses the private service behind the MySkoda Plus app and can stop working
// at any time. Service details were learned from these MIT-licensed projects:
//   github.com/biswatma/openvw
//   github.com/karstenTezuka/skoda-pitstop

const VERSION = "1.1"; // changing this publishes a release, see AGENTS.md

const SETTINGS = {
  name: null, // shown on the widget; null uses your car's own name
  design: "classic",
  theme: "auto",
  tap: "app", // or "maps"
  shortcut: "MySkoda",
  mapsApp: "google", // or "apple"
  tankLitres: null, // null uses the figure for your car, from CARS
  litresPerPercent: null, // the same
  kmPerLitre: 14, // used for the range until your trips give a real figure
  useTripEconomy: true, // false: always use kmPerLitre
  goodKmPerLitre: 20, // fills the km/l ring
  lowFuelPct: 15,
  lowBatteryV: 12.0,
  refreshMinutes: 20,
};

const SAVW = "https://savwconnect.com";
const DONGLE_HOST = "https://savwipl-connect15.in.onecloud.cerenceapi.com";
const ESIM_HOST = "https://interface.prod-savwconnect.com/V1";
const KEY_SOURCE = "https://raw.githubusercontent.com/biswatma/openvw/main/client/crypto.js";
const BRAND = "C";
const TOKEN_LIFE_MS = 25 * 60 * 1000;
const DAY_MS = 86400000;

// Named after the first car supported. Renaming these would sign everyone out.
const STORE = { session: "kushaq.session", last: "kushaq.last", device: "kushaq.device", style: "kushaq.style", paint: "kushaq.paint" };

// ---------------------------------------------------------------- helpers

class CarError extends Error {
  // kind: network | auth | busy | rejected | unexpected | cancelled
  constructor(kind, message) {
    super(String(message).replace(/\d{6,}/g, "…"));
    this.kind = kind;
  }
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const first = (v) => (Array.isArray(v) ? v[0] : v);

function number(v) {
  if (typeof v === "string" && v.trim() !== "") v = Number(v);
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function toMs(v) {
  const n = number(v);
  if (n !== null) return n <= 0 ? null : n < 1e12 ? n * 1000 : n;
  const parsed = Date.parse(text(v) || "");
  return Number.isNaN(parsed) ? null : parsed;
}

function parseJson(s) {
  try {
    const v = JSON.parse(s);
    return isObject(v) ? v : {};
  } catch (e) {
    return {};
  }
}

function load(key) {
  return Keychain.contains(key) ? parseJson(Keychain.get(key)) : null;
}

function save(key, value) {
  Keychain.set(key, JSON.stringify(value));
}

function forget(key) {
  if (Keychain.contains(key)) Keychain.remove(key);
}

function pause(ms) {
  return new Promise((resolve) => Timer.schedule(ms, false, resolve));
}

// ---------------------------------------------------------------- DES
// The service wraps some messages in DES (ECB, PKCS#7, hex). It is obsolete and
// is here only for compatibility; HTTPS is what protects the traffic.

const DES = (() => {
  const IP = [];
  for (const start of [58, 60, 62, 64, 57, 59, 61, 63]) for (let i = 0; i < 8; i++) IP.push(start - 8 * i);
  const FP = IP.map((_, i) => IP.indexOf(i + 1) + 1);
  const E = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) E.push(((i * 4 + j + 31) % 32) + 1);
  const P = [16, 7, 20, 21, 29, 12, 28, 17, 1, 15, 23, 26, 5, 18, 31, 10, 2, 8, 24, 14, 32, 27, 3, 9, 19, 13, 30, 6, 22, 11, 4, 25];
  const PC1 = [
    57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36,
    63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4,
  ];
  const PC2 = [
    14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2,
    41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32,
  ];
  const SHIFTS = [1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1];
  const SBOX = [
    "e4d12fb83a6c59070f74e2d1a6cb953841e8d62bfc973a50fc8249175b3ea06d",
    "f18e6b34972dc05a3d47f28ec01a69b50e7ba4d158c6932fd8a13f42b67c05e9",
    "a09e63f51dc7b428d709346a285ecbf1d6498f30b12c5ae71ad069874fe3b52c",
    "7de3069a1285bc4fd8b56f03472c1ae9a690cb7df13e52843f06a1d8945bc72e",
    "2c417ab6853fd0e9eb2c47d150fa3986421bad78f9c5630eb8c71e2d6f09a453",
    "c1af92680d34e75baf427c9561de0b389ef528c3704a1db6432c95fabe17608d",
    "4b2ef08d3c975a61d0b7491ae35c2f8614bdc37eaf6805926bd814a7950fe23c",
    "d2846fb1a93e50c71fd8a374c56b0e927b419ce206adf35821e74a8dfc90356b",
  ].map((row) => [...row].map((c) => parseInt(c, 16)));

  const pick = (bits, table) => table.map((position) => bits[position - 1]);
  const toBits = (bytes) => bytes.flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (b >> i) & 1));

  function schedule(key) {
    if (key.length !== 8) throw new Error("DES key must be 8 bytes");
    let cd = pick(toBits(key), PC1);
    return SHIFTS.map((n) => {
      const c = cd.slice(0, 28);
      const d = cd.slice(28);
      cd = [...c.slice(n), ...c.slice(0, n), ...d.slice(n), ...d.slice(0, n)];
      return pick(cd, PC2);
    });
  }

  function mix(half, roundKey) {
    const x = pick(half, E).map((bit, i) => bit ^ roundKey[i]);
    const out = [];
    for (let s = 0; s < 8; s++) {
      const [a, b, c, d, e, f] = x.slice(s * 6, s * 6 + 6);
      const v = SBOX[s][(a * 2 + f) * 16 + b * 8 + c * 4 + d * 2 + e];
      out.push((v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1);
    }
    return pick(out, P);
  }

  function run(bytes, roundKeys) {
    const out = [];
    for (let i = 0; i < bytes.length; i += 8) {
      const bits = pick(toBits(bytes.slice(i, i + 8)), IP);
      let left = bits.slice(0, 32);
      let right = bits.slice(32);
      for (const k of roundKeys) {
        const mixed = mix(right, k);
        [left, right] = [right, left.map((bit, j) => bit ^ mixed[j])];
      }
      const block = pick([...right, ...left], FP);
      for (let j = 0; j < 64; j += 8) out.push(parseInt(block.slice(j, j + 8).join(""), 2));
    }
    return out;
  }

  const utf8 = (s) => [...unescape(encodeURIComponent(s))].map((c) => c.charCodeAt(0));
  const fromUtf8 = (bytes) => decodeURIComponent(escape(bytes.map((b) => String.fromCharCode(b)).join("")));

  return {
    isHex: (s) => typeof s === "string" && s.length > 0 && s.length % 16 === 0 && /^[0-9a-f]+$/i.test(s),
    encrypt(plain, key) {
      const bytes = utf8(plain);
      const pad = 8 - (bytes.length % 8);
      const padded = bytes.concat(Array(pad).fill(pad));
      return run(padded, schedule(utf8(key))).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    },
    decrypt(hex, key) {
      const bytes = run(hex.match(/../g).map((h) => parseInt(h, 16)), schedule(utf8(key)).reverse());
      const pad = bytes[bytes.length - 1];
      if (pad < 1 || pad > 8 || bytes.slice(-pad).some((b) => b !== pad)) throw new Error("Wrong key");
      return fromUtf8(bytes.slice(0, -pad));
    },
  };
})();

// ---------------------------------------------------------------- network

async function http(step, url, { method = "GET", body, token, header, timeout = 20 } = {}) {
  const req = new Request(url);
  req.method = method;
  req.timeoutInterval = timeout;
  const headers = { Accept: "application/json", "User-Agent": "okhttp/4.12.0", brand: BRAND };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    req.body = JSON.stringify(body);
  }
  if (token) headers.Authorization = `Bearer ${token}`;
  req.headers = headers;

  let raw = "";
  try {
    raw = (await req.loadString()) || "";
  } catch (e) {
    // An empty reply can surface as a load error even though the call succeeded.
    if (!req.response || !req.response.statusCode) throw new CarError("network", `${step}: no connection`);
  }
  const status = req.response.statusCode;
  const json = raw.trim().startsWith("[") ? { list: parseJson(`{"list":${raw}}`).list } : parseJson(raw);
  if (status === 401 || status === 403) throw new CarError("auth", `${step}: access refused (${status})`);
  if (status === 429) throw new CarError("busy", `${step}: too many requests, try again later`);
  if (status >= 500) throw new CarError("network", `${step}: server error (${status})`);
  if (status < 200 || status >= 300) throw new CarError("rejected", `${step}: ${text(json.message) || `error ${status}`}`);

  if (header) {
    const name = Object.keys(req.response.headers || {}).find((h) => h.toLowerCase() === header);
    json._header = name ? req.response.headers[name] : null;
  }
  return json;
}

async function sealed(step, url, payload, keys, token) {
  const body = { rqt: DES.encrypt(JSON.stringify(payload), keys.request) };
  const reply = await http(step, url, { method: "POST", body, token });
  const hex = [reply.data, reply.encryptedResponse, reply.response].find(DES.isHex);
  if (!hex) return reply;
  for (const key of [keys.request, keys.data]) {
    try {
      const opened = JSON.parse(DES.decrypt(hex, key));
      if (isObject(opened)) return opened;
    } catch (e) {
      // Some replies use the other key.
    }
  }
  throw new CarError("unexpected", `${step}: could not read the reply`);
}

async function fetchKeys() {
  const req = new Request(KEY_SOURCE);
  let source = "";
  try {
    source = await req.loadString();
  } catch (e) {
    throw new CarError("network", "Setup: no connection");
  }
  const find = (name) => {
    const match = new RegExp(`${name}\\s*:\\s*["'\`]([^"'\`]{8})["'\`]`).exec(source);
    if (!match) throw new CarError("unexpected", "Setup: the public client keys have moved");
    return match[1];
  };
  return { data: find("ENCRYPTION_DATA"), request: find("ENCRYPTION_REQUEST") };
}

// ---------------------------------------------------------------- account

async function openApp(s) {
  if (s.appToken && Date.now() - s.appTokenAt < TOKEN_LIFE_MS) return s.appToken;
  const reply = await sealed(
    "Session",
    `${SAVW}/authentication/api/Authentication/1.0/authenticationEncryption`,
    { installationID: s.installationId, brand: BRAND, signStamp: 0 },
    s.keys
  );
  s.appToken = text(reply.accessToken);
  s.appTokenAt = Date.now();
  if (!s.appToken) throw new CarError("unexpected", "Session: no token returned");
  return s.appToken;
}

async function sendCode(s) {
  const install = await http("Register", `${SAVW}/authentication/api/Installation/1.0/appInstallation`, {
    method: "POST",
    body: {
      appDisplayVersion: "2.0.29",
      appVersionWhileInstall: 44,
      brand: BRAND,
      deviceID: s.deviceId,
      deviceName: "google",
      deviceOS: "Android",
      deviceOsVersion: "14",
      deviceType: "Mobile",
      pushNotificationID: "",
    },
  });
  s.installationId = number(install.installationID);
  if (!s.installationId) throw new CarError("unexpected", "Register: not accepted");

  const token = await openApp(s);
  await pause(1500);
  const reply = await http("Send code", `${SAVW}/registration/api/Registration/1.0/registerUser`, {
    method: "POST",
    token,
    timeout: 60,
    body: {
      brand: BRAND,
      emailID: DES.encrypt("", s.keys.data),
      installationID: s.installationId,
      mobileNo: DES.encrypt(s.mobile, s.keys.data),
      sixDigitOTP: true,
      type: "Mobile",
    },
  });
  s.loginId = number(reply.loginId);
  s.userId = number(reply.userId);
  const alreadySent = /recently\s+otp/i.test(text(reply.message) || "");
  if (!(reply.isSuccessful === true || alreadySent) || !s.loginId || !s.userId) {
    throw new CarError("rejected", text(reply.message) || "Send code: not accepted");
  }
  // The service also accepts numbers it has never seen, but those have no car.
  if (findValue(reply, "existingUser") === false || findValue(reply, "isExistingUser") === false) {
    throw new CarError("rejected", "MySkoda Plus does not recognise this number");
  }
}

async function resendCode(s) {
  const reply = await http("Send again", `${SAVW}/registration/api/UserLogin/1.0/resendLoginOTP`, {
    method: "POST",
    token: await openApp(s),
    timeout: 60,
    body: {
      loginId: s.loginId,
      installationID: s.installationId,
      userId: s.userId,
      emailID: DES.encrypt("", s.keys.data),
      mobileNo: DES.encrypt(s.mobile, s.keys.data),
      type: "Mobile",
      sixDigitOTP: true,
      brand: BRAND,
    },
  });
  if (reply.isSuccessful === false) throw new CarError("rejected", text(reply.message) || "Send again: not accepted");
}

async function confirmCode(s, code) {
  const reply = await sealed(
    "Check code",
    `${SAVW}/registration/api/UserLogin/1.0/verifyLoginOTPEncryption`,
    {
      otp: code,
      installationID: s.installationId,
      type: "Mobile",
      brand: BRAND,
      type_Detail: DES.encrypt(s.mobile, s.keys.data),
      loginID: s.loginId,
      sixDigitOTP: true,
      userID: s.userId,
      signStamp: Date.now(),
    },
    s.keys,
    await openApp(s)
  );
  if (reply.isSuccessful !== true) throw new CarError("rejected", text(reply.message) || "That code was not accepted");
  s.signStamp = number(reply.signStamp) || 0;
}

async function listVehicles(s) {
  const reply = await sealed(
    "Profile",
    `${SAVW}/personalassist/api/UserMaster/1.0/getUserInfoEncryption`,
    { installationID: s.installationId, brand: BRAND, userID: s.userId, signStamp: s.signStamp },
    s.keys,
    await openApp(s)
  );
  const vehicles = (Array.isArray(reply.vehicle) ? reply.vehicle : []).filter((v) => text(v.vinNo) || text(v.vin));
  if (vehicles.length === 0) throw new CarError("rejected", "No car found on this account");
  return vehicles.map((v) => {
    let phone = text(v.telematicsMobileNo);
    if (DES.isHex(phone)) {
      try {
        phone = DES.decrypt(phone, s.keys.data);
      } catch (e) {
        phone = null;
      }
    }
    return { vin: text(v.vinNo) || text(v.vin), model: text(v.model) || text(v.telematics_Model) || "Car", phone, record: v };
  });
}

function indianPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  return digits.length === 12 && digits.startsWith("91") ? `+${digits}` : null;
}

function tokensFrom(reply) {
  const info = (isObject(reply.loginInfo) && reply.loginInfo.tokenInfo) || reply.tokenInfo || reply;
  return { access: text(info.accessToken), refresh: text(info.refreshToken) };
}

// First value stored under `key` at any depth.
function findValue(value, key) {
  if (value === null || typeof value !== "object") return undefined;
  if (value[key] !== undefined && value[key] !== null) return value[key];
  for (const child of Object.values(value)) {
    const found = findValue(child, key);
    if (found !== undefined) return found;
  }
  return undefined;
}

const findText = (value, key) => text(findValue(value, key));

// ---------------------------------------------------------------- car access
// route "dongle": token issued through the Skoda account
// route "dongle-code": token issued through a second SMS code, then refreshed
// route "esim": cars with factory connectivity

async function dongleToken(s) {
  const service = await http("Car service", `${SAVW}/authentication/api/CerenceToken/1.0/CerenceToken`, {
    method: "POST",
    body: { userID: s.userId, brand: BRAND },
  });
  const serviceToken = text(service.cerenceToken) || text(service.CerenceToken);
  if (!serviceToken) throw new CarError("unexpected", "Car service: no token returned");

  const phones = [...new Set([indianPhone(s.carPhone), indianPhone(s.mobile)].filter(Boolean))];
  let failure = null;
  for (const phone of phones) {
    try {
      const reply = await http("Car access", `${DONGLE_HOST}/api/identity/v1/users/end-user/token`, {
        method: "POST",
        token: serviceToken,
        body: { phone, vins: [s.vin] },
      });
      const { access } = tokensFrom(reply);
      if (access) return access;
    } catch (e) {
      if (e.kind !== "rejected") throw e;
      failure = e;
    }
  }
  throw failure || new CarError("rejected", "Car access: no token returned");
}

async function esimToken(s) {
  const grant = await sealed(
    "Car access",
    `${SAVW}/personalassist/api/AuthCode/1.0/getAuthCode`,
    { installationId: s.installationId, mobileNo: s.mobile, signStamp: s.signStamp, userId: s.userId, vin: s.vin },
    s.keys,
    await openApp(s)
  );
  const authCode = text(grant.authCode);
  if (!authCode) throw new CarError("rejected", text(grant.message) || "Car access: not available for this car");
  const reply = await http("Car access", `${ESIM_HOST}/requestaccess/accessToken`, {
    method: "POST",
    body: { authCode, mobileNumber: s.mobile, vin: s.vin },
    header: "jwttoken",
  });
  const token = (text(reply._header) || "").replace(/^Bearer\s+/i, "") || findText(reply, "accessToken") || findText(reply, "token");
  if (!token) throw new CarError("rejected", "Car access: no token returned");
  return token;
}

async function refreshedToken(s) {
  const expired = () => new CarError("auth", "Car access has expired. Sign in again");
  if (!s.refreshToken) throw expired();
  let reply;
  try {
    reply = await http("Car access", `${DONGLE_HOST}/api/identity/v1/auth/users/refresh/token`, {
      method: "POST",
      body: { refreshToken: s.refreshToken },
    });
  } catch (e) {
    throw e.kind === "rejected" ? expired() : e;
  }
  const { access, refresh: renewed } = tokensFrom(reply);
  if (!access) throw expired();
  s.refreshToken = renewed || s.refreshToken;
  return access;
}

async function connectCar(s) {
  if (!s.carToken) {
    if (s.route === "esim") s.carToken = await esimToken(s);
    else if (s.route === "dongle-code") s.carToken = await refreshedToken(s);
    else {
      try {
        s.carToken = await dongleToken(s);
        s.route = "dongle";
      } catch (e) {
        if (s.route || e.kind !== "rejected" || !/not registered/i.test(e.message)) throw e;
        s.carToken = await esimToken(s);
        s.route = "esim";
      }
    }
  }
  if (!s.carId) {
    const reply = await http("Find car", `${hostFor(s)}/api/v1/car?vin=${encodeURIComponent(s.vin)}`, { token: s.carToken });
    const car = first(reply.cars);
    s.carId = car ? text(car._id) || text(car.id) : null;
    if (!s.carId) throw new CarError("rejected", "Find car: this car was not found");
  }
}

function hostFor(s) {
  return s.route === "esim" ? ESIM_HOST : DONGLE_HOST;
}

// All widgets share one saved sign-in, and a renewal code may work only once.
// So use a renewal another widget has just saved, and save our own at once.
async function renewAccess(s) {
  const expired = s.carToken;
  const useSaved = () => {
    const saved = load(STORE.session);
    if (!saved || saved.vin !== s.vin || !saved.carToken || saved.carToken === expired) return false;
    Object.assign(s, saved);
    return true;
  };
  if (useSaved()) return;
  s.carToken = null;
  try {
    await connectCar(s);
  } catch (e) {
    if (e.kind !== "auth") throw e;
    await pause(2000); // another widget may be about to save its renewal
    if (useSaved()) return;
    throw e;
  }
  save(STORE.session, s);
}

async function readCar(s) {
  const get = (step, path) => http(step, `${hostFor(s)}/api/v1/car/${encodeURIComponent(s.carId)}${path}`, { token: s.carToken });
  let status;
  if (!s.carToken || !s.carId) await renewAccess(s);
  try {
    status = await get("Car status", "");
  } catch (e) {
    if (e.kind !== "auth") throw e;
    await renewAccess(s); // expired: renew once, then give up
    status = await get("Car status", "");
  }
  const reading = mapStatus(status);

  const esim = s.route === "esim";
  const now = Date.now();
  const since = now - 29 * DAY_MS; // the service refuses 30 days or more
  const unit = esim ? 1 : 1000; // the dongle service takes trip dates in seconds
  const optional = (request) => request.catch(() => ({})); // the rest of the widget is still useful
  const [events, trips] = await Promise.all([
    optional(get("Events", `/events${esim ? `?limit=1000&from=${now - 7 * DAY_MS}&to=${now}` : "?limit=50"}`)),
    optional(get("Trips", `/trips?limit=200&start_date=${Math.floor(since / unit)}&end_date=${Math.ceil(now / unit)}`)),
  ]);
  Object.assign(reading, mapTrips(trips, esim, now, reading));
  reading.parked = newest([lastParked(events), reading.parked]);
  return reading;
}

function mapStatus(reply) {
  const t = reply.telemetry;
  if (!isObject(t)) throw new CarError("unexpected", "Car status: no readings returned");
  const value = (key) => (isObject(t[key]) ? t[key].value : undefined);
  const reading = (key) => {
    const n = number(value(key));
    return n === null || n <= -9990 ? null : n; // -9999 means "no reading"
  };
  const engine = text(t.engine);
  const mil = value("IsMILOn");
  return {
    at: toMs(t.timestamp) || toMs(reply.timestamp),
    engineOn: engine ? engine.toUpperCase() === "ON" : (reading("EngineSpeed") || 0) > 0,
    fuelPct: reading("FuelLevel"),
    odometerKm: reading("Odometer"),
    batteryV: reading("ControlModuleVoltage"),
    checkEngine: mil === true || mil === "true" || mil === 1,
  };
}

const newest = (items) => items.filter(Boolean).reduce((a, b) => (a && a.at >= b.at ? a : b), null);

function spot(location, at) {
  if (!isObject(location) || at === null) return null;
  const lat = number(first(location.latitude));
  const lon = number(first(location.longitude));
  return lat === null || lon === null || (lat === 0 && lon === 0) ? null : { lat, lon, at };
}

function lastParked(reply) {
  const stops = (Array.isArray(reply.events) ? reply.events : []).filter((e) => isObject(e) && e.type === "engine" && e.event !== "on");
  return newest(stops.map((e) => spot(e.location, toMs(isObject(e.location) && e.location.timestamp) || toMs(e.timestamp))));
}

const startOfDay = (ms, addDays = 0) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + addDays).getTime();
};
const total = (items, key) => items.reduce((sum, item) => sum + item[key], 0);

// Above this the gauge hardly moves: the car can do 150 km between 100% and 95%.
const GAUGE_STUCK_ABOVE = 95;

// Distance and fuel used between refuels, from gauge readings in time order. The
// gauge often drops between trips, so those drops count too.
function fuelUse(readings) {
  const used = { km: 0, pct: 0, filledAtKm: null };
  let last = null;
  for (const now of readings) {
    if (last && now.level !== null) {
      const rise = now.level - last.level;
      // Small rises are the gauge wobbling; a large one is a refuel. Where in the trip
      // it happened is unknown, so take the start, which keeps the range on the low side.
      if (rise >= 4) used.filledAtKm = now.level >= 99 ? last.odometer : null;
      else if (Math.max(now.level, last.level) <= GAUGE_STUCK_ABOVE) {
        const byOdometer = now.odometer !== null && last.odometer !== null && now.odometer >= last.odometer;
        used.km += byOdometer ? now.odometer - last.odometer : now.km;
        used.pct -= rise;
      }
    }
    last = now.level === null ? null : now;
  }
  return used;
}

// km/l, or null when there is too little driving to tell.
function economyOf({ km, pct }) {
  const litres = pct * litresPerPercent();
  const economy = km >= 50 && litres >= 2.5 ? km / litres : null;
  return economy >= 5 && economy <= 35 ? economy : null; // outside this the readings are wrong
}

// Everything the widgets show about trips, small enough to keep for later.
function mapTrips(reply, esim, now, car) {
  const trips = [];
  for (const t of Array.isArray(reply.trips) ? reply.trips : []) {
    const start = isObject(t) ? toMs(t.startTime) : null;
    const at = isObject(t) ? toMs(t.endTime) : null;
    if (start === null || at === null) continue;
    const reading = (key) => (isObject(t[key]) ? number(t[key].value) : null);
    const sent = number(t.distance); // kilometres from eSIM cars, metres from dongles
    const odometer = [reading("startOdometer") || null, reading("endOdometer") || null];
    const driven = odometer.includes(null) ? 0 : odometer[1] - odometer[0];
    // The odometer counts whole kilometres, so very short trips still need the sent distance.
    const km = driven > 0 ? driven : sent ? (esim ? sent : sent / 1000) : 0;
    const fuel = [reading("startFuelLevel"), reading("endFuelLevel")];
    trips.push({
      start,
      at,
      km,
      minutes: Math.round((at - start) / 60000),
      score: number(t.driverScore),
      topKmh: number(t.maxSpeed),
      averageKmh: number(t.speed),
      gauge: [
        { level: fuel[0], odometer: odometer[0], km: 0 },
        { level: fuel[1], odometer: odometer[1], km },
      ],
      fuelDrop: fuel.includes(null) ? null : fuel[0] - fuel[1],
      parked: spot(t.endLocation, at),
    });
  }
  const last = newest(trips);
  const between = (from, to) => trips.filter((t) => t.at > now - from * DAY_MS && t.at <= now - to * DAY_MS);
  const week = between(7, 0);
  const before = between(14, 7);

  const days = {};
  for (const t of trips) days[startOfDay(t.at)] = (days[startOfDay(t.at)] || 0) + t.km;

  const gauge = [...trips].sort((a, b) => a.at - b.at).flatMap((t) => t.gauge);
  // Trips are listed some time after they end, so the live reading can be newer.
  const newer = last && car.at >= last.at && car.odometerKm && last.gauge[1].odometer;
  if (newer) gauge.push({ level: car.fuelPct, odometer: car.odometerKm, km: 0 });
  const used = fuelUse(gauge); // four weeks, because a single week swings too much

  const scored = week.filter((t) => t.score !== null && t.km > 0);
  const { parked = null, gauge: _, ...lastTrip } = last || {};
  return {
    parked,
    lastTrip: last && lastTrip,
    days,
    weekKm: trips.length ? total(week, "km") : null,
    weekTrips: week.length,
    weekChange: total(before, "km") >= 5 ? total(week, "km") / total(before, "km") - 1 : null,
    weekScore: scored.length ? scored.reduce((sum, t) => sum + t.score * t.km, 0) / total(scored, "km") : null,
    used: { km: used.km, pct: used.pct }, // km/l is worked out when drawing, once the car is known
    filledAtKm: used.filledAtKm,
  };
}
// ---------------------------------------------------------------- cars and colours

// Every paint sold in India, with words that identify it. Order matters:
// "Carbon Steel Grey" must not be read as "Steel Grey".
const PAINTS = [
  ["Carbon Steel Matte", /matte?\b/],
  ["Carbon Steel", /carbon/],
  ["Candy White", /white/],
  ["Arctic Silver", /arctic/],
  ["Brilliant Silver", /silver/],
  ["Steel Grey", /steel|gr[ae]y/],
  ["Cherry Red", /cherry/],
  ["Tornado Red", /red\b/],
  ["Honey Orange", /orange/],
  ["Crystal Blue", /crystal/],
  ["Lava Blue", /blue/],
  ["Olive Gold", /olive|gold/],
  ["Shimla Green", /green/],
  ["Cappuccino Beige", /cappuccino|beige/],
  ["Deep Black", /black/],
];
// shapes: what each was sold in, all in one colour and with a black roof. A car that has
// had no facelift has only the old shape.
// faceliftYear: the first model year taken to be a facelift when nothing else tells.
// scale: length next to the Kushaq, so cars are drawn to the same scale where there is room.
const CARS = {
  kushaq: {
    name: "Kushaq",
    pictures: "cars/kushaq", // folder next to this script
    tankLitres: 50,
    litresPerPercent: 0.4, // the gauge reads 100% well before the tank is full, so not 0.5
    scale: 1,
    faceliftYear: 2026,
    shapes: {
      old: {
        paints: ["Brilliant Silver", "Candy White", "Carbon Steel", "Carbon Steel Matte", "Deep Black", "Honey Orange", "Lava Blue", "Tornado Red"],
        blackRoof: ["Brilliant Silver", "Candy White", "Lava Blue", "Tornado Red"],
      },
      facelift: {
        paints: ["Brilliant Silver", "Candy White", "Carbon Steel", "Cherry Red", "Deep Black", "Lava Blue", "Shimla Green", "Steel Grey"],
        blackRoof: ["Brilliant Silver", "Candy White", "Cherry Red", "Shimla Green", "Steel Grey"],
      },
    },
  },
  slavia: {
    name: "Slavia",
    pictures: "cars/slavia",
    tankLitres: 45,
    litresPerPercent: 0.36, // not measured: the Kushaq's figure for a smaller tank
    scale: 1.07,
    faceliftYear: 2027, // on sale from October 2026, so most 2026 cars have the old shape
    shapes: {
      old: {
        paints: ["Brilliant Silver", "Candy White", "Carbon Steel", "Carbon Steel Matte", "Cherry Red", "Crystal Blue", "Deep Black", "Lava Blue", "Shimla Green", "Steel Grey", "Tornado Red"],
        blackRoof: ["Brilliant Silver", "Candy White", "Cherry Red", "Crystal Blue", "Lava Blue", "Shimla Green", "Steel Grey", "Tornado Red"],
      },
      facelift: {
        paints: ["Arctic Silver", "Brilliant Silver", "Candy White", "Cappuccino Beige", "Carbon Steel", "Cherry Red", "Deep Black", "Lava Blue", "Shimla Green", "Steel Grey"],
        blackRoof: ["Brilliant Silver", "Candy White", "Cappuccino Beige", "Cherry Red", "Shimla Green", "Steel Grey"],
      },
    },
  },
  kylaq: {
    name: "Kylaq",
    pictures: "cars/kylaq",
    tankLitres: 45,
    litresPerPercent: 0.36, // not measured: the Kushaq's figure for a smaller tank
    scale: 0.95,
    shapes: {
      old: {
        paints: ["Brilliant Silver", "Candy White", "Carbon Steel", "Cherry Red", "Deep Black", "Lava Blue", "Olive Gold", "Tornado Red"],
        blackRoof: ["Brilliant Silver", "Candy White", "Cappuccino Beige", "Cherry Red", "Steel Grey"],
      },
    },
  },
};

let myCar = CARS.kushaq; // set by useCar for the widget being drawn
const carName = () => SETTINGS.name || myCar.name;
const tankLitres = () => SETTINGS.tankLitres || myCar.tankLitres;
const litresPerPercent = () => SETTINGS.litresPerPercent || myCar.litresPerPercent;

// "SLAVIA 1.0 TSI" -> "slavia"
const carNamed = (words) => Object.keys(CARS).find((key) => String(words || "").toLowerCase().includes(key)) || null;

// A car named in the widget's Parameter wins, then what was picked in the app, then the account.
function useCar(parameter) {
  const saved = load(STORE.paint) || {};
  const key = carNamed(parameter) || saved.car || (load(STORE.session) || {}).model || saved.model;
  myCar = CARS[key] || CARS.kushaq;
}

const shapesFor = ({ name, blackRoof }) => Object.keys(myCar.shapes).filter((shape) => myCar.shapes[shape][blackRoof ? "blackRoof" : "paints"].includes(name));
const needsBlackRoof = (name) => !shapesFor({ name }).length && shapesFor({ name, blackRoof: true }).length > 0;
const paintLabel = (paint) => paint.name + (paint.blackRoof ? " with black roof" : "");
function paintFile({ name, blackRoof, facelift }) {
  return `${facelift ? "2026-" : ""}${name}${blackRoof ? "-black-roof" : ""}.png`.toLowerCase().replace(/ /g, "-");
}

// The tenth character of a VIN is the model year: P is 2023, T is 2026.
function yearFromVin(vin) {
  const index = "ABCDEFGHJKLMNPRSTVWXY".indexOf(String(vin || "")[9] || "?");
  return index === -1 ? null : 2010 + index;
}
// "Tornado Red With Carbon Steel Painted Roof" -> { name: "Tornado Red", blackRoof: true }
function paintFrom(description) {
  const words = String(description || "").toLowerCase().replace(/[-_]/g, " ").replace(/\b(pre ?)?facelift\b/g, " ");
  const twoTone = /\broof\b|dual ?tone|two ?tone|\//.test(words);
  const parts = words.replace(/(black|carbon steel)( painted)? roof|(dual|two) ?tone/g, " ").split(/\bwith\b|[/+,]/);
  for (const part of parts) {
    const match = PAINTS.find(([, pattern]) => pattern.test(part));
    if (!match) continue;
    const [name] = match;
    return { name, blackRoof: needsBlackRoof(name) || (twoTone && shapesFor({ name, blackRoof: true }).length > 0) };
  }
  return null;
}

// Every text in a car record under a field whose name matches, whatever the service calls it.
function textsUnder(record, pattern) {
  const found = [];
  const search = (value, inside) => {
    if (inside && text(value)) found.push(text(value));
    if (value === null || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) search(child, inside || pattern.test(key));
  };
  search(record, false);
  return found;
}

function colourIn(record) {
  const found = textsUnder(record, /colou?r|paint/i);
  return found.find(paintFrom) || found[0] || null;
}

const carIn = (record) => textsUnder(record, /model|variant|name/i).map(carNamed).find(Boolean) || null;

// Asks the car service first, then the Skoda account if signed in that way.
// Saves what it finds. Returns false when nothing could be reached.
async function lookUpPaint(s) {
  const records = [];
  const attempt = async (request) => {
    try {
      const record = await request();
      if (isObject(record)) records.push(record);
    } catch (e) {
      // The colour is optional; the other source may still have it.
    }
  };
  if (s.route !== "esim") {
    await attempt(async () => {
      const reply = await http("List cars", `${DONGLE_HOST}/api/inventory/v1/cars/user-mapped`, { token: s.carToken });
      return (reply.list || reply.cars || []).find((c) => isObject(c) && text(c.vin) === s.vin);
    });
  }
  await attempt(async () => first((await http("Find car", `${hostFor(s)}/api/v1/car?vin=${encodeURIComponent(s.vin)}`, { token: s.carToken })).cars));
  if (!(records.some(colourIn) && records.some(carIn)) && s.keys && s.userId) {
    await attempt(async () => {
      const car = (await listVehicles(s)).find((v) => v.vin === s.vin);
      const colour = car && colourIn(car.record);
      return car && { model: car.model, colour: colour && (DES.isHex(colour) ? DES.decrypt(colour, s.keys.data) : colour) };
    });
  }
  if (records.length === 0) return false;
  const reported = records.map(colourIn).find(Boolean) || null;
  const year = records.map((r) => number(String(findValue(r, "modelYear") || "").slice(0, 4))).find((y) => y > 2000) || null;
  const model = records.map(carIn).find(Boolean) || null;
  save(STORE.paint, { ...load(STORE.paint), reported, year, model, at: Date.now() });
  return true;
}

// The paint and shape to draw. Words in a widget's Parameter win, then what was
// picked in the app, then what the account reports, then silver.
function carLook(parameter) {
  const phrase = String(parameter || "").toLowerCase().replace(/[-_\s]+/g, " ");
  const saved = load(STORE.paint) || {};
  const named = PAINTS.some(([name]) => phrase.includes(name.toLowerCase())) ? paintFrom(phrase) : null;
  const sold = (paint) => paint && shapesFor(paint).length > 0;
  const paint = [named, paintFrom(saved.picked), paintFrom(saved.reported)].find(sold) || { name: "Brilliant Silver", blackRoof: false };
  const asked = /\bpre ?facelift\b/.test(phrase) ? "old" : /\bfacelift\b/.test(phrase) ? "facelift" : null;
  return { ...paint, facelift: shapeOf(paint, asked ? { ...saved, shape: asked } : saved) === "facelift" };
}

// A paint sold in one shape decides it; otherwise the owner's choice, then the model year.
function shapeOf(paint, { shape, year }) {
  const sold = shapesFor(paint);
  if (sold.length === 1) return sold[0];
  return shape || ((year || yearFromVin((load(STORE.session) || {}).vin)) >= myCar.faceliftYear ? "facelift" : "old");
}

// Returns { car, note, error }. Falls back to the last good reading when a refresh fails.
async function refresh(s) {
  const last = load(STORE.last);
  try {
    const car = await readCar(s);
    if (!car.parked && last) car.parked = last.parked;
    save(STORE.last, car);
    const paint = load(STORE.paint) || {};
    const carUnknown = !s.model && paint.model === undefined; // signed in before the script knew several cars
    if (carUnknown || (!paint.picked && !(paint.at > Date.now() - 30 * DAY_MS))) await lookUpPaint(s);
    return { car, note: null };
  } catch (e) {
    const note = e.kind === "auth" ? "Sign in again" : e.kind === "network" ? "Offline" : "Not updated";
    return { car: last, note, error: e };
  }
}

// ---------------------------------------------------------------- widget

const SHADES = {
  light: { top: "#ffffff", bottom: "#e6ebe8", main: "#14201a", dim: "#5b6a62", accent: "#29701a", warn: "#a34f00", bad: "#c4281e", track: ["#14201a", 0.14], second: "#1766b3", third: "#a34f00" },
  dark: { top: "#17231d", bottom: "#0c1210", main: "#ffffff", dim: "#9fb0a7", accent: "#5cbf3d", warn: "#ff9f0a", bad: "#ff6961", track: ["#ffffff", 0.16], second: "#4aa8ff", third: "#ffb340" },
  // Dark backgrounds below are what shows where iOS cannot make the widget see-through.
  transparent: { top: "#17231d", bottom: "#0c1210", main: "#ffffff", dim: ["#ffffff", 0.85], accent: "#a6ec8b", warn: "#ffc55c", bad: "#ffa39c", track: ["#ffffff", 0.35], second: "#9fd2ff", third: "#ffd28a" },
  clear: { top: "#17231d", bottom: "#0c1210", main: "#ffffff", dim: ["#ffffff", 0.7], accent: "#ffffff", warn: "#ffffff", bad: "#ffffff", track: ["#ffffff", 0.25], second: ["#ffffff", 0.8], third: ["#ffffff", 0.6] },
};
const THEMES = ["auto", "light", "dark", "transparent", "clear"];

function lookFor(theme) {
  const shade = (from, name, alpha) => {
    const [hex, usual] = [SHADES[from][name]].flat();
    return new Color(hex, alpha || usual || 1);
  };
  const color = (name, alpha) =>
    theme === "auto" ? Color.dynamic(shade("light", name, alpha), shade("dark", name, alpha)) : shade(theme, name, alpha);
  const look = {};
  for (const name of Object.keys(SHADES.dark)) look[name] = color(name);
  look.heat = [0.35, 0.65, 1].map((alpha) => color("accent", alpha));
  look.theme = theme;
  return look;
}

let look = lookFor("auto"); // set by carWidget for the widget being drawn

// Smallest space inside the widget's padding. iOS sizes widgets by screen width
// and enlarges them when Home Screen icons are large, which scripts cannot
// detect, so anything that must reach the edges has to stretch instead.
function innerWidth(small) {
  const screen = Device.screenSize().width;
  if (screen >= 428) return small ? 138 : 332;
  if (screen >= 390) return small ? 126 : 306;
  return small ? 116 : 289;
}

// Height left under the title line of a small or medium widget.
function bodyHeight() {
  const screen = Device.screenSize().width;
  return screen >= 428 ? 118 : screen >= 390 ? 106 : 96;
}
function clock(ms) {
  if (!ms) return "—";
  const d = new Date(ms);
  const two = (n) => String(n).padStart(2, "0");
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  if (d.toDateString() === new Date().toDateString()) return time;
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
  return `${d.getDate()} ${month} ${time}`;
}

function kilometres(n) {
  return `${Math.round(n).toLocaleString("en-IN")} km`;
}

function rangeKm(car) {
  const kmPerLitre = (SETTINGS.useTripEconomy && car.economy) || SETTINGS.kmPerLitre;
  let litres = Math.min(car.fuelPct * litresPerPercent(), tankLitres());
  // While the gauge is stuck, count down from a full tank by the odometer instead.
  if (car.fuelPct > GAUGE_STUCK_ABOVE && known(car.filledAtKm) && known(car.odometerKm)) {
    const burnt = Math.max(0, car.odometerKm - car.filledAtKm) / kmPerLitre;
    litres = Math.max(tankLitres() - burnt, GAUGE_STUCK_ABOVE * litresPerPercent());
  }
  return Math.round((litres * kmPerLitre) / 5) * 5;
}

function put(parent, string, size, color, weight = "regular") {
  const t = parent.addText(string);
  if (weight === "bold") t.font = Font.boldRoundedSystemFont(size);
  else if (weight === "semibold") t.font = Font.semiboldSystemFont(size);
  else t.font = Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  if (look.theme === "transparent") {
    t.shadowColor = new Color("#000000", 0.6);
    t.shadowRadius = 3;
  }
  return t;
}

function blankWidget() {
  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [look.top, look.bottom];
  g.locations = [0, 1];
  w.backgroundGradient = g;
  if (look.theme === "transparent") w.backgroundStyle = "transparent";
  w.setPadding(14, 16, 14, 16);
  return w;
}

function messageWidget(title, detail) {
  const w = blankWidget();
  put(w, title, 15, look.main, "semibold");
  w.addSpacer(4);
  put(w, detail, 12, look.dim).lineLimit = 4;
  return w;
}

async function loadPicture(theme, paint) {
  // iOS removes colour in its Clear look, so one picture does for every paint.
  const files =
    theme === "clear"
      ? [paint.facelift && "2026-clear.png", "clear.png"] // white, with shading stored as transparency
      : [paintFile(paint), paintFile({ ...paint, blackRoof: false }), "brilliant-silver.png"];
  for (const file of files.filter(Boolean)) {
    const picture = await readPicture(file);
    if (picture) return picture;
  }
  return null;
}

async function readPicture(name) {
  for (const open of [() => FileManager.iCloud(), () => FileManager.local()]) {
    try {
      const files = open();
      const path = files.joinPath(files.joinPath(files.documentsDirectory(), myCar.pictures), name);
      if (!files.fileExists(path)) continue;
      if (!files.isFileDownloaded(path)) await files.downloadFileFromiCloud(path);
      return files.readImage(path);
    } catch (e) {
      // iCloud Drive can be switched off; try the next place.
    }
  }
  return null;
}

// What the designs show, already worded. Warnings carry a symbol as well as a
// colour because iOS removes colour in its Clear and Tinted looks.
function describe(car) {
  // "Engine on" from an old update says nothing about now.
  const driving = car.engineOn && Date.now() - car.at < 15 * 60000;
  const parked = driving || !car.parked || (car.engineOn && car.parked.at < car.at) ? null : car.parked;
  const lowFuel = car.fuelPct !== null && car.fuelPct <= SETTINGS.lowFuelPct;
  const lowBattery = !car.engineOn && car.batteryV !== null && car.batteryV < SETTINGS.lowBatteryV;
  return {
    fuelPct: car.fuelPct,
    fuel: car.fuelPct === null ? "—" : `${lowFuel ? "⚠︎ " : ""}${Math.round(car.fuelPct)}%`,
    fuelColor: lowFuel ? look.warn : look.main,
    barColor: lowFuel ? look.warn : look.accent,
    range: car.fuelPct === null ? "—" : `~${rangeKm(car)} km`,
    rangeText: car.fuelPct === null ? "Range unknown" : `~${rangeKm(car)} km left (est.)`,
    odometer: car.odometerKm === null ? "—" : kilometres(car.odometerKm),
    // An odometer has no full mark, so its dial goes round once every 10,000 km.
    odometerShare: car.odometerKm === null ? null : (car.odometerKm % 10000) / 100,
    battery: car.batteryV === null ? "—" : `${lowBattery ? "⚠︎ " : ""}${car.batteryV.toFixed(1)} V`,
    batteryColor: lowBattery ? look.warn : look.main,
    parked: parked ? clock(parked.at) : "—",
    parkedAt: parked,
    driving,
    updated: `as of ${clock(car.at)}`,
  };
}

function addRow(parent, label, value, color = look.main) {
  const row = parent.addStack();
  row.centerAlignContent();
  put(row, label, 12, look.dim);
  row.addSpacer();
  put(row, value, 13, color, "semibold");
}

function addMetric(column, label, value, color = look.main) {
  const line = (...text) => {
    const row = column.addStack();
    put(row, ...text);
    row.addSpacer();
  };
  line(label, 10, look.dim);
  line(value, 14, color, "bold");
}

function addMetricRow(parent, metrics, size) {
  const row = parent.addStack();
  metrics.forEach(([label, value, color = look.main], i) => {
    if (i > 0) row.addSpacer();
    const column = row.addStack();
    column.layoutVertically();
    put(column, label, 10, look.dim);
    put(column, value, size, color, "bold");
  });
}

// Columns of equal width, so several rows line up.
function addGridRow(parent, metrics) {
  const row = parent.addStack();
  for (const [label, value, color] of metrics) {
    const column = row.addStack();
    column.layoutVertically();
    addMetric(column, label, value, color);
  }
}

// Cars differ in shape, so the height always follows from the picture itself.
function addPicture(parent, picture, width) {
  parent.addImage(picture).imageSize = new Size(width, Math.round((width * picture.size.height) / picture.size.width));
}

// The widest this picture can be drawn within a width and a height.
const widthWithin = (picture, width, height) => Math.min(width, Math.round((height * picture.size.width) / picture.size.height));
const scaled = (width) => Math.round(width * myCar.scale);

// Fuel gauge across the full width, in stretching segments.
function addBar(parent, f, { segments = 20, height = 6 } = {}) {
  const row = parent.addStack();
  row.spacing = 2;
  const lit = f.fuelPct === null ? 0 : Math.max(1, Math.round((Math.min(f.fuelPct, 100) / 100) * segments));
  for (let i = 0; i < segments; i++) {
    const segment = row.addStack();
    segment.size = new Size(0, height);
    segment.cornerRadius = height / 2;
    segment.backgroundColor = i < lit ? f.barColor : look.track;
    segment.addSpacer();
  }
}

// Small battery-style gauge. A flexible spacer would always keep a few points
// for itself, so the empty part has an exact width.
function addPill(parent, f, width, height) {
  const track = parent.addStack();
  track.size = new Size(width, height);
  track.cornerRadius = height / 2;
  track.backgroundColor = look.track;
  const filled = f.fuelPct === null ? 0 : Math.max(height, Math.round((width * Math.min(f.fuelPct, 100)) / 100));
  if (filled > 0) {
    const fill = track.addStack();
    fill.size = new Size(filled, height);
    fill.cornerRadius = height / 2;
    fill.backgroundColor = f.barColor;
    fill.addSpacer(filled);
  }
  if (filled < width) track.addSpacer(width - filled);
}
function addRing(parent, f, diameter) {
  // Older Scriptable versions have no ring; the number alone still works.
  if (typeof parent.addProgress !== "function") return put(parent, f.fuel, 32, f.fuelColor, "bold");
  const ring = parent.addProgress(f.fuelPct === null ? 0 : f.fuelPct, {
    style: "circular",
    progressColor: f.barColor,
    trackColor: look.track,
    thickness: 8,
  });
  ring.size = new Size(diameter, diameter);
  put(ring, f.fuel, Math.round(diameter / 4), f.fuelColor, "bold");
}

// A column with a small ring around a symbol, and the value centred below it.
// Without a width the column takes the space that is left. `detail` is an optional
// smaller line: [text, color].
function addDial(parent, { icon, label, share, ring, value, color = look.main, detail }, { width, diameter, size }) {
  const column = parent.addStack();
  column.layoutVertically();
  if (width) column.size = new Size(width, 0);
  const gap = width ? (width - diameter) / 2 : null;
  const centred = (...text) => {
    const line = column.addStack();
    line.addSpacer();
    put(line, ...text);
    line.addSpacer();
  };
  const symbol = SFSymbol.named(icon);
  if (symbol && typeof column.addProgress === "function") {
    const line = column.addStack();
    line.addSpacer(gap);
    const dial = line.addProgress(known(share) ? Math.min(100, share) : 0, { style: "circular", progressColor: ring, trackColor: look.track, thickness: 5 });
    dial.size = new Size(diameter, diameter);
    line.addSpacer(gap);
    const points = Math.round(diameter * 0.4);
    symbol.applyFont(Font.systemFont(points));
    const image = dial.addImage(symbol.image);
    image.imageSize = new Size(points, points);
    image.tintColor = color;
    column.addSpacer(2);
  } else centred(label, 10, look.dim); // older Scriptable: no ring
  centred(value, size, color, "bold");
  if (detail) centred(detail[0], 10, detail[1]);
}

// Each design draws the space between the heading and the footer.
const DESIGNS = {
  // Fuel and odometer dials, either side of the car.
  classic(w, f, { small, picture, width }) {
    const fuel = { icon: "fuelpump.fill", label: "Fuel", share: f.fuelPct, ring: f.barColor, value: f.fuel, color: f.fuelColor };
    const odometer = { icon: "speedometer", label: "Odometer", share: f.odometerShare, ring: look.second, value: f.odometer };
    const diameter = bodyHeight() > 100 ? 44 : 40;
    const body = w.addStack();
    body.centerAlignContent();
    if (small) {
      addDial(body, fuel, { width: 48, diameter, size: 12 });
      addDial(body, odometer, { diameter, size: 12 });
      w.addSpacer(3);
      put(w, f.rangeText, 11, look.dim);
      return;
    }
    if (!picture) {
      addDial(body, fuel, { width: 60, diameter, size: 13 });
      addDial(body, odometer, { width: 84, diameter, size: 13 });
      body.addSpacer(12);
      const right = body.addStack();
      right.layoutVertically();
      right.spacing = 6;
      addRow(right, "Range (est.)", f.range);
      addRow(right, "Battery", f.battery, f.batteryColor);
      addRow(right, "Parked", f.parked);
      return;
    }
    const column = { width: 84, diameter, size: 13 };
    addDial(body, { ...fuel, detail: [f.rangeText.replace(" (est.)", ""), look.dim] }, column);
    body.addSpacer();
    addPicture(body, picture, width - 2 * column.width - 16);
    body.addSpacer();
    addDial(body, { ...odometer, detail: [`Battery ${f.battery}`, f.batteryColor === look.main ? look.dim : f.batteryColor] }, column);
  },

  // Large car with a fuel bar.
  showroom(w, f, options) {
    const { small, picture, width } = options;
    if (!picture) return DESIGNS.minimal(w, f, options);
    const roomy = bodyHeight() > 100;
    if (small) {
      addPicture(w, picture, roomy ? width : widthWithin(picture, width, 40));
      const line = w.addStack();
      line.centerAlignContent();
      put(line, f.fuel, 22, f.fuelColor, "bold");
      line.addSpacer();
      put(line, f.range, 12, look.dim);
      return;
    }
    const body = w.addStack();
    body.centerAlignContent();
    const left = body.addStack();
    left.layoutVertically();
    put(left, f.fuel, 34, f.fuelColor, "bold");
    put(left, f.rangeText, 12, look.dim);
    body.addSpacer();
    addPicture(body, picture, scaled(width * (roomy ? 0.54 : 0.49)));
    w.addSpacer(roomy ? 6 : 3);
    addBar(w, f);
  },

  // Fuel as a ring.
  ring(w, f, { small, picture, width }) {
    if (small) {
      const line = w.addStack();
      line.addSpacer();
      addRing(line, f, bodyHeight() - 44);
      line.addSpacer();
      w.addSpacer(3);
      const under = w.addStack();
      under.addSpacer();
      put(under, f.rangeText, 11, look.dim);
      under.addSpacer();
      return;
    }
    const height = bodyHeight();
    const diameter = height - 8;
    const body = w.addStack();
    body.centerAlignContent();
    addRing(body, f, diameter);
    body.addSpacer(16);
    const right = body.addStack();
    right.layoutVertically();
    if (!picture) {
      right.spacing = 10;
      addRow(right, "Range (est.)", f.range);
      addRow(right, "Odometer", f.odometer);
      addRow(right, "Battery", f.battery, f.batteryColor);
      return;
    }
    // As large as fits above the metrics, which need about 40 points, and between
    // the two spacers, which need 8 each.
    const carWidth = widthWithin(picture, width - diameter - 32, height - 40);
    const line = right.addStack();
    line.addSpacer();
    addPicture(line, picture, carWidth);
    line.addSpacer();
    right.addSpacer(6);
    addMetricRow(right, [["Range (est.)", f.range], ["Odometer", f.odometer], ["Battery", f.battery, f.batteryColor]], 13);
  },

  // Numbers only.
  minimal(w, f, { small, width }) {
    if (small) {
      put(w, f.fuel, bodyHeight() > 100 ? 36 : 29, f.fuelColor, "bold");
      w.addSpacer(2);
      addBar(w, f);
      w.addSpacer(6);
      put(w, f.rangeText, 12, look.dim);
      return;
    }
    const line = w.addStack();
    line.centerAlignContent();
    const roomy = bodyHeight() > 100;
    put(line, f.fuel, roomy ? 28 : 21, f.fuelColor, "bold");
    line.addSpacer();
    put(line, f.rangeText, 13, look.dim);
    addBar(w, f);
    w.addSpacer(roomy ? 6 : 3);
    addMetricRow(w, [["Odometer", f.odometer], ["Battery", f.battery, f.batteryColor], ["Parked", f.parked]]);
  },
};

const MAPS = {
  // These open the Google Maps app when it is installed, otherwise the browser.
  google: {
    show: (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
    directions: (place) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`,
    search: (words) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(words)}`,
  },
  apple: {
    show: (place) => `https://maps.apple.com/?ll=${place}&q=${encodeURIComponent(carName())}`,
    directions: (place) => `https://maps.apple.com/?daddr=${place}`,
    search: (words) => `https://maps.apple.com/?q=${encodeURIComponent(words)}`,
  },
};
const maps = MAPS[SETTINGS.mapsApp];
const placeOf = (parked) => `${parked.lat},${parked.lon}`;
// Shortcut tiles. iOS allows separate tap areas in medium and large widgets only.
function addShortcuts(w, f, labels) {
  const shortcuts = [
    f.parkedAt && { icon: "mappin.and.ellipse", label: "Find car", url: maps.show(placeOf(f.parkedAt)) },
    f.parkedAt && { icon: "arrow.triangle.turn.up.right.diamond.fill", label: "Directions", url: maps.directions(placeOf(f.parkedAt)) },
    { icon: "fuelpump.fill", label: "Fuel", url: maps.search("petrol pump") },
    { icon: "arrow.clockwise", label: "Refresh", refresh: true },
  ].filter(Boolean);
  const row = w.addStack();
  row.spacing = 8;
  for (const { icon, label, url, refresh: refreshes } of shortcuts) {
    const tile = row.addStack();
    tile.cornerRadius = 12; // no size: the spacers inside stretch it to fill the space left
    tile.backgroundColor = look.track;
    tile.layoutVertically();
    tile.addSpacer();
    const centred = (add) => {
      const line = tile.addStack();
      line.addSpacer();
      add(line);
      line.addSpacer();
    };
    const symbol = SFSymbol.named(icon);
    const points = labels ? 16 : 18;
    if (symbol) {
      centred((line) => {
        symbol.applyFont(Font.systemFont(points));
        const image = line.addImage(symbol.image);
        image.imageSize = new Size(points, points);
        image.tintColor = look.main;
      });
    }
    if (labels || !symbol) centred((line) => put(line, label, 10, look.dim));
    tile.addSpacer();
    if (url) tile.url = url;
    else if (refreshes && typeof tile.setAction === "function") tile.setAction(label, { id: "refresh" });
  }
}

// A panel of four equal columns, only as tall as its text.
function addFacts(w, car, f) {
  const trip = car.lastTrip;
  const number = (text) => text.replace(/ (km|km\/l)$/, "");
  const fine = bodyHeight() > 100 ? 10 : 9;
  const edge = bodyHeight() > 100 ? 5 : 4;
  const lines = Math.round((3 * fine + 4) * 1.2);
  const panel = w.addStack();
  panel.centerAlignContent();
  panel.backgroundColor = look.track;
  panel.cornerRadius = 12;
  panel.setPadding(edge, 0, edge, 0);
  [
    ["7 days", shortKm(car.weekKm), known(car.weekTrips) ? `${car.weekTrips} trips` : "—"],
    ["Last trip", shortKm(trip && trip.km), trip ? `${trip.minutes} min` : "—"],
    ["km/l", number(perLitre(car.economy)), known(car.weekScore) ? `Score ${Math.round(car.weekScore)}` : "—"],
    ["Odometer", number(f.odometer), f.battery, f.batteryColor],
  ].forEach(([label, value, detail, color = look.main], i) => {
    if (i > 0) {
      const divider = panel.addStack();
      divider.layoutVertically();
      divider.size = new Size(1, lines - 4);
      divider.backgroundColor = look.track;
      divider.addSpacer(lines - 4);
    }
    const column = panel.addStack();
    column.layoutVertically();
    const centred = (...text) => {
      const line = column.addStack();
      line.addSpacer();
      put(line, ...text);
      line.addSpacer();
    };
    centred(label, fine, look.dim);
    centred(value, fine + 4, look.main, "bold");
    centred(detail, fine, color === look.main ? look.dim : color);
  });
}
// Car, status and shortcuts, in the spirit of electric-car apps.
// `facts` swaps the medium widget's shortcuts for more data.
function modernWidget({ car, note, picture }, family, facts) {
  const w = blankWidget();
  const f = describe(car);
  const width = innerWidth(family === "small");
  const screen = Device.screenSize().width;
  const updated = [note, f.updated].filter(Boolean).join(" · ");
  const updatedColor = note ? look.warn : look.dim;
  const [status, statusColor] = car.checkEngine
    ? ["⚠︎ Check engine", look.bad]
    : f.driving
      ? ["Driving", look.accent]
      : f.parkedAt
        ? [`Parked ${f.parked}`, look.dim]
        : ["", look.dim];
  const spread = (parent, left, right) => {
    const line = parent.addStack();
    line.centerAlignContent();
    if (left) put(line, ...left);
    line.addSpacer();
    if (right) put(line, ...right);
  };

  if (family === "small") {
    spread(w, [carName(), 16, look.main, "semibold"], [f.fuel, 16, f.fuelColor, "bold"]);
    w.addSpacer(3);
    addBar(w, f, { segments: 10 });
    w.addSpacer();
    if (picture) {
      addPicture(w, picture, screen >= 390 ? width : widthWithin(picture, width, 40));
      w.addSpacer();
    }
    put(w, `${f.range} left (est.)`, 13, look.main, "semibold");
    put(w, note || !status ? updated : status, 11, note ? updatedColor : statusColor);
    return w;
  }

  if (family === "medium") {
    if (facts) {
      // Three equal gaps, above, between and below, share any spare height.
      w.setPadding(0, 16, 0, 16);
      w.addSpacer();
    }
    const carWidth = scaled(width * (screen >= 390 ? 0.57 : 0.5));
    const top = w.addStack();
    top.centerAlignContent();
    const left = top.addStack();
    left.layoutVertically();
    put(left, carName(), screen >= 390 ? 21 : 17, look.main, "semibold");
    left.addSpacer(2);
    const fuel = left.addStack();
    fuel.centerAlignContent();
    addPill(fuel, f, 30, 12);
    fuel.addSpacer(6);
    put(fuel, f.fuel, screen >= 390 ? 17 : 15, f.fuelColor, "bold");
    left.addSpacer(2);
    put(left, `${f.range} left`, 13, look.main);
    if (status) put(left, status, 12, statusColor);
    top.addSpacer();
    const right = top.addStack();
    right.layoutVertically();
    right.size = new Size(carWidth, 0);
    if (picture) addPicture(right, picture, carWidth);
    // Under the car, level with the parked time, unless it would only repeat it.
    const sameTime = !note && f.parkedAt && Math.abs(f.parkedAt.at - car.at) < 10 * 60000;
    if (!sameTime) spread(right, null, [updated, 9, updatedColor]);
    if (facts) {
      w.addSpacer();
      addFacts(w, car, f);
      w.addSpacer();
    } else {
      w.addSpacer(screen >= 390 ? 8 : 5);
      addShortcuts(w, f, false);
    }
    return w;
  }

  spread(w, [carName(), 22, look.main, "semibold"], [updated, 11, updatedColor]);
  if (status) put(w, status, 13, statusColor);
  w.addSpacer(8);
  if (picture) {
    // The other rows and their gaps need about 245 points.
    const height = (screen >= 428 ? 354 : screen >= 390 ? 326 : 296) - 245;
    const line = w.addStack();
    line.addSpacer();
    addPicture(line, picture, widthWithin(picture, Math.round(width * 0.92), height));
    line.addSpacer();
    w.addSpacer(8);
  }
  spread(w, [f.fuel, 26, f.fuelColor, "bold"], [f.rangeText, 13, look.dim]);
  addBar(w, f, { height: 8 });
  w.addSpacer(10);
  const trip = car.lastTrip;
  const km = shortKm;
  addGridRow(w, [["Odometer", f.odometer], ["Battery", f.battery, f.batteryColor], ["Last 7 days", km(car.weekKm)]]);
  w.addSpacer(6);
  addGridRow(w, [["Last trip", km(trip && trip.km)], ["Trip time", trip ? `${trip.minutes} min` : "—"], ["Driver score", trip && trip.score !== null ? `${Math.round(trip.score)}/100` : "—"]]);
  w.addSpacer(10);
  addShortcuts(w, f, true);
  return w;
}
// ---------------------------------------------------------------- data designs

const known = (v) => typeof v === "number";
const shortKm = (n) => (known(n) ? `${n < 10 && !Number.isInteger(n) ? n.toFixed(1) : Math.round(n)} km` : "—");
const outOf100 = (n) => (known(n) ? `${Math.round(n)}/100` : "—");
const perLitre = (n) => (known(n) ? `${n.toFixed(1)} km/l` : "—");
const hourMinute = (ms) => (ms ? clock(ms).split(" ").pop() : "—");
const change = (n) => (known(n) ? `${n < 0 ? "▼" : "▲"} ${Math.abs(Math.round(n * 100))}%` : null);
const drivenOn = (car, day) => (car.days && car.days[day]) || 0;

// The time today, otherwise just the date.
const briefly = (ms) => (ms && startOfDay(ms) !== startOfDay(Date.now()) ? clock(ms).split(" ").slice(0, 2).join(" ") : clock(ms));

// Title on the left; a warning, or how fresh the data is, on the right.
function addHeading(w, title, car, f, note, small) {
  const line = w.addStack();
  line.centerAlignContent();
  put(line, title, 14, look.accent, "semibold");
  line.addSpacer();
  const updated = small ? briefly(car.at) : f.updated;
  const [right, color] = car.checkEngine
    ? [small ? "⚠︎ Engine" : `⚠︎ Check engine · ${updated}`, look.bad]
    : [small ? note || updated : [note, updated].filter(Boolean).join(" · "), note ? look.warn : look.dim];
  put(line, right, 10, color);
}

function addEnds(parent, left, right, size = 12) {
  const line = parent.addStack();
  line.centerAlignContent();
  put(line, left, size, look.main, "semibold");
  line.addSpacer();
  if (right) put(line, right, size, look.dim);
}

// Distance for each of the last seven days. `compact` leaves out the numbers.
function addWeekChart(parent, car, height, compact) {
  const days = [-6, -5, -4, -3, -2, -1, 0].map((n) => startOfDay(Date.now(), n));
  const longest = Math.max(1, ...days.map((d) => drivenOn(car, d)));
  const row = parent.addStack();
  row.spacing = compact ? 4 : 6;
  days.forEach((day, i) => {
    const km = drivenOn(car, day);
    const today = i === 6;
    const column = row.addStack();
    column.layoutVertically();
    const centred = (string, color) => {
      const line = column.addStack();
      line.addSpacer();
      put(line, string, 9, color);
      line.addSpacer();
    };
    const bar = Math.max(3, Math.round((height * km) / longest));
    if (height > bar) column.addSpacer(height - bar);
    if (!compact) centred(String(Math.round(km)), today ? look.main : look.dim);
    const fill = column.addStack();
    fill.size = new Size(0, bar);
    fill.cornerRadius = 3;
    fill.backgroundColor = km === 0 ? look.track : today ? look.accent : look.heat[1];
    fill.addSpacer();
    column.addSpacer(2);
    const initial = "SMTWTFS"[new Date(day).getDay()];
    if (compact) put(column, initial, 9, today ? look.main : look.dim); // no room to centre
    else centred(initial, today ? look.main : look.dim);
  });
}

// Four weeks, Monday to Sunday; darker means further.
function addMonthMap(parent, car, cell) {
  const today = startOfDay(Date.now());
  const sinceMonday = (new Date(today).getDay() + 6) % 7;
  const longest = Math.max(1, ...Object.values(car.days || {}));
  const grid = parent.addStack();
  grid.layoutVertically();
  grid.spacing = 4;
  for (let week = 3; week >= 0; week--) {
    const row = grid.addStack();
    row.spacing = 4;
    for (let weekday = 0; weekday < 7; weekday++) {
      const day = startOfDay(today, weekday - sinceMonday - week * 7);
      const km = drivenOn(car, day);
      const square = row.addStack();
      square.size = new Size(cell, cell);
      square.cornerRadius = 4;
      square.addSpacer(cell);
      if (day <= today) square.backgroundColor = km === 0 ? look.track : look.heat[Math.min(2, Math.floor((3 * km) / longest))];
      if (day === today) {
        square.borderWidth = 1.5;
        square.borderColor = look.main;
      }
    }
  }
}

// Fuel outside, driver score in the middle, km/l inside.
function ringsOf(car, f) {
  return [
    { label: "Fuel", value: f.fuel, share: car.fuelPct, color: f.barColor },
    { label: "Driver score", value: outOf100(car.weekScore), share: car.weekScore, color: look.second },
    { label: "Economy", value: perLitre(car.economy), share: known(car.economy) ? (car.economy / SETTINGS.goodKmPerLitre) * 100 : null, color: look.third },
  ];
}

function addRings(parent, rings, diameter) {
  const thickness = Math.round(diameter / 11);
  let inside = parent;
  rings.forEach(({ share, color }, i) => {
    if (typeof inside.addProgress !== "function") return; // older Scriptable: the numbers still show
    const ring = inside.addProgress(known(share) ? Math.min(100, share) : 0, { style: "circular", progressColor: color, trackColor: look.track, thickness });
    const across = diameter - i * 2 * (thickness + 3);
    ring.size = new Size(across, across);
    inside = ring;
  });
}

function addTile(parent, label, value, detail) {
  const tile = parent.addStack();
  tile.layoutVertically();
  tile.backgroundColor = look.track;
  tile.cornerRadius = 12;
  const edge = bodyHeight() > 100 ? 5 : 3;
  tile.setPadding(edge, 8, edge, 8);
  put(tile, label, 10, look.dim);
  put(tile, value, 14, look.main, "bold");
  if (detail) put(tile, detail, 10, look.dim);
  tile.addStack().addSpacer(); // stretches the tile sideways without taking room from the text
  tile.addSpacer();
}

const fuelUsed = (trip) => (trip && known(trip.fuelDrop) && trip.fuelDrop > 0 ? `${(trip.fuelDrop * litresPerPercent()).toFixed(1)} L` : "—");
const tripDetail = (trip) => (trip ? `${trip.minutes} min · ${hourMinute(trip.at)}` : null);

const DATA_DESIGNS = {
  // Tiles with the most data in the least space.
  bento(w, car, f, { small, picture, note }) {
    w.setPadding(small ? 8 : 10, 10, small ? 8 : 10, 10);
    const trip = car.lastTrip;
    const row = w.addStack();
    row.spacing = 6;
    const main = row.addStack();
    main.layoutVertically();
    main.backgroundColor = look.track;
    main.cornerRadius = 12;
    main.setPadding(small ? 5 : 8, 10, small ? 5 : 8, 10);
    if (!small) main.size = new Size(124, 0);
    const head = main.addStack();
    head.centerAlignContent();
    put(head, f.fuel, 20, f.fuelColor, "bold");
    head.addSpacer();
    if (car.checkEngine) put(head, "⚠︎", 14, look.bad);
    addBar(main, f, { segments: 8 });
    main.addSpacer(2);
    put(main, `${f.range} left`, 12, look.main);
    if (!small) {
      main.addSpacer();
      if (picture) addPicture(main, picture, bodyHeight() > 100 ? 104 : 88);
      main.addSpacer(2);
    }
    put(main, [note, f.updated].filter(Boolean).join(" · "), 10, note ? look.warn : look.dim);

    const rows = small ? w : row.addStack();
    if (small) w.addSpacer(4);
    else {
      rows.layoutVertically();
      rows.spacing = 6;
    }
    const pair = (...tiles) => {
      const line = rows.addStack();
      line.spacing = 6;
      tiles.forEach((tile) => addTile(line, ...tile));
    };
    const roomy = bodyHeight() > 100;
    pair(["7 days", shortKm(car.weekKm), small ? roomy && `${car.weekTrips || 0} trips` : [`${car.weekTrips || 0} trips`, change(car.weekChange)].filter(Boolean).join(" · ")], ["Last trip", shortKm(trip && trip.km), small ? roomy && trip && `${trip.minutes} min` : tripDetail(trip)]);
    if (!small) pair(["Economy", perLitre(car.economy), `Score ${outOf100(car.weekScore)}`], ["Odometer", f.odometer, `Battery ${f.battery}`]);
  },

  // Daily distance as bars.
  week(w, car, f, { small, note }) {
    addHeading(w, small ? "7 days" : "Last 7 days", car, f, note, small);
    w.addSpacer(small ? 2 : 4);
    if (small) put(w, shortKm(car.weekKm), 22, look.main, "bold");
    else addEnds(w, shortKm(car.weekKm), [`${car.weekTrips || 0} trips`, change(car.weekChange) && `${change(car.weekChange)} on the week before`].filter(Boolean).join(" · "), 13);
    w.addSpacer();
    addWeekChart(w, car, bodyHeight() - (small ? 72 : 74), small);
    w.addSpacer();
    addEnds(w, f.fuel, small ? f.range : f.rangeText, 12);
  },

  // Three nested rings.
  activity(w, car, f, { small, note }) {
    const rings = ringsOf(car, f);
    addHeading(w, carName(), car, f, note, small);
    w.addSpacer();
    if (small) {
      const line = w.addStack();
      line.addSpacer();
      addRings(line, rings, bodyHeight() - 28);
      line.addSpacer();
      w.addSpacer();
      const values = w.addStack();
      [f.fuel, known(car.weekScore) ? String(Math.round(car.weekScore)) : "—", known(car.economy) ? car.economy.toFixed(1) : "—"].forEach((value, i) => {
        if (i > 0) values.addSpacer();
        put(values, value, 12, rings[i].color, "bold");
      });
      return;
    }
    const body = w.addStack();
    body.centerAlignContent();
    addRings(body, rings, bodyHeight() - 4);
    body.addSpacer(18);
    const legend = body.addStack();
    legend.layoutVertically();
    legend.spacing = 5;
    for (const { label, value, color } of rings) {
      const line = legend.addStack();
      line.centerAlignContent();
      put(line, "●", 9, color);
      line.addSpacer(6);
      put(line, label, 12, look.dim);
      line.addSpacer();
      put(line, value, 15, look.main, "bold");
    }
    addRow(legend, "Range", f.range);
    w.addSpacer();
  },

  // The last trip as a boarding pass.
  trip(w, car, f, { small, note }) {
    const trip = car.lastTrip;
    addHeading(w, small ? "Last trip" : `Last trip${trip ? ` · ${new Date(trip.at).toDateString().slice(0, 10)}` : ""}`, car, f, note, small);
    if (!trip) {
      w.addSpacer();
      put(w, "No trips in the last month", 13, look.main);
      w.addSpacer();
      addEnds(w, f.fuel, f.rangeText);
      return;
    }
    w.addSpacer();
    if (small) {
      put(w, shortKm(trip.km), 26, look.main, "bold");
      put(w, `${hourMinute(trip.start)} → ${hourMinute(trip.at)}`, 13, look.main);
      put(w, `${trip.minutes} min · ${outOf100(trip.score)}`, 12, look.dim);
      w.addSpacer();
      addEnds(w, f.fuel, f.range);
      return;
    }
    const route = w.addStack();
    route.centerAlignContent();
    put(route, hourMinute(trip.start), 18, look.main, "bold");
    route.addSpacer(8);
    put(route, "●", 8, look.accent);
    const dashes = () => {
      route.addSpacer(4);
      const line = route.addStack();
      line.spacing = 3;
      for (let i = 0; i < 5; i++) {
        const dash = line.addStack();
        dash.size = new Size(0, 2);
        dash.backgroundColor = look.heat[1];
        dash.addSpacer();
      }
      route.addSpacer(4);
    };
    dashes();
    put(route, `${trip.minutes} min`, 12, look.dim);
    dashes();
    put(route, "●", 8, look.accent);
    route.addSpacer(8);
    put(route, hourMinute(trip.at), 18, look.main, "bold");
    w.addSpacer(bodyHeight() > 100 ? null : 2);
    const speed = (n) => (known(n) ? `${Math.round(n)} km/h` : "—");
    addGridRow(w, [["Distance", shortKm(trip.km)], ["Average", speed(trip.averageKmh)], ["Top speed", speed(trip.topKmh)]]);
    w.addSpacer(bodyHeight() > 100 ? 3 : 1);
    addGridRow(w, [["Fuel used", fuelUsed(trip)], ["Driver score", outOf100(trip.score)], ["Fuel left", f.fuel, f.fuelColor]]);
  },

  // Four weeks as a heat map.
  month(w, car, f, { small, note }) {
    const four = Object.entries(car.days || {}).filter(([day]) => Number(day) > startOfDay(Date.now(), -28));
    const distance = four.reduce((sum, [, km]) => sum + km, 0);
    const longest = Math.max(0, ...four.map(([, km]) => km));
    addHeading(w, small ? "4 weeks" : "Last 4 weeks", car, f, note, small);
    w.addSpacer();
    if (small) {
      addMonthMap(w, car, bodyHeight() > 100 ? 14 : 13);
      w.addSpacer();
      addEnds(w, shortKm(distance), f.fuel);
      return;
    }
    const body = w.addStack();
    body.centerAlignContent();
    addMonthMap(body, car, 19);
    body.addSpacer(18);
    const facts = body.addStack();
    facts.layoutVertically();
    facts.spacing = bodyHeight() > 100 ? 3 : 1;
    addRow(facts, "Total", shortKm(distance));
    addRow(facts, "Days driven", String(four.filter(([, km]) => km > 0).length));
    addRow(facts, "Longest day", shortKm(longest));
    addRow(facts, "Economy", perLitre(car.economy));
    addRow(facts, "Fuel", f.fuel, f.fuelColor);
    w.addSpacer();
  },
};

// Large version of the data designs: a bit of everything.
function addDashboard(w, car, f, { picture, width, note }) {
  addHeading(w, carName(), car, f, note);
  w.addSpacer(4);
  const top = w.addStack();
  top.centerAlignContent();
  const fuel = top.addStack();
  fuel.layoutVertically();
  put(fuel, f.fuel, 28, f.fuelColor, "bold");
  put(fuel, `${f.range} left`, 13, look.main);
  if (f.parkedAt) put(fuel, `Parked ${f.parked}`, 11, look.dim);
  top.addSpacer();
  if (picture) addPicture(top, picture, scaled(width * 0.5));
  w.addSpacer(6);
  addBar(w, f, { height: 7 });
  w.addSpacer();
  addEnds(w, `${shortKm(car.weekKm)} in 7 days`, [`${car.weekTrips || 0} trips`, change(car.weekChange)].filter(Boolean).join(" · "));
  addWeekChart(w, car, bodyHeight() - 76);
  w.addSpacer();
  const bottom = w.addStack();
  bottom.centerAlignContent();
  addMonthMap(bottom, car, 17);
  bottom.addSpacer(16);
  const facts = bottom.addStack();
  facts.layoutVertically();
  facts.spacing = 4;
  addRow(facts, "Last trip", shortKm(car.lastTrip && car.lastTrip.km));
  addRow(facts, "Score", outOf100(car.weekScore));
  addRow(facts, "Economy", perLitre(car.economy));
  addRow(facts, "Odometer", f.odometer);
  addRow(facts, "Battery", f.battery, f.batteryColor);
}

function dataWidget({ car, note, picture }, family, design) {
  const w = blankWidget();
  const small = family === "small";
  const options = { small, picture, note, width: innerWidth(small) };
  if (family === "large") addDashboard(w, car, describe(car), options);
  else DATA_DESIGNS[design](w, car, describe(car), options);
  return w;
}

// iOS draws these in its own single colour.
function lockScreenWidget({ car, note }, family) {
  look = lookFor("clear");
  const w = new ListWidget();
  const f = describe(car);
  if (family === "accessoryInline") {
    w.addText(`${f.fuel} · ${f.range}`);
  } else if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const line = w.addStack();
    line.addSpacer();
    addRing(line, f, 56);
    line.addSpacer();
  } else {
    const line = w.addStack();
    put(line, carName(), 14, look.main, "semibold");
    line.addSpacer();
    put(line, f.fuel, 14, look.main, "bold");
    w.addSpacer(3);
    addBar(w, f, { segments: 10, height: 5 });
    w.addSpacer(3);
    put(w, `${f.range} left (est.)`, 12, look.main);
    put(w, note || (f.parkedAt ? `Parked ${f.parked}` : f.updated), 11, look.dim);
  }
  return w;
}

function carWidget(result, family, style) {
  const w = layOut(result, family, style);
  const { parkedAt } = describe(result.car);
  // Without a URL, tapping opens this script, which is what a lost sign-in needs.
  if (result.note === "Sign in again") return w;
  if (style.tap === "app") w.url = `shortcuts://run-shortcut?name=${encodeURIComponent(SETTINGS.shortcut)}`;
  else if (parkedAt) w.url = maps.show(placeOf(parkedAt));
  return w;
}

function layOut({ car, note, picture }, family, { design, theme }) {
  look = lookFor(theme);
  if (family.startsWith("accessory")) return lockScreenWidget({ car, note }, family);
  if (DATA_DESIGNS[design]) return dataWidget({ car, note, picture }, family, design);
  if (design.startsWith("modern") || family === "large") return modernWidget({ car, note, picture }, family, design === "modern2");

  const w = blankWidget();
  const small = family === "small";
  const f = describe(car);
  const hasStatus = car.checkEngine || f.driving;
  const footerColor = note ? look.warn : look.dim;
  // The medium ring puts the times beside the title so the ring and car can be larger.
  const timesOnTop = design === "ring" && !small;

  const head = w.addStack();
  head.centerAlignContent();
  put(head, carName(), 14, look.accent, "semibold");
  head.addSpacer();
  if (car.checkEngine) put(head, small ? "⚠︎ Engine" : "⚠︎ Check engine", 12, look.bad, "semibold");
  else if (f.driving) put(head, "Driving", 12, look.accent, "semibold");
  if (timesOnTop) {
    if (hasStatus) head.addSpacer(8);
    const parked = hasStatus || note || f.parked === "—" ? null : `Parked ${f.parked}`;
    put(head, [note, parked, f.updated].filter(Boolean).join(" · "), 11, footerColor);
  }
  w.addSpacer();

  DESIGNS[design](w, f, { small, picture, width: innerWidth(small) });
  w.addSpacer();

  if (!timesOnTop) {
    // Facts the design itself has no room for go in the footer.
    const extras = [];
    if (!small && picture && design === "showroom") extras.push(f.odometer, f.battery);
    if (!small && picture && design !== "minimal" && f.parked !== "—") extras.push(`Parked ${f.parked}`);
    put(w, [note, ...extras, f.updated].filter(Boolean).join(" · "), 11, footerColor);
  }

  return w;
}

const DESIGN_NAMES = ["modern", "modern2", ...Object.keys(DESIGNS), ...Object.keys(DATA_DESIGNS)];

// Words in the widget's Parameter win over the design saved in the app.
function styleFrom(parameter) {
  const words = String(parameter || "").toLowerCase().replace(/modern\s*v?2/, "modern2").split(/[\s,]+/);
  const saved = load(STORE.style) || {};
  const pick = (names, ...rest) => names.find((n) => words.includes(n)) || rest.find((n) => names.includes(n));
  return {
    parameter,
    design: pick(DESIGN_NAMES, saved.design, SETTINGS.design),
    theme: pick(THEMES, saved.theme, SETTINGS.theme),
    tap: words.includes("maps") ? "maps" : SETTINGS.tap,
    demo: words.includes("demo"),
  };
}
function sampleCar() {
  const now = Date.now();
  return {
    car: {
      at: now - 12 * 60000,
      engineOn: false,
      fuelPct: 62,
      odometerKm: 28416,
      batteryV: 12.6,
      checkEngine: false,
      parked: { lat: 18.922, lon: 72.8347, at: now - 95 * 60000 },
      lastTrip: { start: now - 129 * 60000, at: now - 95 * 60000, km: 12.4, minutes: 34, score: 86, topKmh: 78, averageKmh: 22, fuelDrop: 2 },
      days: Object.fromEntries([12, 31, 24, 0, 58, 41, 18, 22, 9, 0, 36, 27, 64, 0, 15, 28, 33, 19, 0, 82, 47, 11, 26, 0, 30, 21, 44, 12].map((km, i) => [startOfDay(now, -i), km])),
      weekKm: 184,
      weekTrips: 11,
      weekChange: 0.12,
      weekScore: 84,
      economy: 14.2,
    },
    note: null,
  };
}

// ---------------------------------------------------------------- sign-in screens

// Returns the digits typed and which button was pressed (0 is Continue).
async function ask(title, message, placeholder, otherButtons = []) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addTextField(placeholder, "").setNumberPadKeyboard();
  a.addAction("Continue");
  otherButtons.forEach((b) => a.addAction(b));
  a.addCancelAction("Cancel");
  const button = await a.presentAlert();
  if (button === -1) throw new CarError("cancelled", "Cancelled");
  return { digits: a.textFieldValue(0).replace(/\D/g, ""), button };
}

async function tell(title, message) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addAction("OK");
  await a.presentAlert();
}

async function choose(title, options) {
  const a = new Alert();
  a.title = title;
  options.forEach((o) => a.addAction(o));
  a.addCancelAction("Cancel");
  return a.presentSheet();
}

// Asks for an SMS code until it is accepted. Retyping a wrong code sends no SMS.
// Returns false if the user picks `otherWay` instead.
async function askCode({ title, message, check, resend, otherWay }) {
  let tries = 3;
  let resends = 2;
  for (;;) {
    const buttons = [];
    if (resends > 0) buttons.push("Send again");
    if (otherWay) buttons.push(otherWay);
    const { digits, button } = await ask(title, message, "Code", buttons);
    const pressed = button === 0 ? null : buttons[button - 1];
    if (pressed && pressed === otherWay) return false;
    try {
      if (pressed) {
        resends--;
        await resend();
        message = "Requested again. It can take a minute or two.";
      } else {
        await check(digits);
        return true;
      }
    } catch (e) {
      if (e.kind !== "rejected" || (!pressed && --tries === 0)) throw e;
      message = `${e.message}.`;
    }
  }
}

async function pickCar(cars) {
  if (cars.length === 0) throw new CarError("rejected", "No car found on this account");
  if (cars.length === 1) return cars[0];
  const index = await choose("Which car?", cars.map((c) => `${c.model} (…${c.vin.slice(-4)})`));
  if (index === -1) throw new CarError("cancelled", "Cancelled");
  return cars[index];
}

// Signs in with the dongle service directly, using its own SMS code.
async function signInToDongleService(s) {
  let sessionId;
  const send = async () => {
    const reply = await http("Car code", `${DONGLE_HOST}/api/identity/v1/auth/users/end-user/otp`, {
      method: "POST",
      timeout: 60,
      body: { countryCode: "+91", phoneNumber: s.mobile },
    });
    sessionId = findText(reply, "sessionId");
    if (!sessionId) throw new CarError("rejected", text(reply.message) || "Car code: could not be sent");
  };
  await send();
  await askCode({
    title: "Car service code",
    message: "Enter the code from the car service. It is a different SMS and can take a minute or two.",
    resend: send,
    check: async (password) => {
      const login = await http("Car code", `${DONGLE_HOST}/api/identity/v1/auth/users/end-user/login`, {
        method: "POST",
        body: { loginType: 0, username: "mobile", sessionId, password },
      });
      const { access, refresh: renewal } = tokensFrom(login);
      if (!access) throw new CarError("rejected", text(login.message) || "That code was not accepted");
      Object.assign(s, { carToken: access, refreshToken: renewal, route: "dongle-code", carId: null });
    },
  });

  if (!s.vin) {
    const reply = await http("List cars", `${DONGLE_HOST}/api/inventory/v1/cars/user-mapped`, { token: s.carToken });
    const cars = (reply.list || reply.cars || []).filter((c) => isObject(c) && text(c.vin));
    const car = await pickCar(cars.map((c) => ({ vin: text(c.vin), model: text(c.model) || "Car", id: text(c.carId) || text(c._id) || text(c.id) })));
    s.vin = car.vin;
    s.model = carNamed(car.model);
    s.carId = car.id;
  }
  await connectCar(s);
}

// Signs in with the Skoda account. Returns false if the user picks the dongle service instead.
async function signInToSkoda(s) {
  await sendCode(s);
  const confirmed = await askCode({
    title: "SMS code",
    message: "Enter the 6-digit code. It can take a minute or two.",
    check: (code) => confirmCode(s, code),
    resend: () => resendCode(s),
    otherWay: "No SMS? Try the car service",
  });
  if (!confirmed) return false;
  const car = await pickCar(await listVehicles(s));
  s.vin = car.vin;
  s.model = carNamed(car.model);
  s.carPhone = car.phone;
  await connectCar(s);
  return true;
}

async function signIn() {
  const { digits: mobile, button } = await ask(
    "Sign in",
    "Enter the mobile number you use in MySkoda Plus. You will get an SMS code.\n\nIf Skoda's SMS never reaches you, use the car service.",
    "10-digit number",
    ["Use car service"]
  );
  if (mobile.length !== 10) throw new CarError("rejected", "Enter a 10-digit mobile number");
  if (!Keychain.contains(STORE.device)) Keychain.set(STORE.device, UUID.string().toLowerCase());

  const s = { mobile, deviceId: Keychain.get(STORE.device) };
  let done = false;
  try {
    if (button === 0) {
      s.keys = await fetchKeys();
      done = await signInToSkoda(s);
    }
  } catch (e) {
    if (e.kind !== "rejected" && e.kind !== "auth") throw e;
    const pick = await choose(`${e.message}.\n\nThe car service has its own sign-in. Try that?`, ["Send car service code"]);
    if (pick !== 0) throw new CarError("cancelled", "Cancelled");
  }
  if (!done) {
    Object.assign(s, { carToken: null, carId: null });
    await signInToDongleService(s);
  }
  const before = load(STORE.session);
  const { car, picked, shape } = load(STORE.paint) || {};
  forget(STORE.last);
  forget(STORE.paint); // look the colour up again, but keep a choice made for this car
  if ((car || picked || shape) && (!before || before.vin === s.vin)) save(STORE.paint, { car, picked, shape });
  save(STORE.session, s);
  return s;
}
async function draw(result, family, style) {
  useCar(style.parameter);
  const { used, economy } = result.car;
  const car = { ...result.car, economy: used ? economyOf(used) : economy };
  return carWidget({ ...result, car, picture: await loadPicture(style.theme, carLook(style.parameter)) }, family, style);
}

async function showPreview(result, family) {
  const w = await draw(result, family, styleFrom());
  await { small: () => w.presentSmall(), medium: () => w.presentMedium(), large: () => w.presentLarge() }[family]();
}

async function changeDesign() {
  const title = (s) => (s[0].toUpperCase() + s.slice(1)).replace("2", " 2");
  const designs = DESIGN_NAMES;
  const design = designs[await choose("Design", designs.map(title))];
  if (!design) return;
  const theme = THEMES[await choose("Theme", ["Auto (follows the phone)", "Light", "Dark", "Transparent (iOS 27.2 or newer)", "For Clear or Tinted icons"])];
  if (!theme) return;
  save(STORE.style, { design, theme });
  const last = load(STORE.last);
  await showPreview(last ? { car: last, note: null } : sampleCar(), "medium");
}

const hasFacelift = () => Object.keys(myCar.shapes).length > 1;
const SHAPE_LABELS = { old: "Before the 2026 facelift", facelift: "2026 facelift" };

// Car, colour and shape are separate choices; each can be left on automatic.
async function changeCar() {
  const session = load(STORE.session);
  let found = false;
  if (session) {
    if (!session.carToken || !session.carId) await renewAccess(session).catch(() => {});
    found = await lookUpPaint(session);
  }
  useCar();
  const saved = load(STORE.paint) || {};
  const year = saved.year || yearFromVin((session || {}).vin);
  const facts = [saved.reported || "no colour", year ? `model year ${year}` : "no model year"].join(", ");
  const explanation = !session ? "Sign in to have these filled in for you." : found ? `Your account reports: ${facts}.` : "Your account could not be checked just now.";

  const look = carLook();
  const own = (isOwn) => (isOwn ? "" : " (automatic)");
  const options = [
    [`Car: ${myCar.name}${own(saved.car)}`, pickModel],
    [`Colour: ${paintLabel(look)}${own(saved.picked)}`, () => pickColour(saved)],
  ];
  if (hasFacelift()) options.push([`Shape: ${SHAPE_LABELS[look.facelift ? "facelift" : "old"]}${own(saved.shape)}`, () => pickShape(look)]);
  if (saved.car || saved.picked || saved.shape) options.push(["Reset all to automatic", () => ({ car: null, picked: null, shape: null })]);
  const setting = await choose(`Car, colour and shape\n\n${explanation}`, options.map(([label]) => label));
  if (setting === -1) return;

  const change = await options[setting][1]();
  if (!change) return;
  save(STORE.paint, { ...saved, ...change });
  useCar();

  const file = paintFile(carLook());
  if (!(await readPicture(file))) {
    await tell("Picture needed", `Add ${myCar.pictures}/${file} to the Scriptable folder in iCloud Drive. Until then the widget shows another picture, or none.`);
  }
  const last = load(STORE.last);
  await showPreview(last ? { car: last, note: null } : sampleCar(), "medium");
}

async function pickModel() {
  const keys = Object.keys(CARS);
  const index = await choose("Car", ["Automatic (from your account)", ...keys.map((key) => CARS[key].name)]);
  return index === -1 ? null : { car: index === 0 ? null : keys[index - 1] };
}

async function pickColour(saved) {
  const names = PAINTS.map(([name]) => name).filter((name) => shapesFor({ name }).length > 0 || needsBlackRoof(name)).sort();
  const labels = names.map((name) => {
    if (needsBlackRoof(name)) return `${name} (black roof only)`;
    const sold = shapesFor({ name });
    return hasFacelift() && sold.length === 1 ? `${name} (${sold[0] === "old" ? "before facelift" : "facelift"} only)` : name;
  });
  const automatic = paintFrom(saved.reported);
  const index = await choose("Colour", [`Automatic (${automatic ? paintLabel(automatic) : "silver"})`, ...labels]);
  if (index === -1) return null;
  if (index === 0) return { picked: null };

  const name = names[index - 1];
  const paint = { name, blackRoof: needsBlackRoof(name) };
  const shape = shapeOf(paint, saved);
  if (!paint.blackRoof && myCar.shapes[shape].blackRoof.includes(paint.name)) {
    const roof = await choose("Roof", ["Same colour", "Black"]);
    if (roof === -1) return null;
    paint.blackRoof = roof === 1;
  }
  return { picked: paintLabel(paint) };
}

async function pickShape(look) {
  const index = await choose("Shape", ["Automatic (by model year)", SHAPE_LABELS.old, SHAPE_LABELS.facelift]);
  if (index === -1) return null;
  const shape = [null, "old", "facelift"][index];
  if (shape && !shapesFor(look).includes(shape)) {
    await tell("Not available", `${paintLabel(look)} was not sold in that shape. Choose another colour first.`);
    return null;
  }
  return { shape };
}
async function runInApp() {
  useCar();
  const session = load(STORE.session);
  const actions = session
    ? ["Medium preview", "Small preview", "Large preview", "Change design", "Car, colour and shape", "Sign in again", "Sign out and erase"]
    : ["Sign in", "See sample widget", "Change design", "Car, colour and shape"];
  const picked = actions[await choose(`${carName()} widget v${VERSION}`, actions)];

  if (!picked) return;
  if (picked === "Change design") return changeDesign();
  if (picked === "Car, colour and shape") return changeCar();
  if (picked === "See sample widget") return showPreview(sampleCar(), "medium");
  if (picked === "Sign out and erase") {
    Object.values(STORE).forEach(forget);
    return tell("Signed out", "All saved data was removed from this iPhone.");
  }

  const s = picked.startsWith("Sign in") ? await signIn() : session;
  const result = await refresh(s);
  if (result.error) await tell("Could not update", result.error.message);
  if (result.car) await showPreview(result, { "Small preview": "small", "Large preview": "large" }[picked] || "medium");
}

async function runInWidget() {
  const families = ["small", "large", "accessoryCircular", "accessoryRectangular", "accessoryInline"];
  const family = families.includes(config.widgetFamily) ? config.widgetFamily : "medium";
  const style = styleFrom(args.widgetParameter);
  useCar(style.parameter);
  if (style.demo) return draw(sampleCar(), family, style);
  const session = load(STORE.session);
  look = lookFor(style.theme);
  if (!session) return messageWidget(carName(), "Open this script in Scriptable to sign in.");
  const result = await refresh(session);
  return result.car ? draw(result, family, style) : messageWidget(carName(), result.error.message);
}
if (config.runsInWidget) {
  const w = await runInWidget();
  w.refreshAfterDate = new Date(Date.now() + SETTINGS.refreshMinutes * 60000);
  Script.setWidget(w);
} else {
  try {
    await runInApp();
  } catch (e) {
    if (e.kind !== "cancelled") await tell("Something went wrong", e.message);
  }
}
Script.complete();
