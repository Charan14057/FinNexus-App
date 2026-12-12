import test from "node:test";
import assert from "node:assert/strict";
import {
  parse,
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
