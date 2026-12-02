import { apiFetch } from "@/lib/api/client";
import type {
  AvailableFgReportExport,
  AvailableFgReportPage,
  AvailableFgReportQuery,
  GoodsReceiptReportExport,
  GoodsReceiptReportPage,
  GoodsReceiptReportQuery,
  InventoryBalanceReportExport,
  InventoryBalanceReportPage,
  InventoryBalanceReportQuery,
  InventoryReportEnvelope,
} from "@/types/inventory-reports";

type ReportQuery =
  | GoodsReceiptReportQuery
  | AvailableFgReportQuery
  | InventoryBalanceReportQuery;

function queryString(params: ReportQuery) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "" && value !== "ALL") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function getReport<T>(token: string | null, path: string, params: ReportQuery) {
  return apiFetch<InventoryReportEnvelope<T>>(
    `/api/reports/inventory/${path}${queryString(params)}`,
    { token },
  );
}

export const getGoodsReceiptReport = (
  token: string | null,
  params: GoodsReceiptReportQuery,
) => getReport<GoodsReceiptReportPage>(token, "goods-receipt", params);

export const exportGoodsReceiptReport = (
  token: string | null,
  params: GoodsReceiptReportQuery,
) => getReport<GoodsReceiptReportExport>(token, "goods-receipt/export", params);

export const getAvailableFgReport = (
  token: string | null,
  params: AvailableFgReportQuery,
) =>
  getReport<AvailableFgReportPage>(token, "available-finished-goods", params);

export const exportAvailableFgReport = (
  token: string | null,
  params: AvailableFgReportQuery,
) =>
  getReport<AvailableFgReportExport>(
    token,
    "available-finished-goods/export",
    params,
  );

export const getInventoryBalanceReport = (
  token: string | null,
  params: InventoryBalanceReportQuery,
) => getReport<InventoryBalanceReportPage>(token, "inventory-balance", params);

export const exportInventoryBalanceReport = (
  token: string | null,
  params: InventoryBalanceReportQuery,
) =>
  getReport<InventoryBalanceReportExport>(
    token,
    "inventory-balance/export",
    params,
  );
