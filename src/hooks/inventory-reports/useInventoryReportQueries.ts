import { useQuery } from "@tanstack/react-query";

import {
  getAvailableFgReport,
  getGoodsReceiptReport,
  getInventoryBalanceReport,
} from "@/lib/api/inventory-reports";
import { getAccessToken } from "@/lib/auth/token";
import type {
  AvailableFgReportQuery,
  GoodsReceiptReportQuery,
  InventoryBalanceReportQuery,
} from "@/types/inventory-reports";

export function useGoodsReceiptReportQuery(params: GoodsReceiptReportQuery) {
  return useQuery({
    queryKey: ["reports", "inventory", "goods-receipt", params],
    queryFn: () => getGoodsReceiptReport(getAccessToken(), params),
  });
}

export function useAvailableFgReportQuery(params: AvailableFgReportQuery) {
  return useQuery({
    queryKey: ["reports", "inventory", "available-finished-goods", params],
    queryFn: () => getAvailableFgReport(getAccessToken(), params),
  });
}

export function useInventoryBalanceReportQuery(
  params: InventoryBalanceReportQuery,
) {
  return useQuery({
    queryKey: ["reports", "inventory", "inventory-balance", params],
    queryFn: () => getInventoryBalanceReport(getAccessToken(), params),
  });
}
