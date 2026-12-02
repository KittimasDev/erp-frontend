"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  App,
  Button,
  DatePicker,
  Input,
  Pagination,
  Select,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { InboxOutlined, SearchOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";

import PageHeader from "@/components/common/PageHeader";
import { ITEM_TYPE_OPTIONS } from "@/components/masters/items/item-type-options";
import ReportExportButtons, {
  type ReportExportFormat,
} from "@/components/reports/ReportExportButtons";
import { useItemCategoriesQuery } from "@/hooks/item-categories/useItemCategoriesQuery";
import { useInventoryBalanceReportQuery } from "@/hooks/inventory-reports/useInventoryReportQueries";
import { useWarehousesQuery } from "@/hooks/warehouses/useWarehousesQuery";
import { exportInventoryBalanceReport } from "@/lib/api/inventory-reports";
import {
  hasPermission,
  isMatrixPermissionMode,
} from "@/lib/auth/permissions-access";
import { getAccessToken } from "@/lib/auth/token";
import { useT } from "@/lib/i18n/useT";
import type {
  InventoryBalanceReportQuery,
  InventoryBalanceReportRow,
  InventoryStockStatusFilter,
  InventoryUnitTotal,
} from "@/types/inventory-reports";
import {
  downloadTabularReport,
  type TabularPdfColumn,
  type TabularReport,
} from "@/utils/downloadTabularReport";

import styles from "./RawTirePurchaseReportPage.module.css";
import {
  HISTORICAL_STATE_NOTE,
  RESERVED_ESTIMATE_NOTE,
  formatDate,
  formatDateTime,
  formatQty,
  sheetMeta,
} from "./inventoryReportCommon";

const TITLE = "รายงานยอดคงเหลือสินค้าคงคลัง";

const STATUS_OPTIONS: { value: InventoryStockStatusFilter; label: string }[] = [
  { value: "ALL", label: "ทั้งหมด" },
  { value: "NORMAL", label: "ปกติ" },
  { value: "HOLD", label: "HOLD" },
  { value: "REJECT", label: "REJECT" },
];

const EXPORT_HEADERS = [
  "ลำดับ",
  "วันที่ข้อมูล",
  "ประเภทสินค้า",
  "รหัสสินค้า",
  "ชื่อสินค้า",
  "คลังสินค้า",
  "Lot No.",
  "สถานะ Stock",
  "จำนวนคงเหลือ (On Hand)",
  "จำนวนจอง",
  "จำนวนพร้อมใช้งาน",
  "หน่วยนับ",
  "วันที่เคลื่อนไหวล่าสุด",
];

/* ความกว้างรวมต้องเป็น 746 (TABLE_WIDTH ของ tabularReportPdf) — วันที่ข้อมูลอยู่ใน meta ของหัวรายงาน */
const PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 30, align: "center" },
  { header: "ประเภท", cells: [2], width: 56 },
  { header: "สินค้า", cells: [3, 4], width: 160 },
  { header: "คลัง", cells: [5], width: 90 },
  { header: "Lot", cells: [6], width: 86 },
  { header: "สถานะ", cells: [7], width: 44 },
  { header: "คงเหลือ", cells: [8], width: 66, numeric: true },
  { header: "จอง", cells: [9], width: 56, numeric: true },
  { header: "พร้อมใช้", cells: [10], width: 66, numeric: true },
  { header: "หน่วย", cells: [11], width: 30, align: "center" },
  { header: "เคลื่อนไหวล่าสุด", cells: [12], width: 62 },
];

function toSheet(
  rows: InventoryBalanceReportRow[],
  totals: InventoryUnitTotal[],
  asOfDate: string,
  filterLines: string[],
): TabularReport {
  const sheetRows = rows.map((row) => [
    String(row.seq),
    formatDate(row.asOfDate),
    row.itemTypeLabel,
    row.itemCode,
    row.itemName,
    row.warehouseName,
    row.lotNo,
    row.stockStatusLabel,
    formatQty(row.quantityOnHand),
    formatQty(row.quantityReserved),
    formatQty(row.quantityAvailable),
    row.unitCode,
    formatDate(row.lastMovementAt),
  ]);
  const groupRows: number[] = [];
  for (const total of totals) {
    groupRows.push(sheetRows.length);
    sheetRows.push([
      "",
      "",
      "",
      "",
      "รวม",
      "",
      "",
      "",
      formatQty(total.quantityOnHand),
      formatQty(total.quantityReserved),
      formatQty(total.quantityAvailable),
      total.unitCode,
      "",
    ]);
  }
  return {
    title: TITLE,
    subtitle: "Inventory Balance Report",
    filename: `inventory-balance-${asOfDate}`,
    meta: sheetMeta([
      `วันที่ข้อมูล: ${formatDate(asOfDate)}`,
      ...filterLines,
      `หมายเหตุ: ${HISTORICAL_STATE_NOTE}`,
      `หมายเหตุ: ${RESERVED_ESTIMATE_NOTE}`,
      "จำนวนคงเหลือ (On Hand) แสดงค่าติดลบได้ตามข้อมูลต้นทาง · จำนวนพร้อมใช้งานไม่ติดลบ และเป็น 0 เมื่อสถานะ Stock เป็น HOLD/REJECT",
    ]),
    headers: EXPORT_HEADERS,
    rows: sheetRows,
    groupRows,
    pdfColumns: PDF_COLUMNS,
    excelColumns: EXPORT_HEADERS.map((_, index) =>
      index >= 8 && index <= 10
        ? { type: "number" as const }
        : index === 0 || index === 11
          ? { type: "center" as const }
          : { type: "text" as const },
    ),
  };
}

const qtyCell = (value: string) => {
  const text = formatQty(value);
  return Number(value) < 0 ? <span style={{ color: "#cf1322" }}>{text}</span> : text;
};

export default function InventoryBalanceReportPage() {
  const t = useT();
  const { message } = App.useApp();
  const [asOf, setAsOf] = useState<Dayjs>(() => dayjs());
  const [warehouseId, setWarehouseId] = useState<string | undefined>();
  const [itemType, setItemType] = useState<string | undefined>();
  const [itemCategoryId, setItemCategoryId] = useState<string | undefined>();
  const [keyword, setKeyword] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [stockStatus, setStockStatus] =
    useState<InventoryStockStatusFilter>("ALL");
  const [applied, setApplied] = useState<InventoryBalanceReportQuery>(() => ({
    asOfDate: dayjs().format("YYYY-MM-DD"),
  }));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);

  const warehousesQuery = useWarehousesQuery({ isActive: true });
  const categoriesQuery = useItemCategoriesQuery({ isActive: true });
  const reportQuery = useInventoryBalanceReportQuery({
    ...applied,
    page,
    limit,
  });

  const data = reportQuery.data?.data;
  const total = data?.total ?? 0;
  const asOfDate = data?.asOfDate || applied.asOfDate || "";

  const canExport =
    !isMatrixPermissionMode() ||
    hasPermission("REPORTS_INVENTORY_BALANCE.EXPORT");

  const columns = useMemo<ColumnsType<InventoryBalanceReportRow>>(
    () => [
      { title: t("ลำดับ"), dataIndex: "seq", width: 70 },
      {
        title: t("วันที่ข้อมูล"),
        dataIndex: "asOfDate",
        width: 110,
        render: (value: string) => formatDate(value),
      },
      { title: t("ประเภทสินค้า"), dataIndex: "itemTypeLabel", width: 130 },
      { title: t("รหัสสินค้า"), dataIndex: "itemCode", width: 110 },
      { title: t("ชื่อสินค้า"), dataIndex: "itemName", width: 200 },
      { title: t("คลังสินค้า"), dataIndex: "warehouseName", width: 170 },
      { title: "Lot No.", dataIndex: "lotNo", width: 130 },
      {
        title: t("สถานะ Stock"),
        dataIndex: "stockStatusLabel",
        width: 110,
        render: (value: string, row) => (
          <Tag
            color={
              row.stockStatus === "NORMAL"
                ? "green"
                : row.stockStatus === "HOLD"
                  ? "gold"
                  : "red"
            }
          >
            {t(value)}
          </Tag>
        ),
      },
      {
        title: t("จำนวนคงเหลือ"),
        dataIndex: "quantityOnHand",
        align: "right",
        width: 130,
        render: qtyCell,
      },
      {
        title: t("จำนวนจอง"),
        dataIndex: "quantityReserved",
        align: "right",
        width: 120,
        render: (value: string) => formatQty(value),
      },
      {
        title: t("จำนวนพร้อมใช้งาน"),
        dataIndex: "quantityAvailable",
        align: "right",
        width: 140,
        render: (value: string) => <strong>{formatQty(value)}</strong>,
      },
      { title: t("หน่วยนับ"), dataIndex: "unitCode", width: 80 },
      {
        title: t("วันที่เคลื่อนไหวล่าสุด"),
        dataIndex: "lastMovementAt",
        width: 160,
        render: (value: string | null) => formatDateTime(value),
      },
    ],
    [t],
  );

  const applySearch = () => {
    setPage(1);
    setApplied({
      asOfDate: asOf.format("YYYY-MM-DD"),
      warehouseId,
      itemType,
      itemCategoryId,
      q: keyword.trim() || undefined,
      lotNo: lotNo.trim() || undefined,
      stockStatus,
    });
  };

  const clearFilters = () => {
    const today = dayjs();
    setAsOf(today);
    setWarehouseId(undefined);
    setItemType(undefined);
    setItemCategoryId(undefined);
    setKeyword("");
    setLotNo("");
    setStockStatus("ALL");
    setPage(1);
    setApplied({ asOfDate: today.format("YYYY-MM-DD") });
  };

  const filterSummary = () => {
    const lines: string[] = [];
    const wh = warehousesQuery.data?.data.find((w) => w.id === applied.warehouseId);
    if (wh) lines.push(`คลังสินค้า: ${wh.warehouseName}`);
    if (applied.itemType) lines.push(`ประเภทสินค้า: ${applied.itemType}`);
    const cat = categoriesQuery.data?.data.find(
      (c) => c.id === applied.itemCategoryId,
    );
    if (cat) lines.push(`หมวดสินค้า: ${cat.nameTh}`);
    if (applied.q) lines.push(`สินค้า: ${applied.q}`);
    if (applied.lotNo) lines.push(`Lot No.: ${applied.lotNo}`);
    const st = STATUS_OPTIONS.find((o) => o.value === applied.stockStatus);
    if (st && st.value !== "ALL") lines.push(`สถานะ Stock: ${st.label}`);
    return lines;
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(format);
    try {
      const exported = await exportInventoryBalanceReport(
        getAccessToken(),
        applied,
      );
      await downloadTabularReport(
        format,
        toSheet(
          exported.data.items,
          exported.data.totals,
          exported.data.asOfDate || applied.asOfDate || "",
          filterSummary(),
        ),
      );
    } catch {
      message.error(t("ดาวน์โหลดรายงานไม่สำเร็จ"));
    } finally {
      setExporting(null);
    }
  };

  const filterItem = (label: string, control: React.ReactNode) => (
    <div className={styles.filterItem}>
      <label>{label}</label>
      {control}
    </div>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Reports · Inventory Balance"
        icon={<InboxOutlined />}
        title={t(TITLE)}
        subtitle={t(
          "ยอดคงเหลือสินค้าทุกประเภท ณ วันที่เลือก แยกตามสินค้า คลัง และ Lot (รวมคลัง HOLD / REJECT)",
        )}
        actions={
          <ReportExportButtons
            canExport={canExport}
            csvRequiresExport
            downloading={exporting}
            onExport={(format) => void handleExport(format)}
          />
        }
      />

      <div className={styles.statRow}>
        <div className={styles.statChip}>
          <span className={styles.statLabel}>{t("จำนวนแถว (สินค้า × คลัง × Lot)")}</span>
          <span className={styles.statValue}>{total.toLocaleString("th-TH")}</span>
          <span className={styles.statHint}>{t("ตามเงื่อนไขที่กรอง")}</span>
        </div>
        <div className={styles.statChip}>
          <span className={styles.statLabel}>{t("ข้อมูล ณ วันที่")}</span>
          <span className={styles.statValue}>{formatDate(asOfDate)}</span>
          <span className={styles.statHint}>{t("ยอดสิ้นวัน")}</span>
        </div>
        {(data?.totals ?? []).map((sum) => (
          <div className={styles.statChip} key={sum.unitCode}>
            <span className={styles.statLabel}>
              {t("รวมคงเหลือ")} ({sum.unitCode})
            </span>
            <span className={styles.statValue}>{formatQty(sum.quantityOnHand)}</span>
            <span className={styles.statHint}>
              {t("พร้อมใช้")} {formatQty(sum.quantityAvailable)}
            </span>
          </div>
        ))}
      </div>

      <section className={styles.filterCard}>
        <div className={styles.filterGrid}>
          {filterItem(
            t("วันที่ดูยอด"),
            <DatePicker
              allowClear={false}
              style={{ width: "100%" }}
              value={asOf}
              format="DD/MM/BBBB"
              onChange={(value) => {
                if (value) setAsOf(value);
              }}
            />,
          )}
          {filterItem(
            t("คลังสินค้า"),
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t("ทั้งหมด")}
              value={warehouseId}
              loading={warehousesQuery.isLoading}
              options={(warehousesQuery.data?.data ?? []).map((w) => ({
                value: w.id,
                label: w.warehouseName,
              }))}
              onChange={setWarehouseId}
            />,
          )}
          {filterItem(
            t("ประเภทสินค้า"),
            <Select
              allowClear
              placeholder={t("ทั้งหมด")}
              value={itemType}
              options={ITEM_TYPE_OPTIONS.map((o) => ({
                value: o.value,
                label: o.label,
              }))}
              onChange={setItemType}
            />,
          )}
          {filterItem(
            t("หมวดสินค้า"),
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t("ทั้งหมด")}
              value={itemCategoryId}
              loading={categoriesQuery.isLoading}
              options={(categoriesQuery.data?.data ?? []).map((c) => ({
                value: c.id,
                label: c.nameTh,
              }))}
              onChange={setItemCategoryId}
            />,
          )}
          {filterItem(
            t("สินค้า"),
            <Input
              allowClear
              placeholder={t("รหัสหรือชื่อสินค้า")}
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              onPressEnter={applySearch}
            />,
          )}
          {filterItem(
            "Lot No.",
            <Input
              allowClear
              placeholder={t("ค้นเลข Lot")}
              value={lotNo}
              onChange={(event) => setLotNo(event.target.value)}
              onPressEnter={applySearch}
            />,
          )}
          {filterItem(
            t("สถานะ Stock"),
            <Select
              value={stockStatus}
              options={STATUS_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
              onChange={setStockStatus}
            />,
          )}
        </div>
        <div className={styles.filterActions}>
          <Button onClick={clearFilters}>{t("เคลียร์")}</Button>
          <Button
            type="primary"
            className={styles.searchBtn}
            icon={<SearchOutlined />}
            onClick={applySearch}
          >
            {t("ค้นหา")}
          </Button>
        </div>
      </section>

      <Alert
        type="info"
        showIcon
        title={t("ข้อควรทราบ")}
        description={
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t(HISTORICAL_STATE_NOTE)}</li>
            <li>{t(RESERVED_ESTIMATE_NOTE)}</li>
            <li>
              {t(
                "จำนวนคงเหลือ (On Hand) แสดงค่าติดลบได้ตามข้อมูลต้นทาง · จำนวนพร้อมใช้งานไม่ติดลบ และเป็น 0 เมื่อสถานะ Stock เป็น HOLD/REJECT · ไม่แสดงราคาทุน",
              )}
            </li>
          </ul>
        }
      />

      <section className={styles.tableCard}>
        <div className={styles.tableToolbar}>
          <div className={styles.toolbarLeft}>
            {t("พบทั้งหมด")} <strong>{total.toLocaleString("th-TH")}</strong>{" "}
            {t("รายการ")}
          </div>
        </div>
        <Table<InventoryBalanceReportRow>
          rowKey={(row) => `${row.seq}-${row.itemCode}-${row.warehouseName}-${row.lotNo}`}
          loading={reportQuery.isLoading}
          columns={columns}
          dataSource={data?.items ?? []}
          pagination={false}
          className={styles.table}
          scroll={{ x: 1700 }}
          locale={{
            emptyText: (
              <div className={styles.emptyState}>
                <strong>{t("ไม่พบสินค้าตามเงื่อนไขที่ค้นหา")}</strong>
                {t("ลองปรับตัวกรองอื่น")}
              </div>
            ),
          }}
        />
        <div className={styles.tableFooter}>
          <div className={styles.footerText}>
            {t("แสดง {from}–{to} จาก {total}", {
              from: total === 0 ? 0 : (page - 1) * limit + 1,
              to: Math.min(page * limit, total),
              total: total.toLocaleString("th-TH"),
            })}
          </div>
          <Pagination
            size="small"
            current={page}
            pageSize={limit}
            total={total}
            showSizeChanger
            pageSizeOptions={[20, 50, 100, 200]}
            onChange={(nextPage, nextLimit) => {
              setPage(nextPage);
              setLimit(nextLimit);
            }}
          />
        </div>
      </section>
    </div>
  );
}
