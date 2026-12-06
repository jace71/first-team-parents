// Pure math for the season budget worksheet.
//
// Money fields are strings the parent typed. An empty field is zero.
// Each line is rounded to the nearest dollar (halves away from zero) and the
// season total is the sum of those rounded lines, so the list adds up.
// Per month is that total divided by 12, rounded the same way.
//
// A second child is a second set of lines, not a multiplier. Shared costs
// are not doubled unless the parent enters them twice.

export const LINE_ITEM_KEYS = [
  "teamFee",
  "hotel",
  "stayToPlay",
  "travel",
  "airfare",
  "meals",
  "gate",
  "uniforms",
  "equipment",
  "lessons",
  "camps",
  "offseason",
  "credit",
];

const SHORT = {
  teamFee: "fee",
  tournaments: "events",
  hotelTournaments: "hotels",
  nights: "nights",
  hotelRate: "rate",
  stayToPlay: "stay",
  miles: "miles",
  perMile: "mile",
  flatTravel: "flat",
  airfare: "air",
  days: "days",
  people: "people",
  meal: "meal",
  gate: "gate",
  uniforms: "uniforms",
  equipment: "gear",
  lessonSessions: "lsess",
  lessonRate: "lrate",
  lessonMonths: "lmonths",
  camps: "camps",
  offseason: "off",
  credit: "credit",
};

const FIELD_BY_SHORT = Object.fromEntries(
  Object.entries(SHORT).map(([field, key]) => [key, field]),
);

const NUMERIC_FIELDS = Object.keys(SHORT);

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function emptyChild() {
  return {
    teamFee: "",
    tournaments: "",
    hotelTournaments: "",
    nights: "",
    hotelRate: "",
    stayToPlay: "",
    travelMode: "miles",
    miles: "",
    perMile: "",
    flatTravel: "",
    airfare: "",
    days: "",
    people: "",
    meal: "",
    gate: "",
    uniforms: "",
    equipment: "",
    lessonSessions: "",
    lessonRate: "",
    lessonMonths: "",
    camps: "",
    offseason: "",
    credit: "",
  };
}

// Digits and a single decimal point. Three places leaves room for a
// fractional per-mile figure without letting a paste blow up the layout.
export function sanitizeNumericInput(value) {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const head = whole.slice(0, 7);
  if (rest.length === 0) return head;
  return `${head}.${rest.join("").slice(0, 3)}`;
}

export function parseAmount(value) {
  const cleaned =
    typeof value === "number"
      ? String(value)
      : sanitizeNumericInput(typeof value === "string" ? value : "");
  if (cleaned === "" || cleaned === ".") return 0;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

export function roundDollars(value) {
  if (!Number.isFinite(value)) return 0;
  // Nearest cent first, so binary dust (19.99 * 100) does not change the dollar.
  const cents = Math.round(value * 100) / 100;
  const dollars = Math.sign(cents) * Math.round(Math.abs(cents));
  return Object.is(dollars, -0) ? 0 : dollars;
}

export function formatUSD(value) {
  const rounded = roundDollars(value);
  return usd.format(Object.is(rounded, -0) ? 0 : rounded);
}

export function calculateChild(input) {
  const amount = (key) => parseAmount(input?.[key]);
  const tournaments = amount("tournaments");
  const hotelTournaments = amount("hotelTournaments");
  const mode = input?.travelMode === "flat" ? "flat" : "miles";
  const travel =
    mode === "flat"
      ? amount("flatTravel") * tournaments
      : amount("miles") * amount("perMile") * tournaments;

  const raw = {
    teamFee: amount("teamFee"),
    hotel: hotelTournaments * amount("nights") * amount("hotelRate"),
    stayToPlay: hotelTournaments * amount("stayToPlay"),
    travel,
    airfare: amount("airfare"),
    meals: amount("meal") * amount("days") * amount("people") * tournaments,
    gate: amount("gate") * amount("days") * amount("people") * tournaments,
    uniforms: amount("uniforms"),
    equipment: amount("equipment"),
    lessons: amount("lessonSessions") * amount("lessonRate") * amount("lessonMonths"),
    camps: amount("camps"),
    offseason: amount("offseason"),
    credit: amount("credit"),
  };

  const rounded = {};
  let spend = 0;
  for (const key of LINE_ITEM_KEYS) {
    const dollars = roundDollars(raw[key]);
    rounded[key] = dollars;
    if (key !== "credit") spend += dollars;
  }

  return {
    raw,
    rounded,
    total: spend - rounded.credit,
  };
}

export function summarize(children) {
  const list = Array.isArray(children) && children.length > 0 ? children.slice(0, 2) : [emptyChild()];
  const calculated = list.map((child) => calculateChild(child));
  const rounded = {};
  for (const key of LINE_ITEM_KEYS) {
    rounded[key] = calculated.reduce((sum, child) => sum + child.rounded[key], 0);
  }
  const total = calculated.reduce((sum, child) => sum + child.total, 0);
  return {
    children: calculated,
    rounded,
    total,
    perMonth: roundDollars(total / 12),
  };
}

export function serializeBudget(children) {
  const list = Array.isArray(children) ? children.slice(0, 2) : [];
  const parts = [];
  if (list.length > 1) parts.push("kids=2");
  list.forEach((child, index) => {
    const prefix = `c${index + 1}`;
    for (const field of NUMERIC_FIELDS) {
      const value = child?.[field];
      if (typeof value === "string" && value !== "") {
        parts.push(`${prefix}_${SHORT[field]}=${sanitizeNumericInput(value)}`);
      }
    }
    if (child?.travelMode === "flat") parts.push(`${prefix}_mode=flat`);
  });
  return parts.join(";");
}

export function deserializeBudget(payload) {
  if (typeof payload !== "string" || payload.trim() === "") return null;
  const values = new Map();
  for (const part of payload.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    values.set(part.slice(0, eq), part.slice(eq + 1));
  }

  let count = values.get("kids") === "2" ? 2 : 1;
  for (const key of values.keys()) {
    if (key.startsWith("c2_")) count = 2;
  }

  const children = Array.from({ length: count }, () => emptyChild());
  for (const [key, value] of values) {
    const match = /^c([12])_(.+)$/.exec(key);
    if (!match) continue;
    const index = Number(match[1]) - 1;
    if (match[2] === "mode") {
      if (value === "flat" || value === "miles") children[index].travelMode = value;
      continue;
    }
    const field = FIELD_BY_SHORT[match[2]];
    if (!field) continue;
    children[index][field] = sanitizeNumericInput(value);
  }
  return children;
}

export function payloadFromHash(hash) {
  if (typeof hash !== "string" || hash.length === 0) return null;
  let text = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!text.startsWith("budget=") && text.includes("%")) {
    try {
      const decoded = decodeURIComponent(text);
      if (decoded.startsWith("budget=")) text = decoded;
    } catch {
      return null;
    }
  }
  if (!text.startsWith("budget=")) return null;
  let payload = text.slice("budget=".length);
  if (payload.includes("%")) {
    try {
      const decoded = decodeURIComponent(payload);
      if (decoded.includes("=")) payload = decoded;
    } catch {
      return null;
    }
  }
  return payload;
}

export function childrenFromHash(hash) {
  const payload = payloadFromHash(hash);
  if (payload == null || payload === "") return null;
  return deserializeBudget(payload);
}

export function hashForChildren(children) {
  const payload = serializeBudget(children);
  if (!payload) return "";
  return `#budget=${payload}`;
}
