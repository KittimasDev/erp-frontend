/** คำนวณ WHT / เงินสดของแถว AR ในหน้ารับชำระ (หน่วยสตางค์ เพื่อไม่ให้เศษทศนิยมเพี้ยน) */

export type ArWhtInfo = {
  outstandingAmount: string;
  whtPercent?: string;
  suggestedWhtAmount?: string;
  whtBaseAmount?: string;
};

const satang = (v: number | string) => Math.round((Number(v) || 0) * 100);

/** เต็มยอด: WHT ตามที่ระบบแนะนำ · เงินสด = ค้าง − WHT (รวมกันตัดยอดได้พอดี คงค้าง 0) */
export function fullLine(r: ArWhtInfo): { amount: number; wht: number } {
  const out = satang(r.outstandingAmount);
  const wht = Math.min(out, Math.max(0, satang(r.suggestedWhtAmount ?? 0)));
  return { amount: (out - wht) / 100, wht: wht / 100 };
}

/**
 * ผู้ใช้กรอกเงินสดเอง: WHT คิดตามสัดส่วนของยอดค้าง
 * สัดส่วน = WHT เต็มยอด / ยอดค้าง → wht = cash × s / (1 − s)
 * ถ้าเงินสดเท่ายอดเต็ม (ค้าง − WHT เต็มยอด) จะได้ WHT เท่ากับ fullLine พอดี
 */
export function whtForCash(r: ArWhtInfo, cash: number): number {
  const out = satang(r.outstandingAmount);
  const fullWht = satang(r.suggestedWhtAmount ?? 0);
  if (out <= 0 || fullWht <= 0) return 0;
  const fullCash = out - fullWht;
  const c = satang(cash);
  if (c >= fullCash) return fullWht / 100;
  if (fullCash <= 0) return 0;
  return Math.round((c * fullWht) / fullCash) / 100;
}
