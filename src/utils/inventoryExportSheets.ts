import dayjs from "dayjs";

import { formatErpDate, formatErpTime } from "@/lib/datetime/erp-timezone";
import {
  LOT_EXPIRY_STATUS_LABEL,
  resolveStockMovementTypeLabel,
  type InventoryLotBalanceRow,
  type LotExpiryStatus,
  type StockBalanceByItemRow,
  type StockBalanceRow,
  type StockMovementRow,
} from "@/types/inventory";
import type {
  TabularPdfColumn,
  TabularReport,
} from "@/utils/downloadTabularReport";
import {
  describeReferenceDoc,
  describeStockMovement,
} from "@/utils/stock-movement-display";

function formatQtyText(value?: string | number | null): string {
  if (value === undefined || value === null || value === "") {
    return "0";
  }
  const num = Number(value);
  if (Number.isNaN(num)) {
    return "-";
  }
  return num.toLocaleString("th-TH", { maximumFractionDigits: 3 });
}

function formatMoneyText(value?: string | number | null): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) {
    return "0.00";
  }
  return num.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatThaiDate(value?: string): string {
  if (!value) {
    return "-";
  }
  return dayjs(value).format("DD/MM/BBBB");
}

function exportedAtLine(): string {
  return `วันที่ส่งออก: ${dayjs().format("DD/MM/BBBB HH:mm")}`;
}

export type InventoryScopeTag = "rm" | "fg" | "all";

export function resolveInventoryScopeTag(isFinishedGood?: boolean): InventoryScopeTag {
  if (isFinishedGood === true) return "fg";
  if (isFinishedGood === false) return "rm";
  return "all";
}

// ─── 1A. Stock Balances: รวมต่อสินค้า (by-item) ───────────────────────────────
// ความกว้างรวม = 746px (TABLE_WIDTH ใน tabularReportPdf)
const STOCK_BALANCE_BY_ITEM_PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 36, align: "center" },
  { header: "สินค้า", cells: [1, 2], width: 220 },
  { header: "หมวดสินค้า", cells: [3], width: 96 },
  { header: "หน่วย", cells: [4], width: 44, align: "center" },
  { header: "คงเหลือรวม", cells: [5], width: 82, numeric: true },
  { header: "พร้อมใช้", cells: [6], width: 82, numeric: true },
  { header: "จอง", cells: [7], width: 68, numeric: true },
  { header: "คลัง", cells: [8], width: 40, align: "center" },
  { header: "ตำแหน่ง", cells: [9], width: 42, align: "center" },
  { header: "ขั้นต่ำ", cells: [10], width: 36, numeric: true },
];

export function toStockBalancesByItemSheet(
  rows: StockBalanceByItemRow[],
  options: {
    title: string;
    scopeTag: InventoryScopeTag;
    meta?: string[];
  },
): TabularReport {
  return {
    title: `${options.title} — รวมต่อสินค้า`,
    filename: `stock-balances-${options.scopeTag}-by-item-${dayjs().format("YYYYMMDD-HHmm")}`,
    meta: [
      exportedAtLine(),
      ...(options.meta ?? []),
      `ทั้งหมด ${rows.length.toLocaleString("th-TH")} รายการสินค้า`,
    ],
    headers: [
      "ลำดับ",
      "รหัสสินค้า",
      "ชื่อสินค้า",
      "หมวดสินค้า",
      "หน่วย",
      "คงเหลือรวม",
      "พร้อมใช้",
      "จอง",
      "คลัง",
      "ตำแหน่ง",
      "ขั้นต่ำ",
    ],
    rows: rows.map((row, index) => [
      String(index + 1),
      row.itemCode,
      row.itemNameTh,
      row.itemCategoryName ?? "-",
      row.unitCode ?? "-",
      formatQtyText(row.totalQuantityOnHand),
      formatQtyText(row.totalQuantityAvailable),
      formatQtyText(row.totalQuantityReserved),
      String(row.warehouseCount),
      String(row.locationCount),
      row.minimumStockQty ? formatQtyText(row.minimumStockQty) : "-",
    ]),
    pdfColumns: STOCK_BALANCE_BY_ITEM_PDF_COLUMNS,
  };
}

// ─── 1B. Stock Balances: รายละเอียดคลัง (detail) ────────────────────────────
const STOCK_BALANCE_DETAIL_PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 34, align: "center" },
  { header: "สินค้า", cells: [1, 2], width: 162 },
  { header: "คลัง / ตำแหน่ง", cells: [4, 5], width: 118 },
  { header: "หน่วย", cells: [7], width: 38, align: "center" },
  { header: "คงเหลือ", cells: [8], width: 70, numeric: true },
  { header: "พร้อมใช้", cells: [9], width: 70, numeric: true },
  { header: "Hold", cells: [10], width: 60, numeric: true },
  { header: "บล็อก", cells: [11], width: 56, numeric: true },
  { header: "จอง", cells: [12], width: 58, numeric: true },
  { header: "ต้นทุนเฉลี่ย", cells: [13], width: 80, numeric: true },
];

export function toStockBalancesDetailSheet(
  rows: StockBalanceRow[],
  options: {
    title: string;
    scopeTag: InventoryScopeTag;
    meta?: string[];
  },
): TabularReport {
  return {
    title: `${options.title} — รายละเอียดคลัง`,
    filename: `stock-balances-${options.scopeTag}-detail-${dayjs().format("YYYYMMDD-HHmm")}`,
    meta: [
      exportedAtLine(),
      ...(options.meta ?? []),
      `ทั้งหมด ${rows.length.toLocaleString("th-TH")} รายการ`,
    ],
    headers: [
      "ลำดับ",
      "รหัสสินค้า",
      "ชื่อสินค้า",
      "หมวดสินค้า",
      "รหัสคลัง",
      "รหัสตำแหน่ง",
      "ชื่อตำแหน่ง",
      "หน่วย",
      "คงเหลือ",
      "พร้อมใช้",
      "รอตรวจ (Hold)",
      "ถูกบล็อก",
      "จอง",
      "ต้นทุนเฉลี่ย",
    ],
    rows: rows.map((row, index) => [
      String(index + 1),
      row.itemCode,
      row.itemNameTh,
      row.itemCategoryName ?? "-",
      row.warehouseCode,
      row.locationCode,
      row.locationName ?? "-",
      row.unitCode ?? "-",
      formatQtyText(row.quantityOnHand),
      formatQtyText(row.quantityAvailable),
      formatQtyText(row.quantityOnHold),
      formatQtyText(row.quantityBlocked),
      formatQtyText(row.quantityReserved),
      formatQtyText(row.averageCost),
    ]),
    pdfColumns: STOCK_BALANCE_DETAIL_PDF_COLUMNS,
  };
}

// ─── 2. Inventory Lots ──────────────────────────────────────────────────────
const INVENTORY_LOTS_PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 30, align: "center" },
  { header: "Lot", cells: [1], width: 86 },
  { header: "รับเข้า", cells: [2], width: 58, align: "center" },
  { header: "สินค้า", cells: [3, 4], width: 138 },
  { header: "คลัง / ตำแหน่ง", cells: [5, 6], width: 96 },
  { header: "คงเหลือ", cells: [7], width: 62, numeric: true },
  { header: "พร้อมใช้", cells: [8], width: 62, numeric: true },
  { header: "หน่วย", cells: [9], width: 34, align: "center" },
  { header: "หมดอายุ", cells: [10, 11], width: 68 },
  { header: "สถานะ / QC", cells: [12, 13], width: 58 },
  { header: "เอกสารต้นทาง", cells: [14], width: 54 },
];

export function toInventoryLotsSheet(
  rows: InventoryLotBalanceRow[],
  options: {
    title: string;
    scopeTag: InventoryScopeTag;
    meta?: string[];
  },
): TabularReport {
  return {
    title: options.title,
    filename: `inventory-lots-${options.scopeTag}-${dayjs().format("YYYYMMDD-HHmm")}`,
    meta: [
      exportedAtLine(),
      ...(options.meta ?? []),
      `ทั้งหมด ${rows.length.toLocaleString("th-TH")} รายการ`,
    ],
    headers: [
      "ลำดับ",
      "Lot",
      "วันที่รับเข้า",
      "รหัสสินค้า",
      "ชื่อสินค้า",
      "รหัสคลัง",
      "ตำแหน่ง",
      "คงเหลือ",
      "พร้อมใช้",
      "หน่วย",
      "วันหมดอายุ",
      "สถานะหมดอายุ",
      "สถานะ Lot",
      "ผล QC / COA",
      "เอกสารต้นทาง",
    ],
    rows: rows.map((row, index) => {
      const expiryKey = (row.expiryStatus ?? "UNKNOWN") as LotExpiryStatus;
      const expiryLabel = LOT_EXPIRY_STATUS_LABEL[expiryKey] ?? expiryKey;
      const qcText = [
        row.qcStatus ? `QC ${row.qcStatus}` : "",
        row.coaReference ? `COA ${row.coaReference}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

      return [
        String(index + 1),
        row.lotNo,
        formatThaiDate(row.receivedDate),
        row.itemCode,
        row.itemNameTh,
        row.warehouseCode,
        row.locationName ? `${row.locationCode} — ${row.locationName}` : row.locationCode,
        formatQtyText(row.baseQuantityOnHand ?? row.quantityOnHand),
        formatQtyText(row.baseQuantityAvailable ?? row.quantityAvailable),
        row.baseUnitCode ?? row.unitCode ?? "-",
        formatThaiDate(row.expiryDate),
        row.daysUntilExpiry != null
          ? `${expiryLabel} (${row.daysUntilExpiry} วัน)`
          : expiryLabel,
        row.lotStatus ?? "-",
        qcText || "-",
        row.sourceDocumentNo ?? "-",
      ];
    }),
    pdfColumns: INVENTORY_LOTS_PDF_COLUMNS,
  };
}

// ─── 3. Stock Movements ─────────────────────────────────────────────────────
const STOCK_MOVEMENTS_PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 28, align: "center" },
  { header: "วันเวลา", cells: [1, 2], width: 58 },
  { header: "ประเภท / รายการ", cells: [3, 4], width: 102 },
  { header: "สินค้า", cells: [5, 6], width: 120 },
  { header: "คลัง", cells: [7, 8], width: 64 },
  { header: "เข้า", cells: [9], width: 52, numeric: true },
  { header: "ออก", cells: [10], width: 52, numeric: true },
  { header: "หน่วย", cells: [11], width: 32, align: "center" },
  { header: "มูลค่า", cells: [12], width: 58, numeric: true },
  { header: "คงเหลือ", cells: [14], width: 56, numeric: true },
  { header: "Lot / เอกสาร", cells: [15, 16], width: 74 },
  { header: "ผู้ทำรายการ", cells: [17], width: 50 },
];

export function toStockMovementsSheet(
  rows: StockMovementRow[],
  options: {
    title: string;
    scopeTag: InventoryScopeTag;
    meta?: string[];
  },
): TabularReport {
  return {
    title: options.title,
    filename: `stock-movements-${options.scopeTag}-${dayjs().format("YYYYMMDD-HHmm")}`,
    meta: [
      exportedAtLine(),
      ...(options.meta ?? []),
      `ทั้งหมด ${rows.length.toLocaleString("th-TH")} รายการ`,
    ],
    headers: [
      "ลำดับ",
      "วันที่",
      "เวลา",
      "ประเภท",
      "รายการ",
      "รหัสสินค้า",
      "ชื่อสินค้า",
      "คลัง",
      "ตำแหน่ง",
      "จำนวนเข้า",
      "จำนวนออก",
      "หน่วยนับ",
      "มูลค่า (บาท)",
      "ต้นทุน",
      "ยอดคงเหลือหลังรายการ",
      "Lot",
      "เอกสารอ้างอิง",
      "ผู้ทำรายการ",
    ],
    rows: rows.map((row, index) => {
      const desc = describeStockMovement(row);
      const ref = describeReferenceDoc(row);
      const revenue = Number(row.revenueAmount) || 0;
      const expense = Number(row.expenseAmount) || 0;
      const moneyValue =
        revenue > 0
          ? formatMoneyText(revenue)
          : expense > 0
            ? formatMoneyText(expense)
            : "-";
      const qtyIn = Number(row.quantityIn) || 0;
      const qtyOut = Number(row.quantityOut) || 0;

      return [
        String(index + 1),
        formatErpDate(row.movementDate),
        formatErpTime(row.createdAt ?? row.movementDate),
        resolveStockMovementTypeLabel(row),
        row.remark?.trim() ? `${desc.name} (${row.remark.trim()})` : desc.name,
        row.itemCode,
        row.itemNameTh,
        row.warehouseCode,
        row.locationCode,
        qtyIn > 0 ? formatQtyText(row.quantityIn) : "-",
        qtyOut > 0 ? formatQtyText(row.quantityOut) : "-",
        row.unitCode ?? "-",
        moneyValue,
        formatMoneyText(row.amount),
        formatQtyText(row.balanceQuantityAfter),
        row.lotNo ?? "-",
        ref ? [ref.typeLabel, ref.docNo].filter(Boolean).join(" ") : "-",
        row.createdByName ?? "-",
      ];
    }),
    pdfColumns: STOCK_MOVEMENTS_PDF_COLUMNS,
  };
}
