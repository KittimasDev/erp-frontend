/**
 * Frontend path → Permission Matrix screenCode(s).
 * Longest prefix wins. Keep in sync with AppHeader menus + permission-seed routePath.
 */

import { isFgInventoryScope } from "@/components/inventory/inventory-page-copy";

type ScreenRouteRule = {
  /** Pathname prefix (no query). Match path === prefix or path.startsWith(prefix + "/") */
  prefix: string;
  screenCodes: string[];
  /** Optional query that must match (all keys) for this rule to apply */
  query?: Record<string, string>;
};

/**
 * More specific prefixes first. FG variants with query come before bare inventory paths.
 */
const SCREEN_ROUTE_RULES: ScreenRouteRule[] = [
  // Dashboards
  { prefix: "/dashboard/executive", screenCodes: ["EXECUTIVE_DASHBOARD"] },
  { prefix: "/inventory/dashboard", screenCodes: ["WAREHOUSE_DASHBOARD"] },
  { prefix: "/receiving/dashboard", screenCodes: ["RAW_TIRE_DASHBOARD"] },

  // Raw tire
  {
    prefix: "/warehouse/stock-posting-approvals",
    screenCodes: ["STOCK_POSTING_APPROVALS"],
  },
  {
    prefix: "/weighbridge/floor-scale-tickets",
    screenCodes: ["FLOOR_SCALE_TICKETS"],
  },
  {
    prefix: "/receiving/production-output/stock-requests",
    screenCodes: ["PRODUCTION_OUTPUT_STOCK_REQUESTS"],
  },
  {
    prefix: "/production-output/stock-requests",
    screenCodes: ["PRODUCTION_OUTPUT_STOCK_REQUESTS"],
  },
  {
    prefix: "/receiving/pending-production-output",
    screenCodes: ["PENDING_PRODUCTION_OUTPUT"],
  },
  {
    prefix: "/production-output/pending-tickets",
    screenCodes: ["PENDING_PRODUCTION_OUTPUT"],
  },
  { prefix: "/receiving", screenCodes: ["RECEIVING"] },
  {
    prefix: "/raw-tire-purchase/receipts",
    screenCodes: ["RECEIVING"],
  },

  // RM / FG inventory (query-sensitive first)
  {
    prefix: "/inventory/stock-balances",
    query: { isFinishedGood: "true" },
    screenCodes: ["FG_STOCK_BALANCES"],
  },
  {
    prefix: "/inventory/lots",
    query: { isFinishedGood: "true" },
    screenCodes: ["FG_INVENTORY_LOTS"],
  },
  {
    prefix: "/inventory/stock-movements",
    query: { isFinishedGood: "true" },
    screenCodes: ["FG_STOCK_MOVEMENTS"],
  },
  { prefix: "/inventory/stock-balances", screenCodes: ["STOCK_BALANCES"] },
  { prefix: "/inventory/lots", screenCodes: ["INVENTORY_LOTS"] },
  { prefix: "/inventory/chemical-lots", screenCodes: ["INVENTORY_LOTS"] },
  { prefix: "/inventory/chemical-issues", screenCodes: ["MATERIAL_ISSUES"] },
  {
    prefix: "/inventory/material-issues",
    screenCodes: ["MATERIAL_ISSUES"],
  },
  {
    prefix: "/inventory/tire-prep-issues",
    screenCodes: ["TIRE_PREP_ISSUES"],
  },
  /*
    หน้า hub ด้านล่าง (issues / stock-control / warehouse/approvals)
    เป็นหน้าการ์ดนำทางล้วน ไม่มี query ไม่มีข้อมูล — ต้องรับ screenCode ของลูกด้วย
    ไม่งั้นคนที่ได้สิทธิ์แค่หน้าลูกหน้าเดียวจะเห็นเมนู hub แต่กดเข้าไปโดน AccessDenied
    ไม่ได้เปิดหน้าข้อมูลเพิ่ม: prefix ของหน้าลูกยาวกว่าและถูกจัดเรียงมาก่อน
    อีกทั้งไม่มี route ไหนอยู่ใต้ prefix ของ hub เลย
  */
  {
    prefix: "/inventory/issues",
    screenCodes: [
      "INVENTORY_ISSUES",
      "MATERIAL_ISSUES",
      "TIRE_PREP_ISSUES",
    ],
  },
  {
    prefix: "/inventory/stock-transfers",
    screenCodes: ["STOCK_TRANSFERS"],
  },
  {
    prefix: "/inventory/stock-control",
    screenCodes: ["STOCK_CONTROL", "STOCK_COUNTS", "STOCK_ADJUSTMENTS"],
  },
  { prefix: "/inventory/stock-counts", screenCodes: ["STOCK_COUNTS"] },
  {
    prefix: "/inventory/stock-adjustments",
    screenCodes: ["STOCK_ADJUSTMENTS"],
  },
  {
    prefix: "/inventory/stock-movements",
    screenCodes: ["STOCK_MOVEMENTS"],
  },
  {
    prefix: "/goods-receipts",
    screenCodes: ["GOODS_RECEIPTS"],
  },
  {
    prefix: "/warehouse/approvals",
    screenCodes: [
      "WAREHOUSE_APPROVALS",
      "STOCK_POSTING_APPROVALS",
      "PRODUCTION_OUTPUT_APPROVALS",
    ],
  },

  // Production
  {
    prefix: "/warehouse/production-output-approvals",
    screenCodes: ["PRODUCTION_OUTPUT_APPROVALS"],
  },
  {
    prefix: "/production/output-stock-requests",
    screenCodes: ["PRODUCTION_OUTPUT_STOCK_REQUESTS"],
  },
  {
    prefix: "/production/production-requests",
    screenCodes: ["PRODUCTION_REQUESTS"],
  },
  {
    prefix: "/production/dashboard",
    screenCodes: ["PRODUCTION_DASHBOARD"],
  },
  {
    prefix: "/production/control-room",
    screenCodes: ["CONTROL_ROOM_DASHBOARD"],
  },
  {
    prefix: "/production/schedule",
    // แท็บ "รอบผลิตจริง" ในหน้านี้ใช้สิทธิ์ PRODUCTION_CYCLES — คนที่มีสิทธิ์เฉพาะรอบต้องเข้าหน้าได้
    screenCodes: ["PRODUCTION_SCHEDULE", "PRODUCTION_CYCLES"],
  },
  {
    prefix: "/production/production-orders",
    screenCodes: ["PRODUCTION_ORDERS"],
  },
  {
    prefix: "/production/cycles",
    screenCodes: ["PRODUCTION_CYCLES"],
  },
  {
    prefix: "/production/machine-integration",
    screenCodes: ["MACHINE_DEVICES"],
  },
  {
    prefix: "/production/tire-prep-stages",
    screenCodes: ["TIRE_PREP_STAGES"],
  },
  { prefix: "/production/rcb-processing", screenCodes: ["RCB_PROCESSING"] },
  {
    // หน้าใหม่ยอมรับ screen code ของสองหน้าเดิมด้วย เพื่อไม่ให้ใครหลุดสิทธิ์ข้ามคืน
    prefix: "/production/material-conversions",
    screenCodes: [
      "MATERIAL_CONVERSIONS",
      "TIRE_PREP_STAGES",
      "RCB_PROCESSING",
    ],
  },
  {
    prefix: "/masters/production-formulas",
    screenCodes: ["PRODUCTION_FORMULAS"],
  },
  {
    prefix: "/masters/material-conversion-routes",
    screenCodes: ["MATERIAL_CONVERSION_ROUTES"],
  },

  // FG ops — create-from-* อนุญาตเข้าด้วย screen ที่เกี่ยวข้องใน flow ขาย
  // (ยาวกว่า / มาก่อน rule ทั่วไปด้านล่าง)
  {
    prefix: "/pickings/create-from-sales-order",
    screenCodes: ["PICKINGS", "SALES_ORDERS", "SALES_STOCK_VERIFICATION"],
  },
  {
    prefix: "/packings/create-from-picking",
    screenCodes: ["PACKINGS", "PICKINGS", "SALES_ORDERS"],
  },
  {
    prefix: "/delivery-orders/create-from-packing",
    screenCodes: ["DELIVERY_ORDERS", "PACKINGS", "SALES_ORDERS"],
  },
  {
    prefix: "/sales-invoices/create-from-delivery",
    screenCodes: [
      "SALES_INVOICES",
      "SALES_INVOICES_PENDING",
      "DELIVERY_ORDERS",
      "SALES_ORDERS",
    ],
  },
  { prefix: "/pickings", screenCodes: ["PICKINGS"] },
  { prefix: "/packings", screenCodes: ["PACKINGS"] },
  { prefix: "/dispatch-orders", screenCodes: ["DISPATCH_ORDERS"] },

  // Purchase
  {
    prefix: "/purchase-requests/approvals",
    screenCodes: ["PURCHASE_REQUEST_APPROVALS"],
  },
  {
    prefix: "/purchase_requests",
    screenCodes: ["PURCHASE_REQUESTS"],
  },
  { prefix: "/purchase-requests", screenCodes: ["PURCHASE_REQUESTS"] },
  {
    prefix: "/purchase-orders/approvals",
    screenCodes: ["PURCHASE_ORDER_APPROVALS"],
  },
  { prefix: "/purchase-orders", screenCodes: ["PURCHASE_ORDERS"] },
  { prefix: "/procurement/tracking", screenCodes: ["PROCUREMENT_TRACKING"] },
  { prefix: "/procurement", screenCodes: ["PROCUREMENT_TRACKING"] },

  // Sales
  { prefix: "/customers", screenCodes: ["MASTERS_CUSTOMERS"] },
  {
    prefix: "/customers/sales-orders-in-production",
    screenCodes: ["SALES_ORDERS_IN_PRODUCTION"],
  },
  // หน้าอนุมัติก่อน prefix /quotations (ยาวสุดชนะ) · รายละเอียดใบเสนอราคาเปิดได้ด้วยสิทธิ์อนุมัติ
  {
    prefix: "/quotations/approvals",
    screenCodes: ["QUOTATION_APPROVALS"],
  },
  { prefix: "/quotations", screenCodes: ["QUOTATIONS", "QUOTATION_APPROVALS"] },
  {
    prefix: "/sales-orders/stock-verification",
    screenCodes: ["SALES_STOCK_VERIFICATION", "PICKINGS"],
  },
  {
    prefix: "/sales-orders/approvals",
    screenCodes: ["SALES_ORDER_APPROVALS"],
  },
  { prefix: "/sales-orders", screenCodes: ["SALES_ORDERS"] },
  { prefix: "/delivery-orders", screenCodes: ["DELIVERY_ORDERS"] },
  {
    prefix: "/return-notes/inspections",
    screenCodes: ["RETURN_INSPECTIONS"],
  },
  { prefix: "/return-notes", screenCodes: ["RETURN_NOTES"] },
  {
    prefix: "/sales-invoices/pending",
    screenCodes: ["SALES_INVOICES_PENDING", "FINANCE_AR_INVOICES"],
  },
  { prefix: "/sales-invoices", screenCodes: ["SALES_INVOICES", "FINANCE_AR_INVOICES"] },
  // legacy bookmark/notification → redirect pages under /sales-credit-notes
  {
    prefix: "/sales-credit-notes",
    screenCodes: ["FINANCE_RECEIVABLE_CREDIT_NOTES"],
  },
  { prefix: "/sales-tracking", screenCodes: ["SALES_TRACKING"] },
  { prefix: "/sales/dashboard", screenCodes: ["SALES_DASHBOARD"] },

  // Lab / oil / maintenance
  { prefix: "/laboratory/dashboard", screenCodes: ["LAB_DASHBOARD"] },
  { prefix: "/laboratory/samples", screenCodes: ["LAB_SAMPLES"] },
  { prefix: "/laboratory/specs", screenCodes: ["LAB_SPECS"] },
  { prefix: "/laboratory", screenCodes: ["LAB_SAMPLES"] },
  { prefix: "/oil-tank-farm/tanks", screenCodes: ["OIL_TANKS"] },
  { prefix: "/oil-tank-farm/receivings", screenCodes: ["OIL_RECEIVINGS"] },
  { prefix: "/oil-tank-farm/transfers", screenCodes: ["OIL_TRANSFERS"] },
  { prefix: "/oil-tank-farm/dispatches", screenCodes: ["OIL_DISPATCHES"] },
  { prefix: "/maintenance/equipment", screenCodes: ["EQUIPMENT"] },
  { prefix: "/maintenance/work-orders", screenCodes: ["WORK_ORDERS"] },
  { prefix: "/maintenance/pm-schedules", screenCodes: ["PM_SCHEDULES"] },
  { prefix: "/maintenance/dashboard", screenCodes: ["MAINTENANCE_DASHBOARD"] },
  { prefix: "/maintenance/shutdown-plans", screenCodes: ["MAINTENANCE_SHUTDOWN"] },

  // HRM / finance
  { prefix: "/hrm/dashboard", screenCodes: ["HRM_DASHBOARD"] },
  { prefix: "/hrm/shutdown-plans", screenCodes: ["HRM_SHUTDOWN"] },
  { prefix: "/hrm/shifts", screenCodes: ["HRM_SHIFT"] },
  { prefix: "/hrm/shift-assignments", screenCodes: ["HRM_SHIFT_ASSIGNMENT"] },
  { prefix: "/hrm/payroll", screenCodes: ["HRM_PAYROLL"] },
  { prefix: "/hrm/attendance-devices", screenCodes: ["HRM_ATTENDANCE_DEVICES"] },
  { prefix: "/hrm/attendance", screenCodes: ["HRM_ATTENDANCE"] },
  { prefix: "/hrm/overtime-requests", screenCodes: ["HRM_OVERTIME"] },
  { prefix: "/hrm/leave-requests", screenCodes: ["HRM_LEAVE"] },
  {
    prefix: "/purchase-payments",
    screenCodes: ["FINANCE_PAYABLE_PAYMENT_HISTORY"],
  },
  { prefix: "/finance/dashboard", screenCodes: ["FINANCE_DASHBOARD"] },
  { prefix: "/finance/payables/creditors", screenCodes: ["FINANCE_PAYABLE_CREDITORS"] },
  { prefix: "/finance/payables/advance-requests", screenCodes: ["FINANCE_ADVANCE_REQUESTS"] },
  {
    prefix: "/finance/payables/adjustment-documents",
    screenCodes: ["FINANCE_PAYABLE_ADJUSTMENTS"],
  },
  { prefix: "/finance/payables/ap-invoices", screenCodes: ["FINANCE_AP_INVOICES"] },
  {
    prefix: "/finance/payables/debit-notes",
    screenCodes: ["FINANCE_PAYABLE_DEBIT_NOTES"],
  },
  {
    prefix: "/finance/payables/credit-notes",
    screenCodes: ["FINANCE_PAYABLE_CREDIT_NOTES"],
  },
  {
    prefix: "/finance/payables/billing-and-vouchers",
    screenCodes: ["FINANCE_PAYABLE_BILLING"],
  },
  { prefix: "/finance/payables/billing-notes", screenCodes: ["FINANCE_BILLING_NOTES"] },
  {
    prefix: "/finance/payables/payment-vouchers",
    screenCodes: ["FINANCE_PAYMENT_VOUCHERS"],
  },
  {
    prefix: "/finance/payables/payment-records",
    screenCodes: ["FINANCE_PAYMENT_RECORDS"],
  },
  {
    prefix: "/finance/payables/payment-history",
    screenCodes: ["FINANCE_PAYABLE_PAYMENT_HISTORY"],
  },
  {
    prefix: "/finance/payables/creditor-balances",
    screenCodes: ["FINANCE_CREDITOR_BALANCES"],
  },
  { prefix: "/finance/payables", screenCodes: ["FINANCE_PAYABLES"] },
  {
    prefix: "/finance/receivables/customers",
    screenCodes: ["FINANCE_RECEIVABLE_CUSTOMERS"],
  },
  {
    prefix: "/finance/receivables/sales-tax-documents",
    screenCodes: ["FINANCE_RECEIVABLE_SALES_TAX"],
  },
  // ใบตั้งลูกหนี้ (AR) — สิทธิ์หน้าเดิม SALES_INVOICES* ยังเปิดได้ (backend รับสิทธิ์รหัสใดรหัสหนึ่ง) · prefix ยาวก่อน
  {
    prefix: "/finance/receivables/ar-invoices/create-from-delivery",
    screenCodes: [
      "FINANCE_AR_INVOICES",
      "SALES_INVOICES",
      "SALES_INVOICES_PENDING",
      "DELIVERY_ORDERS",
      "SALES_ORDERS",
    ],
  },
  {
    prefix: "/finance/receivables/ar-invoices/pending",
    screenCodes: ["FINANCE_AR_INVOICES", "SALES_INVOICES_PENDING"],
  },
  {
    prefix: "/finance/receivables/ar-invoices",
    screenCodes: ["FINANCE_AR_INVOICES", "SALES_INVOICES"],
  },
  // ใบวางบิลฝั่งขาย
  {
    prefix: "/finance/receivables/billing-notes",
    screenCodes: ["FINANCE_AR_BILLING_NOTES"],
  },
  { prefix: "/finance/receivables/tax-invoices", screenCodes: ["FINANCE_TAX_INVOICES"] },
  {
    prefix: "/finance/receivables/adjustment-documents",
    screenCodes: ["FINANCE_RECEIVABLE_ADJUSTMENTS"],
  },
  {
    prefix: "/finance/receivables/debit-notes",
    screenCodes: ["FINANCE_RECEIVABLE_DEBIT_NOTES"],
  },
  {
    prefix: "/finance/receivables/credit-notes",
    screenCodes: ["FINANCE_RECEIVABLE_CREDIT_NOTES"],
  },
  {
    prefix: "/finance/receivables/collections-and-receipts",
    screenCodes: ["FINANCE_COLLECTIONS"],
  },
  {
    prefix: "/finance/receivables/payment-receipts",
    screenCodes: ["FINANCE_PAYMENT_RECEIPTS", "FINANCE_RECEIPTS"],
  },
  {
    prefix: "/finance/receivables/advance-receipts",
    screenCodes: ["FINANCE_ADVANCE_RECEIPTS"],
  },
  { prefix: "/finance/receivables/receipts", screenCodes: ["FINANCE_RECEIPTS"] },
  { prefix: "/finance/receivables/refunds", screenCodes: ["FINANCE_REFUNDS"] },
  {
    prefix: "/finance/receivables/payment-history",
    screenCodes: ["FINANCE_RECEIVABLE_PAYMENT_HISTORY"],
  },
  { prefix: "/finance/receivables", screenCodes: ["FINANCE_RECEIVABLES"] },
  { prefix: "/finance/reports/payables", screenCodes: ["FINANCE_REPORT_PAYABLES"] },
  {
    prefix: "/finance/reports/receivables",
    screenCodes: ["FINANCE_REPORT_RECEIVABLES"],
  },
  { prefix: "/finance/reports/payments", screenCodes: ["FINANCE_REPORT_PAYMENTS"] },
  {
    prefix: "/finance/reports/collections",
    screenCodes: ["FINANCE_REPORT_COLLECTIONS"],
  },
  {
    prefix: "/finance/reports/debit-credit-notes",
    screenCodes: ["FINANCE_REPORT_DEBIT_CREDIT_NOTES"],
  },
  { prefix: "/finance/reports/sales-tax", screenCodes: ["FINANCE_REPORT_SALES_TAX"] },
  { prefix: "/finance/reports", screenCodes: ["FINANCE_REPORTS"] },
  { prefix: "/finance", screenCodes: ["FINANCE_HOME"] },

  // Reports
  { prefix: "/reports/receiving", screenCodes: ["REPORTS_RECEIVING"] },
  {
    prefix: "/reports/raw-material-cost",
    screenCodes: ["REPORTS_RAW_MATERIAL_COST"],
  },
  { prefix: "/reports/stock-balance", screenCodes: ["REPORTS_STOCK_BALANCE"] },
  { prefix: "/reports/goods-receipt", screenCodes: ["REPORTS_GOODS_RECEIPT"] },
  {
    prefix: "/reports/available-finished-goods",
    screenCodes: ["REPORTS_AVAILABLE_FG"],
  },
  {
    prefix: "/reports/inventory-balance",
    screenCodes: ["REPORTS_INVENTORY_BALANCE"],
  },
  {
    prefix: "/reports/stock-movements",
    screenCodes: ["REPORTS_STOCK_MOVEMENTS"],
  },
  { prefix: "/reports/sales-by-item", screenCodes: ["REPORTS_SALES_BY_ITEM"] },
  {
    prefix: "/reports/ar-aging",
    screenCodes: ["REPORTS_AR_AGING", "FINANCE_REPORT_RECEIVABLES"],
  },
  {
    prefix: "/reports/journals/purchases",
    screenCodes: ["REPORTS_JOURNAL_PURCHASES"],
  },
  {
    prefix: "/reports/journals/sales",
    screenCodes: ["REPORTS_JOURNAL_SALES", "FINANCE_REPORT_SALES_TAX"],
  },
  {
    prefix: "/reports/journals/receipts",
    screenCodes: ["REPORTS_JOURNAL_RECEIPTS"],
  },
  {
    prefix: "/reports/journals/payments",
    screenCodes: ["REPORTS_JOURNAL_PAYMENTS"],
  },

  // Settings / master
  { prefix: "/settings/permissions", screenCodes: ["PERMISSIONS"] },
  { prefix: "/settings/roles", screenCodes: ["ROLES"] },
  { prefix: "/settings/audit-logs", screenCodes: ["AUDIT_LOGS"] },
  { prefix: "/settings/ai-ocr", screenCodes: ["SETTINGS_AI_OCR"] },
  { prefix: "/case", screenCodes: ["TEMP_CASES"] },
  // ลิงก์เก่าของแท็บลายเซ็น — ต้องไม่ผูก screenCode ไม่งั้น non-admin จะโดน
  // AccessDenied ก่อนที่ UserManagementPage จะได้ redirect ไป /profile
  { prefix: "/users", query: { tab: "signature" }, screenCodes: [] },
  { prefix: "/users", screenCodes: ["USERS", "ROLES", "PERMISSIONS"] },
  {
    prefix: "/masters/company-profile",
    screenCodes: ["MASTERS_COMPANY_PROFILE"],
  },
  { prefix: "/masters/vendors", screenCodes: ["MASTERS_VENDORS"] },
  { prefix: "/masters/items", screenCodes: ["MASTERS_ITEMS"] },
  { prefix: "/masters/chemicals", screenCodes: ["MASTERS_CHEMICALS"] },
  {
    prefix: "/masters/item-categories",
    screenCodes: ["MASTERS_ITEM_CATEGORIES"],
  },
  {
    prefix: "/masters/unit-conversions",
    screenCodes: ["MASTERS_UNIT_CONVERSIONS"],
  },
  { prefix: "/masters/units", screenCodes: ["MASTERS_UNITS"] },
  { prefix: "/masters/gl-accounts", screenCodes: ["MASTERS_GL_ACCOUNTS"] },
  { prefix: "/masters/expense-types", screenCodes: ["MASTERS_EXPENSE_TYPES"] },
  { prefix: "/masters/equipment-types", screenCodes: ["MASTERS_EQUIPMENT_TYPES"] },
  { prefix: "/warehouses", screenCodes: ["WAREHOUSES"] },
  {
    prefix: "/masters/warehouse-types",
    screenCodes: ["MASTERS_WAREHOUSE_TYPES"],
  },
  { prefix: "/warehouse-locations", screenCodes: ["WAREHOUSE_LOCATIONS"] },
  {
    prefix: "/masters/stock-adjustment-types",
    screenCodes: ["MASTERS_STOCK_ADJUSTMENT_TYPES"],
  },
  {
    prefix: "/masters/payment-terms",
    screenCodes: ["MASTERS_PAYMENT_TERMS"],
  },
  { prefix: "/masters/tax-rates", screenCodes: ["MASTERS_TAX_RATES"] },
  {
    prefix: "/masters/purchase-request-types",
    screenCodes: ["MASTERS_PURCHASE_REQUEST_TYPES"],
  },
  { prefix: "/masters/seller-types", screenCodes: ["MASTERS_SELLER_TYPES"] },
  { prefix: "/masters/ntfy-topics", screenCodes: ["MASTERS_NTFY_TOPICS"] },
  { prefix: "/masters/sellers", screenCodes: ["MASTERS_SELLERS"] },
  {
    prefix: "/masters/seller-bank-accounts",
    screenCodes: ["MASTERS_SELLER_BANK_ACCOUNTS"],
  },
  { prefix: "/masters/trucks", screenCodes: ["MASTERS_TRUCKS"] },
  {
    prefix: "/masters/tire-classifications",
    screenCodes: ["MASTERS_TIRE_CLASSIFICATIONS"],
  },
  {
    prefix: "/masters/raw-tire-price-rules",
    screenCodes: ["MASTERS_RAW_TIRE_PRICE_RULES"],
  },
  {
    prefix: "/masters/weighbridge-scales",
    screenCodes: ["MASTERS_WEIGHBRIDGE_SCALES"],
  },
];

const SORTED_RULES = [...SCREEN_ROUTE_RULES].sort(
  (a, b) => b.prefix.length - a.prefix.length,
);

function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function queryMatches(
  searchParams: URLSearchParams | null,
  required?: Record<string, string>,
): boolean {
  if (!required) {
    return true;
  }
  if (required.isFinishedGood === "true") {
    return isFgInventoryScope(searchParams);
  }
  if (!searchParams) {
    return false;
  }
  return Object.entries(required).every(
    ([key, value]) => searchParams.get(key) === value,
  );
}

/**
 * Resolve Permission Matrix screen codes for a frontend route.
 * Returns null when the path is not gated (e.g. `/`, `/user`, `/login`).
 */
export function resolveScreenCodesForPath(
  pathname: string,
  search?: string | URLSearchParams | null,
): string[] | null {
  if (pathname === "/sales-orders/stock-verification") {
    return ["SALES_STOCK_VERIFICATION", "PICKINGS"];
  }
  if (/^\/sales-orders\/[^/]+\/stock-verification$/.test(pathname)) {
    return ["SALES_STOCK_VERIFICATION", "PICKINGS"];
  }
  // ต้องมาก่อน regex รายละเอียด SO ด้านล่าง ไม่งั้น /sales-orders/approvals ถูกมองเป็น id
  if (pathname === "/sales-orders/approvals") {
    return ["SALES_ORDER_APPROVALS"];
  }
  if (/^\/sales-orders\/[^/]+$/.test(pathname)) {
    return [
      "SALES_ORDERS",
      "SALES_ORDER_APPROVALS",
      "SALES_STOCK_VERIFICATION",
      "PICKINGS",
      "PACKINGS",
      "DELIVERY_ORDERS",
    ];
  }
  if (/^\/goods-receipts\/create-from-po\/[^/]+$/.test(pathname)) {
    return ["GOODS_RECEIPTS"];
  }
  if (
    /^\/finance\/payables\/payment-vouchers\/[^/]+$/.test(pathname) &&
    !pathname.endsWith("/create")
  ) {
    return [
      "FINANCE_PAYMENT_VOUCHERS",
      "FINANCE_PAYMENT_RECORDS",
      "FINANCE_PAYABLE_PAYMENT_HISTORY",
      "PURCHASE_PAYMENTS",
      "PURCHASE_PAYMENTS_PENDING",
    ];
  }

  if (
    !pathname ||
    pathname === "/" ||
    pathname === "/user" ||
    pathname === "/profile"
  ) {
    return null;
  }

  const searchParams =
    typeof search === "string"
      ? new URLSearchParams(
          search.startsWith("?") ? search.slice(1) : search,
        )
      : search ?? null;

  // Prefer query-specific rules, then bare prefix (already length-sorted)
  for (const rule of SORTED_RULES) {
    if (!pathMatchesPrefix(pathname, rule.prefix)) {
      continue;
    }
    if (rule.query && !queryMatches(searchParams, rule.query)) {
      continue;
    }
    // Bare rule must not steal FG when FG query is present — skipped above when query mismatch
    if (!rule.query && searchParams) {
      const fgSibling = SORTED_RULES.find(
        (r) =>
          r.prefix === rule.prefix &&
          r.query?.isFinishedGood === "true",
      );
      if (
        fgSibling &&
        queryMatches(searchParams, fgSibling.query) &&
        rule.screenCodes[0] !== fgSibling.screenCodes[0]
      ) {
        continue;
      }
    }
    return rule.screenCodes;
  }

  return null;
}

/** First href the user can open for a list of screen codes (matrix). */
export const SCREEN_CODE_HUB_HREF: Record<string, string> = {
  EXECUTIVE_DASHBOARD: "/dashboard/executive",
  WAREHOUSE_DASHBOARD: "/inventory/dashboard",
  RAW_TIRE_DASHBOARD: "/receiving/dashboard",
  RECEIVING: "/receiving",
  FLOOR_SCALE_TICKETS: "/weighbridge/floor-scale-tickets",
  STOCK_POSTING_APPROVALS: "/warehouse/stock-posting-approvals",
  /** ฝั่งคลังวัตถุดิบ — ทุกสินค้าที่ไม่ใช่สินค้าสำเร็จรูป (FG ใช้รหัส FG_* ของตัวเอง) */
  STOCK_BALANCES: "/inventory/stock-balances?isFinishedGood=false",
  FG_STOCK_BALANCES: "/inventory/stock-balances?isFinishedGood=true",
  INVENTORY_LOTS: "/inventory/lots?isFinishedGood=false",
  FG_INVENTORY_LOTS: "/inventory/lots?isFinishedGood=true",
  MATERIAL_ISSUES: "/inventory/material-issues",
  TIRE_PREP_ISSUES: "/inventory/tire-prep-issues",
  INVENTORY_ISSUES: "/inventory/issues",
  STOCK_TRANSFERS: "/inventory/stock-transfers",
  STOCK_CONTROL: "/inventory/stock-control",
  STOCK_COUNTS: "/inventory/stock-counts",
  STOCK_ADJUSTMENTS: "/inventory/stock-adjustments",
  STOCK_MOVEMENTS: "/inventory/stock-movements?isFinishedGood=false",
  FG_STOCK_MOVEMENTS:
    "/inventory/stock-movements?isFinishedGood=true",
  GOODS_RECEIPTS: "/goods-receipts",
  WAREHOUSE_APPROVALS: "/warehouse/approvals",
  PRODUCTION_REQUESTS: "/production/production-requests",
  PRODUCTION_DASHBOARD: "/production/dashboard",
  CONTROL_ROOM_DASHBOARD: "/production/control-room",
  PRODUCTION_SCHEDULE: "/production/schedule",
  PRODUCTION_ORDERS: "/production/production-orders",
  PRODUCTION_CYCLES: "/production/cycles",
  MACHINE_DEVICES: "/production/machine-integration",
  PRODUCTION_OUTPUT_STOCK_REQUESTS:
    "/receiving/production-output/stock-requests",
  PENDING_PRODUCTION_OUTPUT: "/receiving/pending-production-output",
  PRODUCTION_OUTPUT_APPROVALS: "/warehouse/production-output-approvals",
  TIRE_PREP_STAGES: "/production/tire-prep-stages",
  RCB_PROCESSING: "/production/rcb-processing",
  MATERIAL_CONVERSIONS: "/production/material-conversions",
  MATERIAL_CONVERSION_ROUTES: "/masters/material-conversion-routes",
  PRODUCTION_FORMULAS: "/masters/production-formulas",
  PICKINGS: "/pickings",
  PACKINGS: "/packings",
  DISPATCH_ORDERS: "/dispatch-orders",
  PURCHASE_REQUESTS: "/purchase-requests",
  PURCHASE_REQUEST_APPROVALS: "/purchase-requests/approvals",
  PURCHASE_ORDERS: "/purchase-orders",
  PURCHASE_ORDER_APPROVALS: "/purchase-orders/approvals",
  PROCUREMENT_TRACKING: "/procurement/tracking",
  MASTERS_CUSTOMERS: "/customers",
  QUOTATIONS: "/quotations",
  QUOTATION_APPROVALS: "/quotations/approvals",
  SALES_ORDERS: "/sales-orders",
  SALES_ORDER_APPROVALS: "/sales-orders/approvals",
  SALES_ORDERS_IN_PRODUCTION: "/customers/sales-orders-in-production",
  SALES_STOCK_VERIFICATION: "/sales-orders/stock-verification",
  DELIVERY_ORDERS: "/delivery-orders",
  RETURN_NOTES: "/return-notes",
  RETURN_INSPECTIONS: "/return-notes/inspections",
  SALES_INVOICES: "/sales-invoices",
  SALES_INVOICES_PENDING: "/sales-invoices/pending",
  SALES_TRACKING: "/sales-tracking",
  SALES_DASHBOARD: "/sales/dashboard",
  LAB_SAMPLES: "/laboratory/samples",
  LAB_DASHBOARD: "/laboratory/dashboard",
  LAB_SPECS: "/laboratory/specs",
  OIL_TANKS: "/oil-tank-farm/tanks",
  OIL_RECEIVINGS: "/oil-tank-farm/receivings",
  OIL_TRANSFERS: "/oil-tank-farm/transfers",
  OIL_DISPATCHES: "/oil-tank-farm/dispatches",
  EQUIPMENT: "/maintenance/equipment",
  WORK_ORDERS: "/maintenance/work-orders",
  PM_SCHEDULES: "/maintenance/pm-schedules",
  MAINTENANCE_SHUTDOWN: "/maintenance/shutdown-plans",
  MAINTENANCE_DASHBOARD: "/maintenance/dashboard",
  USERS: "/users",
  HRM_SHUTDOWN: "/hrm/shutdown-plans",
  HRM_SHIFT: "/hrm/shifts",
  HRM_SHIFT_ASSIGNMENT: "/hrm/shift-assignments",
  HRM_DASHBOARD: "/hrm/dashboard",
  HRM_PAYROLL: "/hrm/payroll",
  HRM_ATTENDANCE: "/hrm/attendance",
  HRM_ATTENDANCE_DEVICES: "/hrm/attendance-devices",
  HRM_OVERTIME: "/hrm/overtime-requests",
  HRM_LEAVE: "/hrm/leave-requests",
  FINANCE_HOME: "/finance",
  FINANCE_DASHBOARD: "/finance/dashboard",
  FINANCE_PAYABLES: "/finance/payables",
  FINANCE_PAYABLE_CREDITORS: "/finance/payables/creditors",
  FINANCE_ADVANCE_REQUESTS: "/finance/payables/advance-requests",
  FINANCE_PAYABLE_ADJUSTMENTS: "/finance/payables/adjustment-documents",
  FINANCE_AP_INVOICES: "/finance/payables/ap-invoices",
  FINANCE_PAYABLE_DEBIT_NOTES: "/finance/payables/debit-notes",
  FINANCE_PAYABLE_CREDIT_NOTES: "/finance/payables/credit-notes",
  FINANCE_PAYABLE_BILLING: "/finance/payables/billing-and-vouchers",
  FINANCE_BILLING_NOTES: "/finance/payables/billing-notes",
  FINANCE_PAYMENT_VOUCHERS: "/finance/payables/payment-vouchers",
  FINANCE_PAYMENT_RECORDS: "/finance/payables/payment-records",
  FINANCE_PAYABLE_PAYMENT_HISTORY: "/finance/payables/payment-history",
  FINANCE_CREDITOR_BALANCES: "/finance/payables/creditor-balances",
  FINANCE_RECEIVABLES: "/finance/receivables",
  FINANCE_RECEIVABLE_CUSTOMERS: "/finance/receivables/customers",
  FINANCE_RECEIVABLE_SALES_TAX: "/finance/receivables/sales-tax-documents",
  FINANCE_AR_INVOICES: "/finance/receivables/ar-invoices",
  FINANCE_AR_BILLING_NOTES: "/finance/receivables/billing-notes",
  FINANCE_TAX_INVOICES: "/finance/receivables/tax-invoices",
  FINANCE_RECEIVABLE_ADJUSTMENTS: "/finance/receivables/adjustment-documents",
  FINANCE_RECEIVABLE_DEBIT_NOTES: "/finance/receivables/debit-notes",
  FINANCE_RECEIVABLE_CREDIT_NOTES: "/finance/receivables/credit-notes",
  FINANCE_COLLECTIONS: "/finance/receivables/collections-and-receipts",
  FINANCE_PAYMENT_RECEIPTS: "/finance/receivables/payment-receipts",
  FINANCE_ADVANCE_RECEIPTS: "/finance/receivables/advance-receipts",
  FINANCE_RECEIPTS: "/finance/receivables/receipts",
  FINANCE_REFUNDS: "/finance/receivables/refunds",
  FINANCE_RECEIVABLE_PAYMENT_HISTORY: "/finance/receivables/payment-history",
  FINANCE_REPORTS: "/finance/reports",
  FINANCE_REPORT_PAYABLES: "/finance/reports/payables",
  FINANCE_REPORT_RECEIVABLES: "/finance/reports/receivables",
  FINANCE_REPORT_PAYMENTS: "/finance/reports/payments",
  FINANCE_REPORT_COLLECTIONS: "/finance/reports/collections",
  FINANCE_REPORT_DEBIT_CREDIT_NOTES: "/finance/reports/debit-credit-notes",
  FINANCE_REPORT_SALES_TAX: "/finance/reports/sales-tax",
  REPORTS_RECEIVING: "/reports/receiving",
  REPORTS_RAW_MATERIAL_COST: "/reports/raw-material-cost",
  REPORTS_STOCK_BALANCE: "/reports/stock-balance",
  REPORTS_GOODS_RECEIPT: "/reports/goods-receipt",
  REPORTS_AVAILABLE_FG: "/reports/available-finished-goods",
  REPORTS_INVENTORY_BALANCE: "/reports/inventory-balance",
  REPORTS_STOCK_MOVEMENTS: "/reports/stock-movements",
  REPORTS_SALES_BY_ITEM: "/reports/sales-by-item",
  REPORTS_AR_AGING: "/reports/ar-aging",
  REPORTS_JOURNAL_PURCHASES: "/reports/journals/purchases",
  REPORTS_JOURNAL_SALES: "/reports/journals/sales",
  REPORTS_JOURNAL_RECEIPTS: "/reports/journals/receipts",
  REPORTS_JOURNAL_PAYMENTS: "/reports/journals/payments",
  TEMP_CASES: "/case",
  ROLES: "/settings/roles",
  PERMISSIONS: "/settings/permissions",
  AUDIT_LOGS: "/settings/audit-logs",
  SETTINGS_AI_OCR: "/settings/ai-ocr",
  MASTERS_VENDORS: "/masters/vendors",
  MASTERS_ITEMS: "/masters/items",
  MASTERS_CHEMICALS: "/masters/chemicals",
  MASTERS_ITEM_CATEGORIES: "/masters/item-categories",
  MASTERS_UNITS: "/masters/units",
  MASTERS_GL_ACCOUNTS: "/masters/gl-accounts",
  MASTERS_EXPENSE_TYPES: "/masters/expense-types",
  MASTERS_EQUIPMENT_TYPES: "/masters/equipment-types",
  MASTERS_UNIT_CONVERSIONS: "/masters/unit-conversions",
  WAREHOUSES: "/warehouses",
  MASTERS_WAREHOUSE_TYPES: "/masters/warehouse-types",
  WAREHOUSE_LOCATIONS: "/warehouse-locations",
  MASTERS_STOCK_ADJUSTMENT_TYPES: "/masters/stock-adjustment-types",
  MASTERS_PAYMENT_TERMS: "/masters/payment-terms",
  MASTERS_TAX_RATES: "/masters/tax-rates",
  MASTERS_PURCHASE_REQUEST_TYPES: "/masters/purchase-request-types",
  MASTERS_SELLER_TYPES: "/masters/seller-types",
  MASTERS_SELLERS: "/masters/sellers",
  MASTERS_SELLER_BANK_ACCOUNTS: "/masters/seller-bank-accounts",
  MASTERS_TRUCKS: "/masters/trucks",
  MASTERS_TIRE_CLASSIFICATIONS: "/masters/tire-classifications",
  MASTERS_RAW_TIRE_PRICE_RULES: "/masters/raw-tire-price-rules",
  MASTERS_WEIGHBRIDGE_SCALES: "/masters/weighbridge-scales",
  MASTERS_NTFY_TOPICS: "/masters/ntfy-topics",
};
