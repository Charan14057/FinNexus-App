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
import { stop, camera, photo } from "./scan.mjs";
import list from "./demo.json";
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
const icon = (name) => `<i data-lucide="${name}"></i>`;
const btn = (a, t, i = "", cls = "") =>
  `<button type="button" class="${cls}" aria-label="${t || (a === "hide" ? "Toggle amounts" : "Close")}" data-a="${a}">${i ? icon(i) : ""}${t}</button>`;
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
  ["Pay", "scan-line"],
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
function home() {
  const enabled = s.cats.filter((c) => c.limit);
  const total = s.entries
    .filter((e) => e.status === "Paid" && cycle(e.time) === cycle(Date.now()))
    .reduce((a, e) => a + e.amount, 0);
  return `${!s.rev && oldProfile() ? "<section>Earlier profile found. " + btn("legacy", "Review import") + "</section>" : ""}<div class="grid"><section class="hero">
 <div class="orbit"><img src="logo.svg" alt=""></div>
 <div class="eyebrow">Available to spend ${btn("hide", "", hidden ? "eye-off" : "eye", "link")}</div>
 <h1>${hidden ? "••••••" : rs(balance(s) - s.reserve)}</h1>
 <small>Manual balance · excludes virtual savings</small>
 <div class="actions">${btn("Pay", "Scan & pay", "scan-line", "primary")}${btn("balance", "Set balance", "plus")}</div>
 </section>
 <section class="def"><div class="between"><span class="tile">${icon("shield-check")}</span><span class="badge">Local checks</span></div><h2>Defender</h2><p>${s.blocked?.length || 0} personal blocks · 3 test IDs. No live fraud feed. Other recipients are unverified.</p>${btn("checks", "View security log", "chevron-right", "link")}</section>
 <section><div class="between"><h2>Spending</h2>${btn("Wallet", "Budgets", "chevron-right", "link")}</div>
 ${row("chart-pie", "This month", "Self-reported payments", hidden ? "••••" : rs(total))}
 ${row("goal", "Set aside", esc(s.goal || "Virtual savings"), hidden ? "••••" : rs(s.reserve))}
 ${enabled.length ? "" : btn("edit0", "Set a budget", "plus", "wide")}
 </section>
 <section><div class="between"><h2>Recent activity</h2>${btn("History", "See all", "chevron-right", "link")}</div>${hidden ? "<p>Amounts hidden</p>" : s.entries.length ? activity(s.entries.slice(0, 3)) : '<div class="empty">' + icon("history") + "<strong>No transactions yet</strong><small>Your payment records will appear here.</small></div>"}</section></div>`;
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
    return `<section><small>Manual balance including savings</small><h1>${rs(balance(s))}</h1>${btn("balance", "Set balance", "plus")}<hr><div class="between"><h2>Category budgets</h2>${btn("add", "New", "plus", "link")}</div>${budgets(true)}</section>`;
  if (page === "Savings")
    return `<section><small>Virtual reserve · no money is moved</small><h1>${rs(s.reserve)}</h1><h2>${esc(s.goal || "Savings goal")}</h2>${s.target ? bar(s.reserve, s.target) + `<p>${rs(s.reserve)} of ${rs(s.target)}</p>` : ""}
 <div class="actions">${btn("goal", "Edit goal", "goal")}${btn("allocate", "Set aside", "plus", "primary")}${btn("release", "Release")}</div><hr><h2>Monthly surplus</h2><p>Set aside unused monthly budgets from last month once, up to your available balance. Uses current limits.</p>${btn("sweep", "Review surplus")}<hr>${activity(s.entries.filter((e) => ["Release", "Reserve", "Surplus"].includes(e.status)))}</section>`;
  if (page === "History")
    return `<section><div class="actions">${["All", "Paid", "Other", "Security"].map((f) => btn("filter" + f, f, "", filter === f ? "primary" : "")).join("")}</div>${filter === "Security" ? s.events.map((e, i) => row("shield-alert", esc(e.pa), e.verdict + " · " + date(e.time) + (e.amount ? " · " + rs(e.amount) + " · " + esc(e.cat) : ""), e.flag ? "Flagged" : btn("flag" + i, "Flag locally", "", "link"))).join("") || "<p>No checks yet.</p>" : activity(s.entries.filter((e) => filter === "All" || (filter === "Paid") === (e.status === "Paid")))}</section>`;
  if (page === "Profile")
    return (
      blockControls() +
      `<section>${form("profile", field("Display name", "name", s.name) + '<label><input type="checkbox" name="hide" ' + (s.hide ? "checked" : "") + "> Hide amounts on Home at launch</label>", "Save profile")}<hr><h2>Privacy</h2><p>${personal ? "Android screen lock required. Records are encrypted on this phone. FinNexus locks after one minute in the background." : "One local browser profile. Anyone with access to this browser may see your data."} No bank connection, OTP, PIN or cloud sync. Clearing app data removes records.</p><p>Defender uses your blocked IDs and three test entries. No live fraud feed. Flags stay on this device.</p>${personal ? btn("permissions", "Android permissions") : btn("export", "Export local records")}</section>`
    );
  return `<section class="pay"><div class="finder"><video muted playsinline hidden></video>${icon("scan-line")}<strong>Scan a UPI QR</strong><small>Basic INR payment codes only</small></div><div class="actions">${btn("camera", "Start camera", "camera", "primary")}${btn("upload", "Upload QR", "image-up")}<input hidden type="file" accept="image/*" id="file"></div><hr>

${form("recipient", field("UPI ID or payment link", "raw", "", 'placeholder="name@bank" autocapitalize="off"'), "Check recipient")}<p>Only personal blocks and test IDs are checked. Confirm the recipient in your UPI app.</p></section>`;
}
function render() {
  stop();
  $("#app").innerHTML =
    `<header><div class="brand"><img src="logo.svg" alt="">FinNexus</div><nav>${menu.map(([t, i]) => btn(t, t, i, page === t ? "active" : "")).join("")}</nav>${btn("Profile", esc(s.name || "Profile"), "user-round", "profile")}</header>
 <main class="${page === "Home" ? "" : "narrow"}"><div class="title"><h2>${page === "Home" ? (s.name ? "Hello, " + esc(s.name) : "Overview") : page === "Pay" ? "New payment" : page}</h2><small>${icon("lock-keyhole")} On this device</small></div>
 ${s.pending ? `<section class="warn">Payment outcome unknown ${btn("pending", "Review payment", "chevron-right")}</section>` : ""}
 ${page === "Pay" && s.pending ? "" : content()}</main>`;
  icons();
  const raw = $("[name=raw]");
  if (raw) {
    raw.maxLength = 2048;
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
      `<div class="danger">${esc(q.pa)}</div><p>${s.blocked?.includes(q.pa) ? "This ID is on your personal blocklist." : verdict === "Blocked" ? "Matched a sample entry. This is a test match, not proof of fraud." : "Test list unavailable."} No UPI app was opened.</p>${btn("flag0", "Flag locally", "shield-alert")}`,
    );
  }
  show(
    "details",
    "Payment details",
    `<div class="warn">Unverified · ${esc(q.pa)}</div>${q.pn ? `<p>QR label (unverified) · ${esc(q.pn)}</p>` : ""}` +
      form(
        "details",
        cash("Amount (₹)", "amount", q.am, q.am ? "readonly" : "") +
          `<label>Category<select required name="cat"><option value="">Choose category</option>${s.cats.map((c) => `<option>${esc(c.name)}</option>`).join("")}</select></label>`,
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
 ${result.over || result.short ? `<div class="warn">${result.over ? "Over category budget by " + rs(result.over) + ". " : ""}${result.short ? "Above available balance." : ""}<label><input required type="checkbox" name="override"> I acknowledge this limit</label></div>` : ""}<p>${native ? "Choose your UPI app next." : handoff ? "Your browser may block external apps." : "Review only. Use Android to pay."}</p>`,
        handoff ? "Open UPI app" : "Copy UPI ID",
      ),
  );
}
function pending() {
  const p = s.pending;
  show(
    "pending",
    "Check your UPI app",
    `<h1>${rs(p.amount)}</h1><strong>${esc(p.pa)}</strong><p>FinNexus cannot verify payment status. Check your bank or UPI history first. If unsure, leave pending and avoid paying twice.</p><div class="actions">${btn("paid", "Record paid", "", "primary")}${btn("Failed", "Failed")}${btn("Cancelled", "Cancelled")}${btn("close", "Leave pending")}</div>`,
  );
}
async function launch(f) {
  const { amount, cat, link, pa, id } = draft;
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
      ...(personal ? { link } : {}),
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
    stop();
    $("video").hidden = true;
    const b = $('[data-a="camera"]');
    b.textContent = "Start camera";
    b.setAttribute("aria-label", "Start camera");
    return $("#file").click();
  }
  if (a === "camera") {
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
    camera(
      v,
      (x) => run(() => recipient(x)),
      () => {
        v.hidden = true;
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
  if (a === "paid")
    return show(
      "confirm",
      "Confirm self-report",
      `<p>Deduct ${rs(s.pending.amount)} for ${esc(s.pending.pa)} from your manual balance?</p>${btn("Paid", "Confirm paid", "", "primary")}`,
    );
  if (["Paid", "Cancelled", "Failed"].includes(a)) {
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
    const c = s.cats[+a.slice(4)];
    return show(
      a,
      "Category budget",
      form(
        "budget",
        field("Category", "name", c?.name, c ? "readonly" : "") +
          cash("Limit (₹) · 0 removes limit", "amount", c?.limit / 100 || "") +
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
  if (id === "details") return review(money(f.amount), f.cat);
  if (id === "consent") return launch(f);
  await save((n) => {
    const name = f.name?.trim();
    if ("name" in f) requireThat(name, "Enter a name.");
    if (id === "profile") {
      n.name = name;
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
    const amount = money(f.amount, ["balance", "budget"].includes(id));
    if (id === "budget") {
      const c = n.cats.find((c) => c.name.toLowerCase() === name.toLowerCase());
      requireThat(modal !== "add" || !c, "Category already exists.");
      if (c) Object.assign(c, { limit: amount, weekly: !!f.week });
      else
        n.cats.push({
          name,
          limit: amount,
          weekly: !!f.week,
          created: Date.now(),
        });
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
if (channel)
  channel.onmessage = () => {
    if (!busy)
      run(async () => {
        s = await transact();
        go(page);
        toast("Updated from another window");
      });
  };
transact()
  .then((data) => {
    s = data;
    hidden = s.hide;
    render();
    if (s.pending) pending();
  })
  .catch((e) => {
    $("#app").innerHTML =
      `<main><section><h2>Records unavailable</h2><p>${esc(e.message)}</p><p>Close and reopen FinNexus. Clearing storage erases your ledger.</p></section></main>`;
  });
if (!native && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");

window.fnBack = () => {
  if (busy) return true;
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
