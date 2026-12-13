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
    raw.length > 0 && raw.length <= 4096 && !/[\x00-\x1f#]/.test(raw),
    "Unreadable payment data. Try a single UPI QR.",
  );
  const q = {};
  const isUri = /^upi:\/\/pay\?/i.test(raw);
  if (isUri) {
    const allowed = new Set(
      "pa pn am cu mc tn tr tid mid msid mtid orgid mode purpose category ver mam url refurl qrmedium qrmid qrid sign gstin gstbrkup invoiceno invoicedate invoicename gstinv gstinvdate gstinvname gsttype gstpercentage gstamt pincode".split(
        " ",
      ),
    );
    const parts = raw.slice(10).split("&");
    const signed = parts.some((x) => /^sign=/i.test(x));
    for (const part of parts) {
      if (!part) continue;
      const i = part.indexOf("="),
        key = part.slice(0, i).toLowerCase();
      requireThat(
        i > 0 && /^[a-z][a-z0-9_.-]{0,39}$/.test(key),
        "Malformed QR field. Ask for a fresh code.",
      );
      let value;
      try {
        value = decodeURIComponent(part.slice(i + 1).replace(/\+/g, " "));
      } catch {
        throw Error("Damaged QR encoding. Request another code.");
      }
      requireThat(
        !/[\p{Cc}\p{Cf}]/u.test(value) &&
          value.length <= (key === "sign" ? 1024 : 256),
        "Invalid QR text.",
      );
      // Skip only display / attribution metadata. Never forward unknown instructions.
      if (!allowed.has(key)) {
        if (
          !signed &&
          /^(utm_[a-z0-9_]+|source|src|channel|merchantname|merchantcity|city|state|country|qrtype|qrv|qrversion|qr_id|qrsource|storeid|terminalid|refid|aid|merchantid|merchantcode|merchantcategorycode|sname|brand|brandname|payee_name|businessname|version|ptype|typeid|deviceid|product|provider|intent_source|feature|orgname|merchantlabel|paytmqr|qrref|storecode|merchant_id|qr_code_id|merchant_name|shopname|posid|merchanttype|bizname|qrformat|qrver)$/.test(
            key,
          )
        )
          continue;
        throw Error(
          "QR field “" +
            key +
            "” isn’t supported. Check the original code in your UPI app.",
        );
      }
      if (Object.hasOwn(q, key)) {
        requireThat(
          !signed && q[key] === value,
          "Conflicting QR field “" + key + "”. Ask for a fresh code.",
        );
        continue;
      }
      q[key] = value;
    }
  } else q.pa = raw;
  requireThat(
    /^[a-z0-9][a-z0-9._-]{0,126}@[a-z0-9][a-z0-9.-]{1,63}$/i.test(q.pa || ""),
    "Use a UPI ID or a UPI pay QR. Web links and other codes cannot start payments.",
  );
  requireThat(
    !q.cu || q.cu.toUpperCase() === "INR",
    "Only INR payments are supported.",
  );
  if ("sign" in q) {
    requireThat(
      q.sign.length >= 32 &&
        raw.startsWith("upi://pay?") &&
        q.cu === "INR" &&
        /^\d{1,9}(\.\d{1,2})?$/.test(q.am || "") &&
        q.pa === q.pa.toLowerCase() &&
        ["pa", "cu", "am"].every((k) =>
          raw
            .slice(10)
            .split("&")
            .some((x) => x.startsWith(k + "=")),
        ),
      "Signed QR needs a fixed INR amount. Use the original QR in your trusted UPI app.",
    );
    Object.defineProperty(q, "original", { value: raw });
  }
  for (const k of Object.keys(q)) if (q[k] === "") delete q[k];
  if (!q.original && q.mode === "02" && q.am && /^0+(\.0{1,2})?$/.test(q.am))
    delete q.am;
  if (q.am) money(q.am);
  if (q.mam) money(q.mam, true);
  requireThat(!q.mc || /^\d{4}$/.test(q.mc), "Invalid merchant category.");
  for (const k of ["url", "refurl"])
    if (q[k])
      requireThat(
        /^https:\/\/[^\s]+$/i.test(q[k]),
        "Unsupported merchant link.",
      );
  q.pa = q.pa.toLowerCase();
  return q;
}
export function uri(q, amount) {
  requireThat(
    !q.mam || amount >= money(q.mam, true),
    "Below the QR minimum amount.",
  );
  requireThat(!q.am || money(q.am) === amount, "QR amount mismatch.");
  if (q.original) return q.original;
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
      [
        "Paid",
        "Failed",
        "Cancelled",
        "Unknown",
        "Unavailable",
        "Blocked",
      ].includes(status),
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
