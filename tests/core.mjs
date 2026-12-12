import test from "node:test";
import assert from "node:assert/strict";
import {
  parse,
  uri,
  money,
  assess,
  check,
  balance,
  spent,
  finish,
  sweep,
  cycle,
} from "../src/core.mjs";
const list = [{ id: "test@upi" }],
  now = Date.now();
const state = () => ({
  start: 1,
  entries: [{ status: "Adjustment", amount: 10000 }],
  reserve: 0,
  cats: [{ name: "Food", limit: 2000, created: 1 }],
  pending: { id: "1", amount: 1250, cat: "Food", time: now },
});
for (const raw of [
  "",
  "https://example.org",
  "upi://pay?pa=aa@bb&pa=aa@cc",
  "upi://pay?pa=aa@bb&cu=USD",
  "upi://pay?pa=aa@bb&sign=abc",
  "upi://pay?pa=%0aab@bb",
  "upi://pay?pa=ab@bb&am=-1",
  "upi://pay?pa=ab@bb&am=0",
  "upi://pay?pa=ab@bb&am=1.009",
  "upi://pay?pa=ab@bb&am=1e3",
])
  test("reject " + raw, () => assert.throws(() => parse(raw)));
test("canonical INR and decoded fields", () => {
  const q = parse("upi://pay?pa=SHOP%40bank&pn=A%20B&am=20.10&tr=ABC");
  assert.equal(money(q.am), 2010);
  const a = assess(state(), q, 2010, "Food", list);
  assert.equal(a.over, 10);
  assert.equal(
    a.link,
    "upi://pay?pa=shop%40bank&pn=A%20B&am=20.10&tr=ABC&cu=INR",
  );
  assert.throws(() => assess(state(), q, 20, "Food", list));
  assert.throws(() => assess(state(), q, 2010, "", list));
});
test("fail closed and exact match", () => {
  for (const entries of [list, null, [], [{}]])
    assert.throws(() =>
      assess(state(), parse("TEST@upi"), 100, "Food", entries),
    );
  assert.equal(check("nottest@upi", list), "Unverified");
});
for (const status of ["Cancelled", "Failed", "Unknown", "Unavailable", "Paid"])
  test(status + " once", () => {
    const s = state();
    finish(s, "1", status);
    assert.throws(() => finish(s, "1", "Paid"));
    assert.equal(balance(s), status === "Paid" ? 8750 : 10000);
    assert.equal(spent(s, s.cats[0]), status === "Paid" ? 1250 : 0);
  });
test("week starting Monday", () =>
  assert.equal(cycle(new Date(2026, 11, 13), true), "2026-12-7"));
test("monthly sweep only once", () => {
  const s = state();
  s.pending = null;
  sweep(s);
  assert.equal(s.reserve, 2000);
  assert.throws(() => sweep(s));
});
import { checks, indianPhone, demo, historical } from "../src/payments.mjs";
test("merchant QR preserves references and metadata", () => {
  const q = parse(
    "upi://pay?pa=shop%40ybl&pn=Tea%20Cafe&mc=5812&mode=02&orgid=000000&purpose=00&am=0.00&cu=INR&tr=A21&",
  );
  assert.equal(q.am, undefined);
  const u = new URL(assess(state(), q, 500, "Food", checks).link);
  assert.equal(u.searchParams.get("mode"), "02");
  assert.equal(u.searchParams.get("tr"), "A21");
  assert.equal(u.searchParams.get("am"), "5.00");
});
test("signed fixed QR is preserved exactly, never rewritten", () => {
  const raw =
    "upi://pay?pa=demo@bank&pn=Demo&cu=INR&am=45&sign=" + "A".repeat(70);
  const q = parse(raw);
  assert.equal(assess(state(), q, 4500, "Food", checks).link, raw);
  assert.throws(() => assess(state(), q, 46, "Food", checks));
});
test("phone formats", () => {
  assert.equal(indianPhone("+91 98765 01234"), "9876501234");
  assert.throws(() => indianPhone("12345"));
});
test("personal demo and historical IDs always block", () => {
  for (const pa of [...historical, demo])
    assert.throws(() =>
      assess(state(), parse(pa.toUpperCase()), 100, "Food", checks),
    );
});
test("reject ambiguous or unsafe merchant fields", () => {
  for (const x of [
    "pa=x@bank&PA=xy@upi",
    "pa=x@bank&url=javascript%3Ax",
    "pa=x@bank&am=%00",
    "pa=x@bank&tid=abc&tid=def",
    "pa=xx@bank&pn=%E2%80%AE",
  ])
    assert.throws(() => parse("upi://pay?" + x));
});
test("zero placeholder in static mode still requires positive handoff amount", () => {
  const q = parse("upi://pay?pa=cafe@bank&mode=02&am=0");
  assert.throws(() => assess(state(), q, 0, "Food", checks));
  assert.match(assess(state(), q, 1200, "Food", checks).link, /am=12.00/);
});
test("merchant extensions and identical encoded repeats are unambiguous", () => {
  const q = parse(
    "upi://pay?pa=tea%40bank&PA=tea@bank&pn=Tea&pn=Tea&mc=5812&cu=INR&gstIn=ABC&qrType=STATIC&source=print&am=50&am=50",
  );
  assert.equal(q.pa, "tea@bank");
  assert.equal(q.gstin, "ABC");
  assert.doesNotMatch(uri(q, 5000), /source|qrtype/i);
  assert.equal(new URL(uri(q, 5000)).searchParams.getAll("am").length, 1);
});
test("reject ambiguous or unsupported instructions with the field name", () => {
  for (const part of [
    "am=1&AM=2",
    "pa=other@bank",
    "cu=USD&cu=INR",
    "mode=01&mode=02",
    "mandate=1",
    "redirect=foo",
    "sign=" + "x".repeat(64) + "&pn=a&pn=a",
  ])
    assert.throws(() => parse("upi://pay?pa=test@bank&" + part), /field/);
});
