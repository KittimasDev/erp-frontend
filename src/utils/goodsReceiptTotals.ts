/**
 * ยอดสรุปของใบรับของที่ "ตรงกับ PO"
 *
 * backend ตั้ง discount/VAT ของใบรับของเป็น 0 เสมอ (total = ผลรวมบรรทัด) ทำให้ยอดไม่ตรง PO ที่มี VAT/ส่วนลด
 * หน้าจอและ PDF จึงคิดแยกจาก PO ตามสัดส่วนของที่รับ (ไม่แก้ข้อมูลที่บันทึกไว้ในฐานข้อมูล)
 * · ค่าใช้จ่ายเพิ่มเติมของ PO (extraCharges) ไม่นับ — ไม่ใช่ค่าสินค้าที่รับเข้าคลัง
 * · รับครบทั้งใบ → ตรงกับยอดสินค้าของ PO พอดี · รับบางส่วน → ตามสัดส่วนมูลค่าของที่รับ
 */

export type GoodsReceiptTotals = {
  subtotal: number;
  discount: number;
  afterDiscount: number;
  vat: number;
  total: number;
  /** true = คิดตามสัดส่วนจาก PO (ไม่ใช่ค่าที่ backend บันทึก) */
  fromPo: boolean;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (value?: string | number | null) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export function computeGoodsReceiptTotals(
  gr: {
    subtotalAmount: string;
    discountAmount?: string;
    vatAmount: string;
    totalAmount: string;
  },
  po?: {
    subtotalAmount?: string;
    discountAmount?: string;
    vatAmount?: string;
    extraChargesVat?: string;
  } | null,
): GoodsReceiptTotals {
  const subtotal = num(gr.subtotalAmount);
  const own = {
    subtotal,
    discount: num(gr.discountAmount),
    afterDiscount: Math.max(0, subtotal - num(gr.discountAmount)),
    vat: num(gr.vatAmount),
    total: num(gr.totalAmount),
    fromPo: false,
  };
  const poSubtotal = num(po?.subtotalAmount);
  // ใบรับของที่มี VAT/ส่วนลดบันทึกไว้แล้ว (หรือไม่มี PO ให้อ้างอิง) → ใช้ค่าที่บันทึก
  if (!po || poSubtotal <= 0 || own.vat !== 0 || own.discount !== 0) return own;

  const ratio = Math.min(1, subtotal / poSubtotal);
  const discount = round2(num(po.discountAmount) * ratio);
  const goodsVat = Math.max(0, num(po.vatAmount) - num(po.extraChargesVat));
  const vat = round2(goodsVat * ratio);
  const afterDiscount = Math.max(0, round2(subtotal - discount));
  return {
    subtotal,
    discount,
    afterDiscount,
    vat,
    total: round2(afterDiscount + vat),
    fromPo: true,
  };
}
