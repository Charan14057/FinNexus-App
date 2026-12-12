export function requireThat(ok, message) {
  if (!ok) throw Error(message);
}
export function money(raw, zero = false) {
  requireThat(
    /^\d{1,9}(\.\d{1,2})?$/.test(raw),
    "Enter rupees with up to two decimal places.",
  );
  const [r, p = ""] = raw.split("."),
    n = Number(r) * 100 + Number(p.padEnd(2, "0"));
  requireThat(zero || n > 0, "Amount must be positive.");
  return n;
}
export function parse(raw) {
  raw = raw.trim();
  requireThat(
    raw.length <= 2048 && !/[\x00-\x1f#]/.test(raw),
    "Invalid payment data.",
  );
  const q = {};
  if (/^upi:\/\/pay\?/i.test(raw)) {
    for (const field of raw.slice(10).split("&")) {
      const i = field.indexOf("="),
        key = field.slice(0, i).toLowerCase();
      requireThat(
        i > 0 &&
          ["pa", "pn", "am", "cu", "mc", "tn", "tr"].includes(key) &&
          !(key in q),
        "Unsupported or duplicate QR field. Only basic UPI payment codes are supported.",
      );
      const v = decodeURIComponent(field.slice(i + 1).replace(/\+/g, " "));
      requireThat(
        v.length <= 100 && !/[\p{Cc}\p{Cf}]/u.test(v),
        "Invalid QR text.",
      );
      q[key] = v;
    }
  } else q.pa = raw;
  requireThat(
    /^[a-z0-9][a-z0-9._-]{1,126}@[a-z0-9]{2,64}$/i.test(q.pa || ""),
    "Enter a valid UPI ID or scan a basic UPI payment QR.",
  );
  requireThat(
    (q.cu ?? "INR") === "INR" &&
      (!("mc" in q) || /^\d{4}$/.test(q.mc)) &&
      (!("tr" in q) || /^[\w.-]{1,40}$/.test(q.tr)),
    "Unsupported currency or reference.",
  );
  if ("am" in q) money(q.am);
  q.pa = q.pa.toLowerCase();
  return q;
}
export function uri(q, amount) {
  requireThat(!q.am || money(q.am) === amount, "QR amount mismatch.");
  return (
    "upi://pay?" +
    new URLSearchParams({
      ...q,
      pn: q.pn?.trim() || q.pa,
      am: (amount / 100).toFixed(2),
      cu: "INR",
    })
      .toString()
      .replaceAll("+", "%20")
  );
}
export function check(pa, list) {
  if (
    !Array.isArray(list) ||
    !list.length ||
    !list.every((x) => typeof x?.id === "string" && x.id.includes("@"))
  )
    return "Unavailable";
  return list.some((x) => x.id.toLowerCase() === pa.toLowerCase())
    ? "Blocked"
    : "Unverified";
}
export function cycle(time, weekly = false) {
  const d = new Date(time);
  if (weekly) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return [d.getFullYear(), d.getMonth() + 1, weekly ? d.getDate() : 1].join(
    "-",
  );
}
export function balance(s) {
  return s.entries.reduce(
    (a, e) =>
      a +
      (e.status === "Paid"
        ? -e.amount
        : e.status === "Adjustment"
          ? e.amount
          : 0),
    0,
  );
}
export function spent(s, cat, time = Date.now()) {
  return s.entries.reduce(
    (a, e) =>
      a +
      (e.status === "Paid" &&
      e.cat === cat.name &&
      cycle(e.time, cat.weekly) === cycle(time, cat.weekly)
        ? e.amount
        : 0),
    0,
  );
}
export function assess(s, q, amount, category, list) {
  requireThat(
    check(q.pa, list) === "Unverified",
    "Defender stopped this payment.",
  );
  const c = s.cats.find((c) => c.name === category);
  requireThat(
    c && Number.isSafeInteger(amount) && amount > 0,
    "Choose a category and positive amount.",
  );
  const used = spent(s, c);
  return {
    over: c.limit ? Math.max(0, used + amount - c.limit) : 0,
    short: amount > balance(s) - s.reserve,
    link: uri(q, amount),
  };
}
export function finish(s, id, status) {
  requireThat(
    s.pending?.id === id &&
      ["Paid", "Failed", "Cancelled", "Unknown", "Unavailable"].includes(
        status,
      ),
    "Payment already closed.",
  );
  const { link, ...record } = s.pending;
  s.entries.unshift({ ...record, status });
  s.pending = null;
}
export function sweep(s, now = Date.now()) {
  const d = new Date(now),
    last = new Date(d.getFullYear(), d.getMonth(), 0).getTime(),
    key = cycle(last);
  requireThat(
    cycle(s.start) !== cycle(now) &&
      !s.pending &&
      !s.entries.some((e) => e.month === key),
    "Previous month unavailable, pending or already closed.",
  );
  const amount = Math.min(
    Math.max(0, balance(s) - s.reserve),
    s.cats
      .filter((c) => !c.weekly && c.created <= last)
      .reduce((a, c) => a + Math.max(0, c.limit - spent(s, c, last)), 0),
  );
  requireThat(amount > 0, "No available surplus.");
  s.entries.unshift({ month: key, amount, status: "Surplus", time: now });
  s.reserve += amount;
}
