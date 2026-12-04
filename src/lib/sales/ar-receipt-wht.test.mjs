import test from "node:test";
import assert from "node:assert/strict";
import { fullLine, whtForCash } from "./ar-receipt-wht.ts";

const si = { outstandingAmount: "9630.00", whtPercent: "3.00", suggestedWhtAmount: "270.00" };

test("เต็มยอด: ลูกค้าหัก 3% → เงินสด 9,360 WHT 270", () => {
  assert.deepEqual(fullLine(si), { amount: 9360, wht: 270 });
});
test("เต็มยอด: ลูกค้าไม่หัก → WHT 0 เงินสด = ยอดค้าง", () => {
  assert.deepEqual(fullLine({ outstandingAmount: "9630.00", suggestedWhtAmount: "0.00" }), { amount: 9630, wht: 0 });
});
test("เงินสด + WHT = ยอดค้างพอดี (คงค้าง 0)", () => {
  const l = fullLine(si);
  assert.equal(Math.round((l.amount + l.wht) * 100), 963000);
});
test("รับบางส่วน: เงินสด 4,680 → WHT 135 ตามสัดส่วน", () => {
  assert.equal(whtForCash(si, 4680), 135);
});
test("กรอกเงินสดเต็ม → WHT เต็มยอด", () => {
  assert.equal(whtForCash(si, 9360), 270);
});
test("ไม่หัก → WHT 0 ไม่ว่ากรอกเท่าไร", () => {
  assert.equal(whtForCash({ outstandingAmount: "1000", suggestedWhtAmount: "0" }, 500), 0);
});
