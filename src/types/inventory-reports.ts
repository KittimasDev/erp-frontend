/** รายงานคลังสินค้า 3 ตัว (รายงาน → สินค้าคงคลัง) — ตรงกับ backend `reports/inventory-reports` */

export type InventoryReportEnvelope<T> = { message: string; data: T };

type PageQuery = {
  page?: number;
  limit?: number;
  q?: string;
  warehouseId?: string;
};

export type GoodsReceiptTypeFilter =
  | "PURCHASE"
  | "RAW_TIRE_PURCHASE"
  | "PRODUCTION"
  | "CUSTOMER_RETURN"
  | "OIL_RECEIVING"
  | "OTHER";

export type GoodsReceiptReportQuery = PageQuery & {
  dateFrom?: string;
  dateTo?: string;
  itemType?: string;
  itemCategoryId?: string;
  receiptType?: GoodsReceiptTypeFilter;
};

export type AvailableFgQcFilter =
  | "ALL"
  | "APPROVED"
  | "PENDING"
  | "HOLD"
  | "REJECTED";
export type AvailableFgProductStatusFilter = "ALL" | "READY" | "NOT_READY";

export type AvailableFgReportQuery = PageQuery & {
  asOfDate?: string;
  lotNo?: string;
  qcStatus?: AvailableFgQcFilter;
  productStatus?: AvailableFgProductStatusFilter;
};

export type InventoryStockStatusFilter = "ALL" | "NORMAL" | "HOLD" | "REJECT";

export type InventoryBalanceReportQuery = PageQuery & {
  asOfDate?: string;
  itemType?: string;
  itemCategoryId?: string;
  lotNo?: string;
  stockStatus?: InventoryStockStatusFilter;
};

export type InventoryUnitTotal = {
  unitCode: string;
  quantityOnHand: string;
  quantityReserved: string;
  quantityAvailable: string;
};

export type GoodsReceiptUnitTotal = { unitCode: string; quantity: string };

export type GoodsReceiptReportRow = {
  seq: number;
  receivedAt: string;
  documentNo: string;
  receiptType: string;
  receiptTypeLabel: string;
  referenceText: string;
  sourceName: string;
  itemCode: string;
  itemName: string;
  itemTypeLabel: string;
  itemCategoryName: string;
  lotNo: string;
  warehouseName: string;
  quantity: string;
  unitCode: string;
  recordedBy: string;
};

export type GoodsReceiptReportPage = {
  dateFrom: string;
  dateTo: string;
  total: number;
  page: number;
  limit: number;
  totals: GoodsReceiptUnitTotal[];
  items: GoodsReceiptReportRow[];
};
export type GoodsReceiptReportExport = Omit<
  GoodsReceiptReportPage,
  "page" | "limit"
>;

export type AvailableFgReportRow = {
  seq: number;
  itemCode: string;
  itemName: string;
  lotNo: string;
  manufacturingDate: string | null;
  warehouseName: string;
  qcStatus: string;
  qcStatusLabel: string;
  quantityOnHand: string;
  quantityReserved: string;
  quantityAvailable: string;
  unitCode: string;
  productStatus: "READY" | "NOT_READY";
  productStatusLabel: string;
};

export type AvailableFgGroup = {
  itemCode: string;
  itemName: string;
  unitCode: string;
  quantityOnHand: string;
  quantityReserved: string;
  quantityAvailable: string;
};

export type AvailableFgReportPage = {
  asOfDate: string;
  total: number;
  page: number;
  limit: number;
  totals: InventoryUnitTotal[];
  items: AvailableFgReportRow[];
  /** ยอดรวมต่อสินค้า-หน่วย ทุกหน้า — ใช้เป็นแถวหัวกลุ่ม */
  groups: AvailableFgGroup[];
};
export type AvailableFgReportExport = Omit<
  AvailableFgReportPage,
  "page" | "limit"
>;

export type InventoryBalanceReportRow = {
  seq: number;
  asOfDate: string;
  itemType: string;
  itemTypeLabel: string;
  itemCategoryName: string;
  itemCode: string;
  itemName: string;
  warehouseName: string;
  lotNo: string;
  stockStatus: "NORMAL" | "HOLD" | "REJECT";
  stockStatusLabel: string;
  quantityOnHand: string;
  quantityReserved: string;
  quantityAvailable: string;
  unitCode: string;
  lastMovementAt: string | null;
};

export type InventoryBalanceReportPage = {
  asOfDate: string;
  total: number;
  page: number;
  limit: number;
  totals: InventoryUnitTotal[];
  items: InventoryBalanceReportRow[];
  /** ยอดรวมต่อสินค้า-หน่วย ทุกหน้า — ใช้เป็นแถวหัวกลุ่ม */
  groups: AvailableFgGroup[];
};
export type InventoryBalanceReportExport = Omit<
  InventoryBalanceReportPage,
  "page" | "limit"
>;
