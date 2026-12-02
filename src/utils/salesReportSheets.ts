import dayjs from "dayjs";

import { REPORT_EXPORT_ROW_CAP } from "@/lib/api/sales-reports";
import {
  type ArAgingRow,
  type ArAgingSummary,
} from "@/types/sales-reports";
import { SALES_INVOICE_PAYMENT_STATUS_LABEL } from "@/types/sales-invoices";
import { PAYMENT_TERM_TYPE_LABEL } from "@/types/payment-terms";
import { describeDueCountdown, dueCountdownText } from "@/utils/arDueCountdown";
import type {
  TabularExcelColumn,
  TabularPdfColumn,
  TabularReport,
} from "@/utils/downloadTabularReport";

/**
 * แปลงรายงานสถานะลูกหนี้เป็นตารางสำหรับ Excel + PDF
 *
 * หัวคอลัมน์ยึดตาม CSV ที่ backend สร้าง (`reports.service.ts`) ไฟล์ทุกแบบจะได้คอลัมน์เดียวกัน
 * ต่างกันแค่ CSV พิมพ์รหัสดิบ (UNPAID, CREDIT) ส่วนสองแบบนี้แปลงเป็นป้ายภาษาไทยให้อ่านได้
 *
 * แถว "รวม" บวกจากแถวที่อยู่ในตารางเอง ไม่ใช้ summary ของ backend — summary ของรายงานลูกหนี้
 * นับใบแจ้งหนี้ที่ชำระครบแล้วด้วย ถ้าเอามาวางใต้ตารางที่มีแต่ใบค้าง เลขจะไม่ตรงกับแถวข้างบน
 */

export type SalesReportExportContext = {
  dateFrom?: string;
  dateTo?: string;
  /** ตัวกรองอื่นที่ผู้ใช้เลือก เช่น "ลูกค้า: บริษัท ก" — พิมพ์ลงหัวรายงาน */
  filters: string[];
  total: number;
  truncated: boolean;
};

/** 01/10/2569 — วัน/เดือน/ปี พ.ศ. เหมือนรายงานตัวอื่น */
function formatBeDate(isoDate?: string | null) {
  if (!isoDate) return "";
  const d = dayjs(isoDate);
  if (!d.isValid()) return isoDate;
  return d.format("DD/MM/BBBB");
}

function formatMoney(value: string | number | null | undefined) {
  const n = Number(value ?? 0);
  if (Number.isNaN(n)) return "";
  return n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function sum(values: Array<string | number | null | undefined>) {
  return values.reduce<number>((acc, value) => acc + (Number(value ?? 0) || 0), 0);
}

function baseMeta(context: SalesReportExportContext, unit: string) {
  return [
    context.dateFrom && context.dateTo
      ? `ช่วงวันที่: ${formatBeDate(context.dateFrom)} – ${formatBeDate(context.dateTo)}`
      : "ช่วงวันที่: ทุกช่วงวันที่",
    `วันที่ออกรายงาน: ${formatBeDate(dayjs().format("YYYY-MM-DD"))} ${dayjs().format("HH:mm")}`,
    ...context.filters,
    `จำนวนทั้งหมด: ${context.total.toLocaleString("th-TH")} ${unit}`,
  ];
}

function baseNotes(context: SalesReportExportContext) {
  return context.truncated
    ? [
        `แสดงเฉพาะ ${REPORT_EXPORT_ROW_CAP.toLocaleString("th-TH")} รายการแรก — กรองช่วงวันที่ให้แคบลงเพื่อดูครบทุกรายการ`,
      ]
    : [];
}

function stamp(context: SalesReportExportContext) {
  return context.dateFrom && context.dateTo
    ? `${context.dateFrom}-${context.dateTo}`
    : dayjs().format("YYYY-MM-DD");
}

// ---------- รายงานสถานะลูกหนี้ (P1.7.7) ----------

/** ลำดับเดียวกับตารางหน้าเว็บ — ลูกค้าแยกรหัส/ชื่อเป็นสองช่อง (PDF รวมเป็นช่องเดียว) */
const AR_HEADERS = [
  "ลำดับ",
  "เลขที่ใบแจ้งหนี้",
  "รหัสลูกค้า",
  "ชื่อลูกค้า",
  "ยอดรวม",
  "ชำระแล้ว",
  "คงค้าง",
  "สถานะชำระเงิน",
  "ประเภทการชำระเงิน",
  "วันที่ออกใบแจ้งหนี้",
  "วันที่ครบกำหนด",
  "อายุหนี้",
];

const AR_EXCEL_COLUMNS: TabularExcelColumn[] = [
  { type: "number" },
  { type: "text", wrap: false },
  { type: "text", wrap: false },
  { type: "text" },
  { type: "money" },
  { type: "money" },
  { type: "money" },
  { type: "center" },
  { type: "center", wrap: true },
  { type: "date" },
  { type: "date" },
  { type: "center" },
];

/**
 * รวม 746px — ความกว้างวัดจากข้อความจริงด้วย Sarabun ขนาดเดียวกับ PDF (ข้อมูล 9.5px, ตัวเลข 9px + padding 12px)
 * วันที่ 62 · SI-20260727-004 84 · "ชำระบางส่วน" 64 · "เกินกำหนด 120 วัน" 82 · เงินหลักล้าน 62 (หลักสิบล้านต้อง 69 — ยอดลูกหนี้ต่อใบไม่ถึง)
 * ต่ำกว่า 62 วันที่จะตกบรรทัดเป็น "01/09/256" + "9"
 *
 * คอลัมน์ข้อความแรกที่ไม่จัดกลาง (lead = เลขที่ใบแจ้งหนี้) ได้ padding ซ้าย 18px ในแถวรายละเอียด
 * (`tabularReportPdf.ts` `tr.detail td.lead`) จึงต้องกว้างกว่าที่วัด: 84 + 12 + เผื่อ 8 = 104
 * ลูกค้า / สถานะ / ประเภท / อายุหนี้ ตัดบรรทัดได้ แถวสูงขึ้นแต่ไม่ล้นหน้า
 */
const AR_PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 28, align: "center" },
  { header: "เลขที่ใบแจ้งหนี้", cells: [1], width: 104 },
  { header: "ลูกค้า", cells: [2, 3], width: 92 },
  { header: "ยอดรวม", cells: [4], width: 62, numeric: true },
  { header: "ชำระแล้ว", cells: [5], width: 62, numeric: true },
  { header: "คงค้าง", cells: [6], width: 62, numeric: true },
  { header: "สถานะชำระ", cells: [7], width: 64, align: "center" },
  // หัวตาราง PDF ไม่ตัดบรรทัด (ellipsis) — ใช้ชื่อสั้นของ "ประเภทการชำระเงิน" / "วันที่ครบกำหนด"
  { header: "ประเภทชำระ", cells: [8], width: 66, align: "center" },
  { header: "วันที่ออก", cells: [9], width: 62, align: "center" },
  { header: "ครบกำหนด", cells: [10], width: 62, align: "center" },
  { header: "อายุหนี้", cells: [11], width: 82, align: "center" },
];

export function toArAgingSheet(
  rows: ArAgingRow[],
  summary: ArAgingSummary,
  context: SalesReportExportContext,
): TabularReport {
  const body = rows.map((row, index) => [
    String(index + 1),
    row.invoiceNo,
    row.customerCode ?? "",
    row.customerName ?? "",
    formatMoney(row.totalAmount),
    formatMoney(row.paidAmount),
    formatMoney(row.outstandingAmount),
    SALES_INVOICE_PAYMENT_STATUS_LABEL[row.paymentStatus] ?? row.paymentStatus,
    row.paymentTermType ? PAYMENT_TERM_TYPE_LABEL[row.paymentTermType] ?? row.paymentTermType : "",
    formatBeDate(row.invoiceDate),
    formatBeDate(row.dueDate),
    dueCountdownText(describeDueCountdown(row)),
  ]);
  const totalRow = [
    "",
    "รวม",
    "",
    "",
    formatMoney(sum(rows.map((r) => r.totalAmount))),
    formatMoney(sum(rows.map((r) => r.paidAmount))),
    formatMoney(sum(rows.map((r) => r.outstandingAmount))),
    "",
    "",
    "",
    "",
    "",
  ];
  const notes = baseNotes(context);
  return {
    // ชื่อเดียวกับหน้าจอ / เมนู
    title: "รายงานสถานะลูกหนี้",
    subtitle: "Accounts Receivable Status Report",
    filename: `ar-aging-report-${stamp(context)}`,
    plainMeta: true,
    meta: [
      ...baseMeta(context, "ใบ"),
      `ยอดค้างตามอายุหนี้: ยังไม่ครบกำหนด ${formatMoney(summary.notDueAmount)} · 1-30 วัน ${formatMoney(summary.bucket1To30)} · 31-60 วัน ${formatMoney(summary.bucket31To60)} · 61-90 วัน ${formatMoney(summary.bucket61To90)} · เกิน 90 วัน ${formatMoney(summary.bucketOver90)}${
        Number(summary.noDueDateAmount ?? 0) ? ` · ไม่ระบุวันครบกำหนด ${formatMoney(summary.noDueDateAmount)}` : ""
      } บาท`,
    ],
    notes: notes.length ? notes : undefined,
    headers: AR_HEADERS,
    rows: [...body, totalRow],
    groupRows: [body.length],
    pdfColumns: AR_PDF_COLUMNS,
    excelColumns: AR_EXCEL_COLUMNS,
  };
}
