import {
  installAppearance,
  appearanceControls,
  greeting,
} from "./appearance.mjs";
const setAppearance = installAppearance();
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
function categoryChoices(selected) {
  const marks = {
    Food: "wallet",
    Travel: "arrow-up-right",
    Shopping: "goal",
    Other: "history",
  };
  return `<fieldset class="categories"><legend>Category</legend><div class="catgrid">${s.cats.map((c, i) => `<label><input required type="radio" name="cat" value="${esc(c.name)}" ${selected === c.name ? "checked" : ""}><span>${Object.hasOwn(marks, c.name) ? icon(marks[c.name]) : esc(c.name.slice(0, 1).toUpperCase())}</span><b>${esc(c.name)}</b></label>`).join("")}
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
  updateSheet();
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
      if (!edit && !c.limit) return "";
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
  return `<svg class="ribbon" viewBox="-160 -160 320 320" aria-hidden="true"><defs><linearGradient id="silk" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff1ce"/><stop offset=".3" stop-color="#ffc679"/><stop offset=".53" stop-color="#23aaa5"/><stop offset=".78" stop-color="#f5a44b"/><stop offset="1" stop-color="#fff2ce"/></linearGradient></defs>${Array.from({ length: 68 }, (_, i) => `<ellipse rx="${104 + 12 * Math.sin(i * 0.16)}" ry="${48 + i * 0.41}" cx="${Math.sin(i * 0.08) * 35}" cy="${i - 33}" fill="none" stroke="url(#silk)" stroke-width="1.6" transform="rotate(${i * 2.6 - 60})"/>`).join("")}</svg>`;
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
  setAppearance(s.appearance);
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
function waterscape() {
  return `<div class="vista" aria-hidden="true"><svg viewBox="0 0 420 200" preserveAspectRatio="xMaxYMax slice">
 <defs>
 <linearGradient id="sky" x2="0.9" y2=".62"><stop stop-color="#092935"/><stop offset=".56" stop-color="#104454"/><stop offset="1" stop-color="#539e9c"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#ffb959" stop-opacity=".62"/><stop offset="1" stop-color="#ffbe72" stop-opacity="0"/></radialGradient>
 <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#379a9c"/><stop offset="1" stop-color="#0a3945"/></linearGradient>
 <linearGradient id="veil"><stop stop-color="#072a36"/><stop offset=".76" stop-color="#082e38" stop-opacity="0"/></linearGradient>
 </defs>
 <rect width="420" height="200" fill="url(#sky)"/><circle cx="344" cy="98" r="111" fill="url(#halo)"/>
 <g class="stars">${Array.from({ length: 32 }, (_, i) => `<circle cx="${180 + ((i * 67) % 235)}" cy="${7 + ((i * 37) % 75)}" r="${i % 3 === 0 ? 1 : 0.55}" fill="#ffe4ad" opacity=".7"/>`).join("")}
 </g><g class="sun"><circle cx="344" cy="98" r="41" fill="#ffd693"/></g>
 <g class="moon"><path d="M355 39a31 31 0 1 0 18 45A34 34 0 0 1 355 39" fill="#e2f4ff"/><path d="m310 59 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM387 33l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="#fff4b7"/></g>
 <path d="M110 124 225 78 255 91 272 89 332 121 377 97 388 98 420 73V145H110" fill="#3c7d7f"/>
 <path d="M0 88 155 96 205 116 243 105 309 126 344 132 420 97V143H0" fill="#185360"/>
 <path d="M0 113Q90 79 198 124T420 110V139H0" fill="#103d4b"/>
 <path fill="url(#sea)" d="M0 133H420V200H0z"/>
 ${Array.from({ length: 60 }, (_, i) => `<path stroke="#b9f7dc" opacity=".28" stroke-width=".85" d="M${(i * 53) % 420} ${135 + ((i * 11) % 65)}h${6 + (i % 4) * 8}"/>`).join("")}
 ${Array.from({ length: 18 }, (_, i) => `<path stroke="#ffe6a2" opacity="${0.9 - i * 0.04}" stroke-width="1.6" d="M${311 + i + Math.sin(i * 5) * 10} ${135 + i * 3.6}h${57 - 2 * i}"/>`).join("")}
 <rect width="420" height="200" fill="url(#veil)"/>
 <g class="sail"><path fill="#ffbb67" d="M291 98v55h-29q22-23 29-55"/><path fill="#fff1cc" d="M294 110v43h18z"/><path fill="#082836" d="M257 156h60l-8 7h-42z"/></g>
 <path class="birds" fill="none" stroke="#142e34" stroke-width="1.8" d="M298 67q5-2 10 3 1-6 8-8m-32-4q5-1 7 2 1-5 6-6"/>
 </svg></div>`;
}
function weekly() {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i - 6);
    return { date, sum: 0 };
  });
  const byDay = new Map(days.map((d) => [d.date.toDateString(), d]));
  for (const e of s.entries) {
    const day = byDay.get(new Date(e.time).toDateString());
    if (day && e.status === "Paid") day.sum += e.amount;
  }
  const peak = Math.max(1, ...days.map((d) => d.sum)),
    sum = days.reduce((n, d) => n + d.sum, 0);
  return `<button class="week" data-a="History"><span><small>Last 7 days</small><strong>${rs(sum)}</strong><small>${sum ? "Recorded spending" : "No payments yet"}</small></span><span class="bars">${days.map(({ date, sum }) => `<span aria-label="${date.toDateString()} ${rs(sum)}"><svg viewBox="0 0 12 46"><rect width="12" rx="4" y="${43 - Math.round((42 * sum) / peak)}" height="${Math.round((42 * sum) / peak) + 3}"/></svg>${date.toLocaleDateString("en-IN", { weekday: "short" }).slice(0, 1)}</span>`).join("")}</span></button>`;
}

function home() {
  const total = s.entries
    .filter((e) => e.status === "Paid" && cycle(e.time) === cycle(Date.now()))
    .reduce((a, e) => a + e.amount, 0);
  const amount = (n) => (hidden ? "••••" : rs(n));
  const enabled = s.cats.filter((c) => c.limit);
  const hour = new Date().getHours();
  return `<div class="hello"><small>${greeting(hour)},</small><h2>${esc(s.name.split(" ")[0])}</h2></div>
 <div class="grid">
 <div class="lead"><section class="hero">${waterscape()}<div class="eyebrow">Available to spend ${btn("hide", "", "eye" + (hidden ? "-off" : ""), "link")}</div>
 <h1>${amount(balance(s) - s.reserve)}</h1>
 ${btn("balance", "Set balance", "plus", "set")}
 <button class="payNow" data-a="${s.pending ? "pending" : "Pay"}"><span>${icon("scan-line")}</span>${s.pending ? "Review pending" : "Scan & pay"}${icon("arrow-up-right")}</button></section>
 ${s.pending ? "" : `<div class="shortcuts">${btn("manual", "UPI ID", "smartphone")}${btn("gallery", "QR image", "image-up")}${btn("Wallet", "Budgets", "wallet")}</div>`}</div>
 <section class="summary"><div class="between"><h2>This month</h2>${btn("Wallet", "Manage", "chevron-right", "link")}</div>
 <div class="metrics"><button data-a="History"><span>${icon("arrow-up-right")}Spent</span><strong>${amount(total)}</strong></button>
 <button data-a="Savings"><span>${icon("goal")}Set aside</span><strong>${amount(s.reserve)}</strong></button></div>
 ${hidden ? "" : weekly()}
 ${enabled.length ? (hidden ? "<small>Amounts hidden</small>" : budgets(false)) : btn("add", "Add a budget", "plus", "wide")}</section>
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
      `<section><div class="between"><h2>Personal details</h2>${btn("logout", "Log out", "lock-keyhole", "link")}</div>${form("profile", appearanceControls(s.appearance || "auto") + identity(s) + `<label class="consent"><input type="checkbox" name="hide" ${s.hide ? "checked" : ""}> Hide home amounts at launch</label><hr><h2>UPI preference</h2>${preferenceCards(s.preference)}`, "Save profile")}</section>` +
      blockControls() +
      `<section><h2>Safety & privacy</h2><p>Personal blocks, demo codes and seven historical donation warnings. No live fraud feed.</p><details><summary>Terms & safety guidance</summary>${termsText()}<p>Sources: RBI Financial Awareness Messages, National Cyber Crime Reporting Portal and the Delhi Police donation advisory reproduced by NCERT CIET in 2021. Historical entries may be outdated.</p></details><hr>${personal ? btn("permissions", "Android permissions") : btn("export", "Export local records")}<small>FinNexus 3.4 · ${personal ? "Android Personal" : "Web"}</small></section>`
    );
  return `<section class="pay"><div class="finder"><video muted playsinline hidden></video><div class="guide"></div>${btn("torch", "", "flashlight", "round")}<div class="ready">${icon("scan-line")}<strong>Scan a UPI QR</strong><small>Fit one code inside the frame</small></div><div class="sweep"></div></div>
 <div class="actions">${btn("camera", "Start camera", "camera", "primary")}${btn("upload", "Upload QR", "image-up")}<input hidden type="file" accept="image/*" id="file"></div>
 <div class="or">or</div>${form("recipient", field("UPI ID or payment link", "raw", "", 'placeholder="name@bank" autocapitalize="off" autocomplete="off"'), "Check recipient")}
 <div class="handoff">${icon("smartphone")} ${esc(apps[s.preference])}${btn("Profile", "Change", "", "link")}</div>
 <small>Personal and historical blocks only. Verify the payee in your UPI app.</small></section>`;
}
let skipAuto = false;
function render() {
  setAppearance(s.appearance);
  stop();
  $("#app").innerHTML =
    `<header>${word}<nav>${menu.map(([t, i]) => btn(t, t, i, page === t ? "active" : "")).join("")}</nav><button class="avatar" data-a="Profile" aria-label="Profile">${esc(s.name[0]?.toUpperCase() || "F")}</button></header>
 <main class="${page === "Home" ? "" : "narrow"}">${page === "Home" ? "" : `<div class="title">${btn("Home", "", "arrow-left", "round")}<h2>${page === "Pay" ? "Scan & pay" : page}</h2></div>`}
 ${s.pending ? `<section class="warn">Check the last payment ${btn("pending", "Review", "chevron-right")}</section>` : ""}
 ${page === "Pay" && s.pending ? "" : content()}</main>`;
  icons();
  if (page === "Pay" && !s.pending && personal?.cameraAllowed?.() && !skipAuto)
    setTimeout(() => {
      if (page === "Pay" && !skipAuto && !modal && $("video")?.hidden)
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
  const previous = s.entries.find(
    (e) =>
      e.pa === q.pa &&
      e.status === "Paid" &&
      s.cats.some((c) => c.name === e.cat),
  );
  const category =
    previous?.cat ||
    s.cats.find((c) => c.name === "Other")?.name ||
    s.cats[0].name;
  show(
    "details",
    "Review payment",
    `<div class="payee"><span class="seal">${icon("shield-check")}</span><div><small>UNVERIFIED RECIPIENT</small><strong>${esc(q.pa)}</strong>${q.pn ? `<small>QR label · ${esc(q.pn)}</small>` : ""}</div></div>
   <form id="details">
   <div class="sum">${cash(q.am ? "Fixed amount (₹)" : "Amount (₹)", "amount", q.am, q.am ? "readonly" : "")}</div>
   ${categoryChoices(category)}
   ${personal && s.preference === "choose" ? '<div class="providers">' + preferenceCards("", true) + "</div>" : ""}
   <div id="caution" class="warn" hidden><span role="status"></span><label><input type="checkbox" name="override" disabled> I checked this warning</label></div>
   <small class="verify">${handoff ? "Confirm the UPI ID above. Verify the name and amount in your UPI app before approving." : "Desktop preview · Only the UPI ID will be copied."}</small>
   <button type="button" class="primary" data-a="handoff"></button></form>`,
  );
  const form = $("#details");
  form.oninput = (e) => {
    if (e.target.name !== "override" && e.target.name !== "cat")
      updateSheet(e.target.name === "preference");
  };
  updateSheet();
  if (!q.am) focusField(form.elements.amount);
}
const handoff = native || /Android/i.test(navigator.userAgent);
function quote(f) {
  const amount = money(f.amount);
  const cat = f.cat || f.customName?.trim();
  const state = { ...s, cats: [...s.cats] };
  if (!f.cat)
    addCategory(state, cat, money(f.customLimit?.trim() || "0", true), false);
  const result = assess(state, q, amount, cat, rules());
  const warning = [];
  if (result.over)
    warning.push("Over " + cat + " budget by " + rs(result.over) + ".");
  if (result.short) warning.push("Above your available balance.");
  if (
    s.entries.some(
      (e) =>
        e.status === "Paid" &&
        e.pa === q.pa &&
        e.amount === amount &&
        Date.now() - e.time < 600000,
    )
  )
    warning.push(
      "Same amount recorded as paid to this UPI ID in the last 10 minutes. Check for a duplicate.",
    );
  return { amount, cat, warning: warning.join(" "), link: result.link };
}
function updateSheet(preserveWarning = false) {
  const form = $("#details"),
    f = Object.fromEntries(new FormData(form));
  const chosen = personal
    ? s.preference === "choose"
      ? f.preference
      : s.preference
    : null;
  const button = form.querySelector("[data-a=handoff]");
  const box = $("#caution"),
    override = form.elements.override;
  if (!preserveWarning) override.checked = false;
  $("#error").textContent = "";
  let warning = "",
    amount;
  try {
    ({ warning, amount } = quote(f));
  } catch (e) {
    if (f.amount && (f.cat || f.customName))
      $("#error").textContent = e.message;
  }
  if (box.querySelector("span").textContent !== warning)
    override.checked = false;
  box.hidden = !warning;
  box.querySelector("span").textContent = warning;
  override.required = !!warning;
  override.disabled = !warning;
  button.disabled = !amount || (personal && !chosen);
  button.textContent = handoff
    ? "Open " + (apps[chosen] || "UPI app") + (amount ? " · " + rs(amount) : "")
    : "Copy UPI ID";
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
  const { amount, cat, link, warning } = quote(f);
  const pa = q.pa,
    id =
      crypto.randomUUID?.() ||
      Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  requireThat(
    !warning || (f.override && $("#caution span").textContent === warning),
    "Check the payment warning first.",
  );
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
  if (!handoff) {
    await navigator.clipboard.writeText(pa);
    close();
    toast("UPI ID copied. No payment initiated.");
    return;
  }
  await save((n) => {
    requireThat(!n.pending, "A payment is pending.");
    if (!f.cat)
      addCategory(n, cat, money(f.customLimit?.trim() || "0", true), false);
    requireThat(
      assess(n, q, amount, cat, rules()).link === link,
      "Payment details changed. Please rescan.",
    );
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
  if (a === "handoff") {
    const form = $("#details");
    if (form?.reportValidity())
      return launch(Object.fromEntries(new FormData(form)));
    return;
  }
  if (a === "manual" || a === "gallery") {
    if (s.pending) return pending();
    skipAuto = true;
    go("Pay");
    if (a === "gallery") return action("upload");
    focusField($("[name=raw]"));
    return;
  }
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
  if (id === "details") return; // Enter on the keyboard never starts a handoff.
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
      n.appearance = f.appearance || "auto";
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
document.addEventListener("change", (e) => {
  if (e.target.name === "appearance") setAppearance(e.target.value);
});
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
