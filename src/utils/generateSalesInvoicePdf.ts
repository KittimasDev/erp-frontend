import { getUserSignatureDataUrl } from "@/lib/user/user-signature";
import {
  resolveVatMode,
  STANDARD_VAT_PERCENT,
  vatAmountLabel,
  VatMode,
} from "@/lib/money/vat-totals";
import {
  advanceDeductionTotalLines,
  type AdvanceDeductionPdfLine,
} from "@/utils/advance-deduction-totals";

import {
  generateSalesCommercialPdf,
  type SalesLinePdfItem,
} from "./pdf-common";

export type SalesInvoicePdfData = {
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  customerName: string;
  customerCode: string;
  salesOrderNo: string;
  deliveryOrderNo: string;
  paymentTerm: string;
  vatModeLabel?: string;
  remark: string;
  subtotalAmount: number;
  discountAmount: number;
  afterDiscount?: number;
  vatAmount: number;
  vatRate?: number;
  vatMode?: string;
  totalAmount: number;
  advanceDeductions?: AdvanceDeductionPdfLine[];
  items: SalesLinePdfItem[];
  /** ผู้จัดทำเอกสาร — ถ้ามี id และคนนั้นอัปลายเซ็นไว้ จะเอารูปไปแสดงในช่องเซ็น */
  preparedBy?: { id?: string; name?: string };
};

export async function generateSalesInvoicePdf(data: SalesInvoicePdfData) {
  const preparedSignature = await getUserSignatureDataUrl(data.preparedBy?.id);
  const afterDiscount =
    data.afterDiscount ??
    Math.max(0, data.subtotalAmount - data.discountAmount);
  // B3: ถ้าไม่มีอัตราแต่โหมดไม่ใช่ NONE / มียอด VAT → ใช้ 7% สำรอง (อย่าพิมพ์ป้ายว่าง)
  const vatRate =
    data.vatRate != null && data.vatRate > 0
      ? data.vatRate
      : resolveVatMode(data.vatMode) === VatMode.NONE
        ? undefined
        : data.vatAmount > 0.0001 || resolveVatMode(data.vatMode) !== VatMode.NONE
          ? STANDARD_VAT_PERCENT
          : undefined;

  await generateSalesCommercialPdf({
    pageId: "sales-invoice-pdf",
    titleTh: "ใบแจ้งหนี้",
    titleEn: "SALES INVOICE",
    docNo: data.invoiceNo,
    docDate: data.invoiceDate,
    metaThird: { label: "ครบกำหนด", value: data.dueDate },
    infoRows: [
      { label: "ลูกค้า", value: data.customerName },
      { label: "รหัสลูกค้า", value: data.customerCode },
      { label: "อ้างอิง SO", value: data.salesOrderNo },
      { label: "อ้างอิง DO", value: data.deliveryOrderNo },
      { label: "เงื่อนไขชำระ", value: data.paymentTerm },
      { label: "รูปแบบ VAT", value: data.vatModeLabel || "—" },
      {
        label: "อัตรา VAT",
        value: vatRate != null ? `${vatRate}%` : "ไม่คิด VAT",
      },
      { label: "ครบกำหนด", value: data.dueDate },
    ],
    items: data.items,
    withPrices: true,
    subtotalAmount: data.subtotalAmount,
    discountAmount: data.discountAmount,
    vatAmount: data.vatAmount,
    totalAmount: data.totalAmount,
    bahtTextAmount: data.totalAmount,
    totalsLines: [
      { label: "ยอดรวมก่อนส่วนลด", value: data.subtotalAmount },
      { label: "ส่วนลดท้ายบิล", value: data.discountAmount },
      { label: "ยอดหลังหักส่วนลด", value: afterDiscount },
      ...advanceDeductionTotalLines(data.vatMode, data.advanceDeductions ?? []),
      { label: vatAmountLabel(vatRate), value: data.vatAmount },
      { label: "ยอดสุทธิ", value: data.totalAmount, grand: true },
    ],
    remark: data.remark,
    signatures: [
      {
        title: "ผู้ออกบิล",
        name: data.preparedBy?.name,
        signatureDataUrl: preparedSignature,
      },
      "ผู้ตรวจสอบ",
      "ลูกค้า",
    ],
  });
}
