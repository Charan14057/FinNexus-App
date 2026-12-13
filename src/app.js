import {
  createIcons,
  House,
  ScanLine,
  Wallet,
  History,
  UserRound,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  ArrowUpRight,
  ChevronRight,
  Plus,
  Goal,
  Camera,
  ImageUp,
  X,
  ArrowDownLeft,
  ChartPie,
  LockKeyhole,
  Smartphone,
  ArrowLeft,
  Flashlight,
} from "lucide";
import { registerPlugin, Capacitor } from "@capacitor/core";
import {
  cycle,
  parse,
  money,
  requireThat,
  assess,
  check,
  finish,
  balance,
  spent,
  sweep,
} from "./core.mjs";
import { transact } from "./store.mjs";
import { light, stop, camera, photo } from "./scan.mjs";
import {
  checks as list,
  apps,
  indianPhone,
  historical,
  demo,
} from "./payments.mjs";
const personal = window.FinLocal;
function personalLaunch(link) {
  return new Promise((resolve, reject) => {
    window.fnLaunch = (ok) => {
      delete window.fnLaunch;
      ok ? resolve() : reject(Error("No compatible UPI app"));
    };
    personal.pay(link);
  });
}
const Upi = registerPlugin("Upi"),
  native = !!personal || Capacitor.getPlatform() === "android";
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const rs = (n) =>
  "₹" + (n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
const glyphs = {
  house: "M3 3h8v10H3zM14 3h7v5h-7zM3 16h8v5H3zM14 11h7v10h-7z",
  wallet: "M2 8l16-5v5M3 8h18v13H3zM21 12h-6v5h6M6 12h3",
  goal: "M3 20h18M5 17V9h4v8M9 17V5h5v12M14 17v-6h5v6",
  history: "M3 20V4m4 3h14M7 12h9M7 17h12",
  "scan-line":
    "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M7 7h3v3H7zM14 7h3v3h-3zM7 14h3v3H7zM14 14v3h3",
  flashlight: "M14 2 4 14h7l-1 8 10-13h-7z",
  "shield-check": "M12 2 3 5v6q0 7 9 11 9-4 9-11V5zM8 11l3 3 5-6",
  "image-up": "M3 8v13h18V8M7 15l3-3 4 4 3-3 4 4M12 10V2m-3 3 3-3 3 3",
  camera: "M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
};
const icon = (name) =>
  glyphs[name]
    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
    : `<i data-lucide="${name}"></i>`;
const btn = (a, t, i = "", cls = "") =>
  `<button type="button" class="${cls}" aria-label="${t || (a === "hide" ? "Toggle amounts" : a === "torch" ? "Toggle flashlight" : a === "Home" ? "Back to Home" : "Close")}" data-a="${a}">${i ? icon(i) : ""}${t}</button>`;
const field = (title, name, value = "", extra = "") =>
  `<label>${title}<input name="${name}" value="${esc(value)}" required maxlength="60" ${extra}></label>`;
const cash = (title, name, value = "", extra = "") =>
  field(title, name, value, 'inputmode="decimal" placeholder="0.00" ' + extra);
const submit = (t) =>
  `<button class="primary">${t}${icon("arrow-up-right")}</button>`;
const row = (i, a, b, c = "") =>
  `<div class="row"><span class="tile">${icon(i)}</span><div class="grow"><strong>${a}</strong><small>${b}</small></div><strong>${c}</strong></div>`;
const bar = (a, b) =>
  `<progress value="${Math.min(a, b)}" max="${b || 1}"></progress>`;
const menu = [
  ["Home", "house"],
  ["Wallet", "wallet"],

  ["Savings", "goal"],
  ["History", "history"],
];
let s,
  page = "Home",
  hidden = false,
  filter = "All",
  q,
  draft,
  modal = "",
  busy = false,
  timer;
const channel =
  typeof BroadcastChannel === "function" ? new BroadcastChannel("fn2") : null;
function toast(t) {
  $("#notice").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#notice").textContent = ""), 5000);
}
function icons() {
  createIcons({
    icons: {
      House,
      ScanLine,
      Wallet,
      History,
      UserRound,
      ShieldCheck,
      ShieldAlert,
      Eye,
      EyeOff,
      ArrowUpRight,
      ChevronRight,
      Plus,
      Goal,
      Camera,
      ImageUp,
      X,
      ArrowDownLeft,
      ChartPie,
      LockKeyhole,
      Smartphone,
      ArrowLeft,
      Flashlight,
    },
  });
}
async function save(fn) {
  const rev = s.rev;
  s = await transact((next) => {
    requireThat(
      next.rev === rev,
      "Data changed in another window. Reload and review.",
    );
    fn(next);
  });
  channel?.postMessage("refresh");
}
function close() {
  stop();
  modal = "";
  $("dialog").close();
  $("dialog").innerHTML = "";
}
function show(id, title, body) {
  stop();
  modal = id;
  $("dialog").innerHTML =
    `<div class="between"><h2>${title}</h2>${btn("close", "", "x", "round")}</div>${body}<p role="alert" id="error"></p>`;
  icons();
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
  if (id === "add" || id.startsWith("edit"))
    focusField($("#budget input:not([readonly])"));
}
function focusField(input) {
  input.focus({ preventScroll: true });
  personal?.keyboard?.();
}
function categoryChoices() {
  const marks = {
    Food: "wallet",
    Travel: "arrow-up-right",
    Shopping: "goal",
    Other: "history",
  };
  return `<fieldset class="categories"><legend>Category</legend><div class="catgrid">${s.cats.map((c, i) => `<label><input required type="radio" name="cat" value="${esc(c.name)}"><span>${Object.hasOwn(marks, c.name) ? icon(marks[c.name]) : esc(c.name.slice(0, 1).toUpperCase())}</span><b>${esc(c.name)}</b></label>`).join("")}
 <label><input type="radio" required name="cat" value="" id="newCategory"><span>${icon("plus")}</span><b>New category</b></label></div>
 <div id="custom" hidden><label>Category name<input name="customName" disabled required maxlength="60" placeholder="e.g. Books" inputmode="text"></label><label>Monthly limit (₹) · optional<input disabled name="customLimit" inputmode="decimal" placeholder="No limit"></label></div></fieldset>`;
}
document.addEventListener("change", (e) => {
  if (e.target.name !== "cat") return;
  const create = $("#newCategory").checked;
  $("#custom").hidden = !create;
  document
    .querySelectorAll("#custom input")
    .forEach((input) => (input.disabled = !create));
  if (create) focusField($("[name=customName]"));
});
function addCategory(n, name, limit, weekly) {
  requireThat(
    name && name.length <= 60 && !/[\p{Cc}\p{Cf}]/u.test(name),
    "Enter a valid category name.",
  );
  requireThat(
    !n.cats.some((c) => c.name.trim().toLowerCase() === name.toLowerCase()),
    "Category already exists.",
  );
  n.cats.push({ name, limit, weekly, created: Date.now() });
}
const form = (id, body, text) =>
  `<form id="${id}">${body}${submit(text)}</form>`;
const date = (t) =>
  new Date(t).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function activity(entries) {
  return (
    entries
      .map((e) =>
        row(
          e.pa ? "arrow-up-right" : "wallet",
          esc(e.pa || e.status),
          `${esc(e.cat || "")} ${e.pa ? "· " + e.status + (e.status === "Paid" ? " (self-reported)" : "") : ""} · ${date(e.time)}`,
          rs(e.amount),
        ),
      )
      .join("") || "<p>No activity yet.</p>"
  );
}
function budgets(edit = false) {
  return s.cats
    .map((c, i) => {
      const n = spent(s, c);
      return `<div class="budget"><div class="between"><strong>${esc(c.name)}</strong>${edit ? btn("edit" + i, "Edit", "", "link") : ""}</div><small>${rs(n)} ${c.limit ? "of " + rs(c.limit) : "· No limit"} · ${c.weekly ? "Weekly" : "Monthly"}</small>${c.limit ? bar(n, c.limit) : ""}</div>`;
    })
    .join("");
}
function oldProfile() {
  try {
    const id = localStorage.getItem("fn_user");
    const profile = JSON.parse(localStorage.getItem("profile_" + id));
    if (!id || !profile?.name) return null;
    return {
      name: String(profile.name).slice(0, 60),
      amount: localStorage.getItem(id + "_balance") || "0",
    };
  } catch {
    return null;
  }
}

let step = 0,
  profile = {},
  welcomeTimer;
const mark = `<svg class="symbol" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#f45b2a" d="M5 88V52A45 45 0 0 1 50 7V30A22 22 0 0 0 28 52V88Z"/><path fill="#ffab44" d="M36 88V52A14 14 0 0 1 50 38H64V61H59V88Z"/><path fill="#c8441a" d="M58 7H95V30H58Z"/></svg>`;
const word = `<div class="brand">${mark}FinNexus</div>`;
function ripple() {
  return `<svg class="ribbon" viewBox="-160 -160 320 320" aria-hidden="true"><defs><linearGradient id="silk" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff1ce"/><stop offset=".3" stop-color="#ffc679"/><stop offset=".53" stop-color="#e95128"/><stop offset=".78" stop-color="#f5a44b"/><stop offset="1" stop-color="#fff2ce"/></linearGradient></defs>${Array.from({ length: 68 }, (_, i) => `<ellipse rx="${104 + 12 * Math.sin(i * 0.16)}" ry="${48 + i * 0.41}" cx="${Math.sin(i * 0.08) * 35}" cy="${i - 33}" fill="none" stroke="url(#silk)" stroke-width="1.6" transform="rotate(${i * 2.6 - 60})"/>`).join("")}</svg>`;
}
function preferenceCards(value, payment = false) {
  return Object.entries(apps)
    .filter(([key]) => !payment || key !== "choose")
    .map(([key, title]) => {
      const ready = personal?.available?.(key);
      return `<label class="appOption ${key}"><span class="appIcon">${key === "choose" ? icon("smartphone") : key === "phonepe" ? "पे" : "G"}</span><span class="grow">${title}<small>${key === "choose" ? (personal ? "Select here before each payment" : "System app picker") : ready === undefined ? "Preference only in this browser" : ready ? "Ready for UPI handoff" : "Not available on this phone"}</small></span><input type="radio" name="preference" required value="${key}" ${value === key ? "checked" : ""}></label>`;
    })
    .join("");
}
function identity(v) {
  return (
    field(
      "Your name",
      "name",
      v.name,
      'autocomplete="off" placeholder="First name"',
    ) +
    field(
      "Mobile number",
      "phone",
      v.phone,
      'type="tel" inputmode="tel" autocomplete="off" placeholder="+91 98765 43210"',
    )
  );
}
function termsText() {
  return `<div class="term"><b>${icon("wallet")} Your money stays yours</b><p>FinNexus never holds your money, debits your account or uses your UPI credentials. You approve payments in your UPI app.</p></div>
 <div class="term"><b>${icon("lock-keyhole")} Stored here, no cloud sync</b><p>${personal ? "Your profile and ledger are encrypted on this phone." : "This browser stores your profile and ledger locally, without app-level encryption."} Clearing data erases them. Only payment details go to your chosen app after confirmation.</p></div>
 <div class="term"><b>${icon("shield-check")} RBI safety guidance</b><p>Never share a PIN or OTP. You don’t need a UPI PIN to receive money. Report unauthorised debits to your bank immediately. For financial cyber fraud, call 1930.</p></div>
 <small>Local checks cannot verify a recipient. FinNexus is independent of RBI. Outcomes are self-reported.</small>`;
}
function intro(n) {
  clearTimeout(welcomeTimer);
  step = n;
  const target = $("#app");
  if (n < 2) {
    target.innerHTML = `<div class="intro"><div class="glow"></div>${n === 0 ? `<div class="formation">${mark}<h1>FinNexus</h1></div>` : `<div class="welcome"><small>Welcome to FinNexus</small><h1>One pause.<br><em>Smarter payments.</em></h1></div>`}</div>`;
    welcomeTimer = setTimeout(() => intro(n + 1), n === 0 ? 3300 : 2000);
    return;
  }
  const title = ["Your details", "Choose a UPI app", "Your privacy"][n - 2];
  const sub = [
    "One local profile. No OTP or bank login.",
    "We’ll check availability now. No payment will start.",
    "Terms & conditions",
  ][n - 2];
  const body =
    n === 2
      ? form("identity", identity(profile), "Continue")
      : n === 3
        ? form("chooseApp", preferenceCards(profile.preference), "Continue")
        : form(
            "agree",
            termsText() +
              `<label class="consent"><input type="checkbox" required name="terms"> I agree to these terms</label>`,
            "Accept & open FinNexus",
          );
  target.innerHTML = `<div class="onboard"><aside>${word}${ripple()}<span>PRIVATE BY DESIGN</span></aside><article><div class="between">${n > 2 ? btn("previous", "Back", "arrow-left", "link") : word}<small>0${n - 1} / 03</small></div><progress max="3" value="${n - 1}"></progress><h1>${title}</h1><p>${sub}</p>${body}</article></div>`;
  icons();
  window.scrollTo(0, 0);
}
function start() {
  if (s.termsVersion !== 3) {
    const old = oldProfile();
    profile = {
      name: s.name || old?.name || "",
      phone: s.phone || "",
      preference: s.preference || "",
    };
    return intro(0);
  }
  step = 5;
  hidden = s.hide;
  render();
  if (s.pending) pending();
}
function home() {
  const total = s.entries
    .filter((e) => e.status === "Paid" && cycle(e.time) === cycle(Date.now()))
    .reduce((a, e) => a + e.amount, 0);
  const amount = (n) => (hidden ? "••••" : rs(n));
  const enabled = s.cats.filter((c) => c.limit);
  const hour = new Date().getHours();
  return `<div class="hello"><small>Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"},</small><h2>${esc(s.name.split(" ")[0])}</h2></div>
 <div class="grid">
 <section class="hero"><div class="vista"><svg viewBox="0 0 410 190" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sun" x2="0" y2="1"><stop stop-color="#ffb22b"/><stop offset="1" stop-color="#fc4519"/></linearGradient></defs>
<circle cx="318" cy="87" r="53" fill="url(#sun)"/>
<path fill="#f6b068" d="M0 150Q100 110 190 139T410 72V190H0"/>
<path fill="#ec6c36" d="M0 138Q60 123 153 147T308 125T410 104V190H0"/>
<path fill="#ad3b22" d="M0 166Q115 117 230 159T410 127V190H0"/>
<path fill="#572621" d="M0 188Q100 149 212 174T410 144V190H0"/>
${Array.from({ length: 13 }, (_, i) => `<path fill="none" stroke="#fff1c9" opacity=".46" stroke-width=".8" d="M0 ${175 + i * 4}Q120 ${115 + i * 5} 212 ${162 + i * 3}T410 ${130 + i * 4}"/>`).join("")}
<path d="M252 51q7 -3 11 2q1 -7 9 -8m-4 21q5 -2 8 1q1 -4 6 -5" fill="none" stroke="#41241a" stroke-width="1.5"/></svg></div><div class="eyebrow">Available to spend ${btn("hide", "", "eye" + (hidden ? "-off" : ""), "link")}</div>
 <h1>${amount(balance(s) - s.reserve)}</h1>
 ${btn("balance", "Set balance", "plus", "set")}
 <button class="payNow" data-a="${s.pending ? "pending" : "Pay"}"><span>${icon("scan-line")}</span>${s.pending ? "Review pending" : "Scan & pay"}${icon("arrow-up-right")}</button></section>
 <section class="summary"><div class="between"><h2>This month</h2>${btn("Wallet", "Budgets", "chevron-right", "link")}</div>
 <div class="metrics"><button data-a="History"><span>${icon("arrow-up-right")}Spent</span><strong>${amount(total)}</strong></button>
 <button data-a="Savings"><span>${icon("goal")}Set aside</span><strong>${amount(s.reserve)}</strong></button></div>
 ${enabled.length ? (hidden ? "<small>Amounts hidden</small>" : budgets(false)) : btn("Wallet", "Set a budget", "plus", "wide")}</section>
 <section class="def"><span class="tile">${icon("shield-check")}</span><div class="grow"><strong>Defender</strong><small>${s.blocked?.length || 0} personal blocks · Offline checks</small></div>${btn("checks", "Log", "chevron-right", "link")}</section>
 <section class="recent"><div class="between"><h2>Activity</h2>${btn("History", "See all", "chevron-right", "link")}</div>${hidden ? "<p>Amounts hidden</p>" : s.entries.length ? activity(s.entries.slice(0, 3)) : row("history", "No activity yet", "Your saved payments will appear here.")}</section></div>`;
}

function rules() {
  return list.concat((s.blocked || []).map((id) => ({ id })));
}
function blockControls() {
  return `<section><h2>Blocked recipients</h2><p>Block a UPI ID on this device before a handoff.</p>${form("blockId", field("UPI ID", "id", "", "placeholder=name@bank"), "Block ID")}${(s.blocked || []).map((id, i) => row("shield-alert", esc(id), "Personal block", btn("unblock" + i, "Remove", "", "link"))).join("")}</section>`;
}
function content() {
  if (page === "Home") return home();
  if (page === "Wallet")
    return `<section><small>Manual balance including savings</small><h1>${rs(balance(s))}</h1>${btn("balance", "Set balance", "plus")}<hr><div class="between"><h2>Category budgets</h2>${btn("add", "Add category", "plus", "link")}</div>${budgets(true)}</section>`;
  if (page === "Savings")
    return `<section><small>Virtual reserve · no money is moved</small><h1>${rs(s.reserve)}</h1><h2>${esc(s.goal || "Savings goal")}</h2>${s.target ? bar(s.reserve, s.target) + `<p>${rs(s.reserve)} of ${rs(s.target)}</p>` : ""}
 <div class="actions">${btn("goal", "Edit goal", "goal")}${btn("allocate", "Set aside", "plus", "primary")}${btn("release", "Release")}</div><hr><h2>Monthly surplus</h2><p>Set aside unused monthly budgets from last month once, up to your available balance. Uses current limits.</p>${btn("sweep", "Review surplus")}<hr>${activity(s.entries.filter((e) => ["Release", "Reserve", "Surplus"].includes(e.status)))}</section>`;
  if (page === "History")
    return `<section><div class="actions">${["All", "Paid", "Other", "Security"].map((f) => btn("filter" + f, f, "", filter === f ? "primary" : "")).join("")}</div>${filter === "Security" ? s.events.map((e, i) => row("shield-alert", esc(e.pa), e.verdict + " · " + date(e.time) + (e.amount ? " · " + rs(e.amount) + " · " + esc(e.cat) : ""), e.flag ? "Flagged" : btn("flag" + i, "Flag locally", "", "link"))).join("") || "<p>No checks yet.</p>" : activity(s.entries.filter((e) => filter === "All" || (filter === "Paid") === (e.status === "Paid")))}</section>`;

  if (page === "Profile")
    return (
      `<section><div class="between"><h2>Personal details</h2>${btn("logout", "Log out", "lock-keyhole", "link")}</div>${form("profile", identity(s) + `<label class="consent"><input type="checkbox" name="hide" ${s.hide ? "checked" : ""}> Hide home amounts at launch</label><hr><h2>UPI preference</h2>${preferenceCards(s.preference)}`, "Save profile")}</section>` +
      blockControls() +
      `<section><h2>Safety & privacy</h2><p>Personal blocks, demo codes and seven historical donation warnings. No live fraud feed.</p><details><summary>Terms & safety guidance</summary>${termsText()}<p>Sources: RBI Financial Awareness Messages, National Cyber Crime Reporting Portal and the Delhi Police donation advisory reproduced by NCERT CIET in 2021. Historical entries may be outdated.</p></details><hr>${personal ? btn("permissions", "Android permissions") : btn("export", "Export local records")}<small>FinNexus 3.2 · ${personal ? "Android Personal" : "Web"}</small></section>`
    );
  return `<section class="pay"><div class="finder"><video muted playsinline hidden></video><div class="guide"></div>${btn("torch", "", "flashlight", "round")}<div class="ready">${icon("scan-line")}<strong>Scan a UPI QR</strong><small>Fit one code inside the frame</small></div><div class="sweep"></div></div>
 <div class="actions">${btn("camera", "Start camera", "camera", "primary")}${btn("upload", "Upload QR", "image-up")}<input hidden type="file" accept="image/*" id="file"></div>
 <div class="or">or</div>${form("recipient", field("UPI ID or payment link", "raw", "", 'placeholder="name@bank" autocapitalize="off" autocomplete="off"'), "Check recipient")}
 <div class="handoff">${icon("smartphone")} ${esc(apps[s.preference])}${btn("Profile", "Change", "", "link")}</div>
 <small>Personal and historical blocks only. Verify the payee in your UPI app.</small></section>`;
}
let skipAuto = false;
function render() {
  stop();
  $("#app").innerHTML =
    `<header>${word}<nav>${menu.map(([t, i]) => btn(t, t, i, page === t ? "active" : "")).join("")}</nav><button class="avatar" data-a="Profile" aria-label="Profile">${esc(s.name[0]?.toUpperCase() || "F")}</button></header>
 <main class="${page === "Home" ? "" : "narrow"}">${page === "Home" ? "" : `<div class="title">${btn("Home", "", "arrow-left", "round")}<h2>${page === "Pay" ? "Scan & pay" : page}</h2></div>`}
 ${s.pending ? `<section class="warn">Check the last payment ${btn("pending", "Review", "chevron-right")}</section>` : ""}
 ${page === "Pay" && s.pending ? "" : content()}</main>`;
  icons();
  if (page === "Pay" && !s.pending && personal?.cameraAllowed?.() && !skipAuto)
    setTimeout(() => {
      if (page === "Pay" && !modal && $("video")?.hidden)
        run(() => action("camera"));
    }, 100);

  const raw = $("[name=raw]");
  if (raw) {
    raw.maxLength = 4096;
    const b = $("#recipient button");
    b.disabled = true;
    raw.oninput = () => (b.disabled = !raw.value.trim());
  }
  if ($("#file"))
    $("#file").onchange = (e) =>
      run(async () => {
        const f = e.target.files[0];
        if (!f) return;
        stop();
        $("video").hidden = true;
        e.target.value = "";
        await recipient((await photo(f)) || "");
      });
}
function go(p) {
  close();
  page = p;
  render();
  window.scrollTo(0, 0);
}
async function recipient(raw) {
  stop();
  $("video").hidden = true;
  const b = $('[data-a="camera"]');
  b.textContent = "Start camera";
  b.setAttribute("aria-label", "Start camera");
  q = parse(raw);
  const verdict = check(q.pa, rules());
  await save((n) => n.events.unshift({ pa: q.pa, verdict, time: Date.now() }));
  if (verdict !== "Unverified") {
    navigator.vibrate?.(80);
    return show(
      "block",
      "Payment blocked",
      `<div class="danger">${esc(q.pa)}</div><p>${historical.includes(q.pa) ? "This ID appeared in a historical Delhi Police donation warning (NCERT, 2021). Current ownership is unknown." : q.pa === demo ? "Demo ID. This offline check always stops before payment." : s.blocked?.includes(q.pa) ? "This ID is on your personal blocklist." : verdict === "Blocked" ? "Matched a sample entry. This is a test match, not proof of fraud." : "Test list unavailable."} No UPI app was opened.</p>${btn("flag0", "Flag locally", "shield-alert")}`,
    );
  }
  show(
    "details",
    "Payment details",
    `<div class="warn">Unverified · ${esc(q.pa)}</div>${q.pn ? `<p>QR label (unverified) · ${esc(q.pn)}</p>` : ""}` +
      form(
        "details",
        cash("Amount (₹)", "amount", q.am, q.am ? "readonly" : "") +
          categoryChoices(),
        "Review payment",
      ),
  );
}
const handoff = native || /Android/i.test(navigator.userAgent);
function review(amount, cat) {
  const result = assess(s, q, amount, cat, rules());
  draft = {
    amount,
    cat,
    pa: q.pa,
    id:
      crypto.randomUUID?.() ||
      Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
    ...result,
  };
  show(
    "review",
    "Review payment",
    `<h1>${rs(amount)}</h1><strong>${esc(q.pa)} · ${esc(cat)}</strong>
 <p>Unverified recipient. Check the name and amount in your UPI app.</p>` +
      form(
        "consent",
        `<label><input required type="checkbox" name="accept"> I checked the UPI ID independently</label>
 ${result.over || result.short ? `<div class="warn">${result.over ? "Over category budget by " + rs(result.over) + ". " : ""}${result.short ? "Above available balance." : ""}<label><input required type="checkbox" name="override"> I acknowledge this limit</label></div>` : ""}${personal && s.preference === "choose" ? "<h2>Open with</h2>" + preferenceCards("", true) : ""}<p>${native ? (personal ? (s.preference === "choose" ? "Only the selected app will open." : "Continue with " + apps[s.preference]) : "Choose your UPI app next.") : handoff ? "Your browser may block external apps." : "Review only. Use Android to pay."}</p>`,
        handoff ? "Open UPI app" : "Copy UPI ID",
      ),
  );
}
function pending() {
  const p = s.pending;
  show(
    "pending",
    "Check your UPI app",
    `<h1>${rs(p.amount)}</h1><strong>${esc(p.pa)}</strong><p>FinNexus cannot verify payment status. Check your bank or UPI history first. If unsure, leave pending and avoid paying twice.</p><div class="outcomes">${btn("risk", "UPI app blocked payment", "shield-alert")}${btn("paid", "Record paid", "", "primary")}${btn("Failed", "Failed")}${btn("Cancelled", "Cancelled")}${btn("close", "Leave pending")}</div>`,
  );
}
async function launch(f) {
  const { amount, cat, link, pa, id } = draft;
  const chosen =
    personal && s.preference === "choose" ? f.preference : s.preference;
  if (personal)
    requireThat(["gpay", "phonepe"].includes(chosen), "Choose your UPI app.");
  if (personal?.available?.(chosen) === false) {
    return show(
      "missing",
      "UPI app unavailable",
      `<p>${esc(apps[chosen])} cannot handle this request on this device. No payment started.</p>${btn("Profile", "Change preferred app", "smartphone", "primary")}`,
    );
  }
  const test = assess(s, q, amount, cat, rules());
  requireThat(
    link === test.link &&
      f.accept &&
      (!(test.over || test.short) || f.override),
    "Review limits again.",
  );
  if (!handoff) {
    await navigator.clipboard.writeText(pa);
    close();
    toast("UPI ID copied. No payment initiated.");
    return;
  }
  await save((n) => {
    requireThat(!n.pending, "A payment is pending.");
    n.pending = {
      id,
      pa,
      amount,
      cat,
      time: Date.now(),
      ...(personal ? { link, chosen } : {}),
    };
    n.events.unshift({
      id,
      pa,
      amount,
      cat,
      time: n.pending.time,
      verdict: "Unverified handoff requested",
    });
  });
  go("Home");
  try {
    if (personal) await personalLaunch(link);
    else if (native) await Upi.open({ uri: link });
    else location.href = link;
  } catch {
    await save((n) => finish(n, id, "Unavailable"));
    render();
    toast("Could not open a UPI app. No deduction made.");
    return;
  }
  pending();
}
async function action(a) {
  if (a === "logout")
    return show(
      "logout",
      "Log out?",
      `<p>${personal ? "Unlock with your device screen lock to return." : "This closes the local session. Anyone using this browser can reopen it."} Your profile, budgets and history stay on this device. Unsaved edits will be lost.</p>${btn("signOut", "Log out", "lock-keyhole", "primary wide")}${btn("close", "Stay signed in", "", "wide")}`,
    );
  if (a === "signOut") {
    close();
    if (personal) {
      personal.logout();
      return;
    }
    localStorage.setItem("fn-closed", "1");
    return location.reload();
  }
  if (a === "reopen") {
    localStorage.removeItem("fn-closed");
    location.reload();
    return;
  }
  if (a === "previous") return intro(step - 1);
  if (a === "torch") {
    if ($("video").hidden) await action("camera");
    if ($("video") && !$("video").hidden) await light();
    return;
  }
  if (a === "Pay") {
    skipAuto = false;
    return go("Pay");
  }
  if (menu.some(([t]) => t === a) || a === "Profile") {
    filter = "All";
    return go(a);
  }
  if (a === "close") return close();
  if (a === "hide") {
    hidden = !hidden;
    render();
    return;
  }
  if (a === "checks") {
    filter = "Security";
    go("History");
    return;
  }
  if (a.startsWith("filter")) {
    filter = a.slice(6);
    return render();
  }
  if (a.startsWith("flag")) {
    await save((n) => (n.events[+a.slice(4)].flag = true));
    filter = "Security";
    return go("History");
  }
  if (a === "permissions") return personal?.settings();
  if (a.startsWith("unblock")) {
    const i = Number(a.slice(7));
    return show(
      "unblock",
      "Remove personal block?",
      `<p>${esc(s.blocked[i])} will be unverified unless also on the test list.</p>${btn("remove" + i, "Remove block")}`,
    );
  }
  if (a.startsWith("remove")) {
    await save((n) => n.blocked.splice(Number(a.slice(6)), 1));
    return go("Profile");
  }
  if (a === "upload") {
    skipAuto = true;
    stop();
    $("video").hidden = true;
    const b = $('[data-a="camera"]');
    b.textContent = "Start camera";
    b.setAttribute("aria-label", "Start camera");
    return $("#file").click();
  }
  if (a === "camera") {
    skipAuto = true;
    const v = $("video");
    if (!v.hidden) {
      stop();
      v.hidden = true;
      render();
      return;
    }
    v.hidden = false;
    const scanButton = $('[data-a="camera"]');
    scanButton.textContent = "Stop camera";
    scanButton.setAttribute("aria-label", "Stop camera");
    await camera(
      v,
      (x) => run(() => recipient(x)),
      (error) => {
        v.hidden = true;
        if (error?.message?.includes("More than one")) {
          render();
          return toast(error.message);
        }
        render();
        if (personal)
          return show(
            "denied",
            "Camera unavailable",
            `<p>Allow camera access in Android app permissions and check the camera privacy switch. You can also upload a QR or enter the UPI ID.</p>${btn("permissions", "Open app settings")}${btn("close", "Use manual entry")}`,
          );
        toast(
          "Camera unavailable. Allow HTTPS camera access, upload a QR or enter a UPI ID.",
        );
      },
    );
    return;
  }
  if (a === "pending") return pending();
  if (a === "risk")
    return show(
      "risk",
      "Payment blocked",
      `<p>Stop here. Check your UPI history and bank account. If you see a debit or are unsure, leave this pending and contact your payment app’s support.</p><p>Only mark it blocked if you confirmed no money left your account.</p>${btn("Blocked", "No debit · record blocked", "", "primary wide")}${btn("close", "Leave pending", "", "wide")}`,
    );
  if (a === "paid")
    return show(
      "confirm",
      "Confirm self-report",
      `<p>Deduct ${rs(s.pending.amount)} for ${esc(s.pending.pa)} from your manual balance?</p>${btn("Paid", "Confirm paid", "", "primary")}`,
    );
  if (["Paid", "Cancelled", "Failed", "Blocked"].includes(a)) {
    await save((n) => finish(n, s.pending.id, a));
    return go("Home");
  }
  if (a === "legacy") {
    const old = oldProfile();
    return show(
      a,
      "Import earlier profile",
      "<p>Check your name and current balance. Earlier history, budgets and savings remain in the old storage and are excluded to avoid double counting.</p>" +
        form(
          a,
          field("Name", "name", old.name) +
            cash("Manual balance (₹)", "amount", old.amount),
          "Import name and balance",
        ),
    );
  }
  if (a === "balance")
    return show(
      a,
      "Set manual balance",
      form(
        a,
        cash(
          "Total including virtual reserve (₹)",
          "amount",
          (balance(s) / 100).toFixed(2),
        ),
        "Save balance",
      ),
    );
  if (a === "add" || a.startsWith("edit")) {
    const c = a === "add" ? null : s.cats[Number(a.slice(4))];
    return show(
      a,
      c ? "Edit budget" : "Add category",
      form(
        "budget",
        field(
          "Category name",
          "name",
          c?.name,
          c
            ? "readonly"
            : 'inputmode="text" autocomplete="off" placeholder="e.g. Books"',
        ) +
          (c
            ? cash("Limit (₹) · 0 removes limit", "amount", c.limit / 100 || "")
            : '<label>Limit (₹) · optional<input name="amount" inputmode="decimal" placeholder="No limit"></label>') +
          `<label><input type="checkbox" name="week" ${c?.weekly ? "checked" : ""}> Weekly, starting Monday</label>`,
        "Save budget",
      ),
    );
  }
  if (a === "goal")
    return show(
      a,
      "Savings goal",
      form(
        a,
        field("Goal name", "name", s.goal) +
          cash("Target (₹)", "amount", s.target / 100 || ""),
        "Save goal",
      ),
    );
  if (["allocate", "release"].includes(a))
    return show(
      a,
      a === "release" ? "Release savings" : "Set aside",
      form(a, cash("Amount (₹)", "amount"), "Confirm"),
    );
  if (a === "sweep") {
    const copy = structuredClone(s);
    sweep(copy);
    return show(
      a,
      "Previous month",
      `<p>Move ${rs(copy.reserve - s.reserve)} to your virtual reserve?</p>${btn("commit", "Set aside", "", "primary")}`,
    );
  }
  if (a === "commit") {
    await save((n) => sweep(n));
    close();
    return render();
  }
  if (a === "export") {
    const el = document.createElement("a");
    el.href = URL.createObjectURL(
      new Blob([JSON.stringify(s)], { type: "application/json" }),
    );
    el.download = "FinNexus.json";
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 5000);
  }
}
async function submitForm(id, f) {
  if (id === "identity") {
    requireThat(f.name.trim().length > 0, "Enter your name.");
    profile = { ...profile, name: f.name.trim(), phone: indianPhone(f.phone) };
    return intro(3);
  }
  if (id === "chooseApp") {
    requireThat(Object.hasOwn(apps, f.preference), "Choose your payment app.");
    profile.preference = f.preference;
    return intro(4);
  }
  if (id === "agree") {
    requireThat(
      f.terms && step === 4,
      "Read and accept the terms to continue.",
    );
    await save((n) =>
      Object.assign(n, profile, { termsVersion: 3, acceptedAt: Date.now() }),
    );
    profile = {};
    return start();
  }
  if (id === "blockId") {
    const pa = parse(f.id).pa;
    await save((n) => {
      n.blocked ??= [];
      requireThat(!n.blocked.includes(pa), "Already blocked.");
      n.blocked.push(pa);
    });
    return go("Profile");
  }
  if (id === "recipient") return recipient(f.raw);
  if (id === "details") {
    const amount = money(f.amount);
    if (f.cat === "") {
      const name = f.customName?.trim();
      const limit = money(f.customLimit?.trim() || "0", true);
      await save((n) => addCategory(n, name, limit, false));
      f.cat = name;
      $(".categories").outerHTML = categoryChoices();
      const radios = document.querySelectorAll("#details [name=cat]");
      radios[radios.length - 2].checked = true;
      icons();
    }
    return review(amount, f.cat);
  }
  if (id === "consent") return launch(f);
  await save((n) => {
    const name = f.name?.trim();
    if ("name" in f) requireThat(name, "Enter a name.");
    if (id === "profile") {
      requireThat(
        Object.hasOwn(apps, f.preference),
        "Select your payment app.",
      );
      n.name = name;
      n.phone = indianPhone(f.phone);
      n.preference = f.preference;
      n.hide = !!f.hide;
      return;
    }
    if (id === "legacy") {
      requireThat(n.rev === 0, "Import is only available before setup.");
      n.name = name;
      n.entries.push({
        amount: money(f.amount, true),
        status: "Adjustment",
        time: Date.now(),
      });
      return;
    }
    const amount = money(
      id === "budget" && modal === "add" && !f.amount ? "0" : f.amount,
      ["balance", "budget"].includes(id),
    );
    if (id === "budget") {
      if (modal === "add") addCategory(n, name, amount, !!f.week);
      else {
        const c = n.cats[Number(modal.slice(4))];
        requireThat(c && c.name === name, "Reopen your budget to edit it.");
        Object.assign(c, { limit: amount, weekly: !!f.week });
      }
    } else if (id === "balance") {
      requireThat(
        !n.pending && amount >= n.reserve,
        "Resolve pending payments and cover the reserve first.",
      );
      n.entries.unshift({
        amount: amount - balance(n),
        status: "Adjustment",
        time: Date.now(),
      });
    } else if (id === "goal") Object.assign(n, { goal: name, target: amount });
    else if (["allocate", "release"].includes(id)) {
      const add = id === "allocate";
      requireThat(
        add ? amount <= balance(n) - n.reserve : amount <= n.reserve,
        "Insufficient available amount.",
      );
      n.reserve += add ? amount : -amount;
      n.entries.unshift({
        amount,
        status: add ? "Reserve" : "Release",
        time: Date.now(),
      });
    }
  });
  if (id === "profile") {
    hidden = s.hide;
    go("Home");
  } else {
    close();
    render();
  }
  toast("Saved on this device");
}
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    if ($("#error")) $("#error").textContent = e.message;
    else toast(e.message);
  } finally {
    busy = false;
  }
}
document.addEventListener("torchfailed", () =>
  toast("Flash unavailable. Camera restarted without light."),
);
document.onclick = (e) => {
  const b = e.target.closest("[data-a]");
  if (b) run(() => action(b.dataset.a));
};
document.onsubmit = (e) => {
  e.preventDefault();
  run(() =>
    submitForm(
      e.target.getAttribute("id"),
      Object.fromEntries(new FormData(e.target)),
    ),
  );
};
$("dialog").oncancel = (e) => {
  e.preventDefault();
  if (!busy) close();
};
document.onvisibilitychange = () => {
  if (document.hidden) {
    stop();
    if ($("video")) {
      $("video").hidden = true;
      const b = $('[data-a="camera"]');
      b.textContent = "Start camera";
      b.setAttribute("aria-label", "Start camera");
    }
  }
};
if (!personal)
  window.addEventListener("storage", (e) => {
    if (e.key === "fn-closed" && e.newValue) location.reload();
  });
if (!personal && localStorage.getItem("fn-closed")) {
  $("#app").innerHTML =
    `<main class="narrow"><section>${word}<h2>Logged out</h2><p>Your records are saved in this browser.</p>${btn("reopen", "Reopen local profile", "lock-keyhole", "primary wide")}</section></main>`;
  icons();
} else {
  if (channel)
    channel.onmessage = () => {
      if (!busy)
        run(async () => {
          s = await transact();
          if (step !== 5) return start();
          go(page);
          toast("Updated from another window");
        });
    };
  transact()
    .then((data) => {
      s = data;
      start();
    })
    .catch((e) => {
      $("#app").innerHTML =
        `<main><section><h2>Records unavailable</h2><p>${esc(e.message)}</p><p>Close and reopen FinNexus. Clearing storage erases your ledger.</p></section></main>`;
    });
}
if (!native && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");

window.fnBack = () => {
  if (busy) return true;
  if (step !== 5) {
    if (step > 2) {
      intro(step - 1);
      return true;
    }
    return false;
  }
  if (modal) {
    close();
    return true;
  }
  if (page !== "Home") {
    go("Home");
    return true;
  }
  return false;
};
