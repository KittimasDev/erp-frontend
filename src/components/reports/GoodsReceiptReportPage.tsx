"use client";

import { useMemo, useState } from "react";
import {
  App,
  Button,
  DatePicker,
  Input,
  Pagination,
  Select,
  Table,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { ImportOutlined, SearchOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";

import PageHeader from "@/components/common/PageHeader";
import { ITEM_TYPE_OPTIONS } from "@/components/masters/items/item-type-options";
import { itemTypeThaiLabel } from "./inventoryReportCommon";
import ReportExportButtons, {
  type ReportExportFormat,
} from "@/components/reports/ReportExportButtons";
import { useItemCategoriesQuery } from "@/hooks/item-categories/useItemCategoriesQuery";
import { useGoodsReceiptReportQuery } from "@/hooks/inventory-reports/useInventoryReportQueries";
import { useWarehousesQuery } from "@/hooks/warehouses/useWarehousesQuery";
import { exportGoodsReceiptReport } from "@/lib/api/inventory-reports";
import {
  hasPermission,
  isMatrixPermissionMode,
} from "@/lib/auth/permissions-access";
import { getAccessToken } from "@/lib/auth/token";
import { useT } from "@/lib/i18n/useT";
import type {
  GoodsReceiptReportQuery,
  GoodsReceiptReportRow,
  GoodsReceiptTypeFilter,
} from "@/types/inventory-reports";
import {
  downloadTabularReport,
  type TabularPdfColumn,
  type TabularReport,
} from "@/utils/downloadTabularReport";

import styles from "./RawTirePurchaseReportPage.module.css";
import {
  formatDate,
  formatDateTime,
  formatQty,
  sheetMeta,
} from "./inventoryReportCommon";

const TITLE = "รายงานการรับสินค้าเข้าคลัง";

const RECEIPT_TYPE_OPTIONS: { value: GoodsReceiptTypeFilter; label: string }[] =
  [
    { value: "PURCHASE", label: "รับจากจัดซื้อ" },
    { value: "RAW_TIRE_PURCHASE", label: "รับซื้อยาง" },
    { value: "PRODUCTION", label: "รับจากการผลิต" },
    { value: "CUSTOMER_RETURN", label: "รับคืนจากลูกค้า" },
    { value: "OIL_RECEIVING", label: "รับน้ำมันเข้าถัง" },
    { value: "OTHER", label: "อื่น ๆ" },
  ];

const EXPORT_HEADERS = [
  "ลำดับ",
  "วันที่รับเข้า",
  "เลขที่เอกสารรับเข้า",
  "ประเภทการรับเข้า",
  "เอกสารอ้างอิง",
  "ผู้ขาย / แหล่งที่มา",
  "รหัสสินค้า",
  "ชื่อสินค้า",
  "Lot No.",
  "คลังที่รับเข้า",
  "จำนวนรับเข้า",
  "หน่วยนับ",
  "ผู้บันทึก",
];

/* ความกว้างรวมต้องเป็น 746 (TABLE_WIDTH ของ tabularReportPdf) */
const PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 30, align: "center" },
  { header: "วันที่รับเข้า", cells: [1], width: 62 },
  { header: "เลขที่เอกสาร / อ้างอิง", cells: [2, 4], width: 112 },
  { header: "ประเภท", cells: [3], width: 70 },
  { header: "ผู้ขาย / แหล่งที่มา", cells: [5], width: 80 },
  { header: "สินค้า", cells: [6, 7], width: 112 },
  { header: "Lot", cells: [8], width: 56 },
  { header: "คลัง", cells: [9], width: 74 },
  { header: "จำนวน", cells: [10], width: 66, numeric: true },
  { header: "หน่วย", cells: [11], width: 34, align: "center" },
  { header: "ผู้บันทึก", cells: [12], width: 50 },
];

function toSheet(
  rows: GoodsReceiptReportRow[],
  totals: { unitCode: string; quantity: string }[],
  filterLines: string[],
  dateFrom: string,
  dateTo: string,
): TabularReport {
  const sheetRows = rows.map((row) => [
    String(row.seq),
    formatDateTime(row.receivedAt),
    row.documentNo,
    row.receiptTypeLabel,
    row.referenceText,
    row.sourceName,
    row.itemCode,
    row.itemName,
    row.lotNo,
    row.warehouseName,
    formatQty(row.quantity),
    row.unitCode,
    row.recordedBy,
  ]);
  const groupRows: number[] = [];
  for (const total of totals) {
    groupRows.push(sheetRows.length);
    sheetRows.push([
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "รวม",
      "",
      "",
      formatQty(total.quantity),
      total.unitCode,
      "",
    ]);
  }
  return {
    title: TITLE,
    subtitle: "Goods Receipt Report",
    filename: `goods-receipt-${dateFrom}_${dateTo}`,
    plainMeta: true,
    meta: sheetMeta([
      `ช่วงวันที่รับเข้า: ${formatDate(dateFrom)} - ${formatDate(dateTo)}`,
      ...filterLines,
    ]),
    headers: EXPORT_HEADERS,
    rows: sheetRows,
    groupRows,
    pdfColumns: PDF_COLUMNS,
    excelColumns: EXPORT_HEADERS.map((_, index) =>
      index === 10
        ? { type: "number" as const }
        : index === 0 || index === 11
          ? { type: "center" as const }
          : { type: "text" as const },
    ),
  };
}

export default function GoodsReceiptReportPage() {
  const t = useT();
  const { message } = App.useApp();
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("month"),
    dayjs(),
  ]);
  const [warehouseId, setWarehouseId] = useState<string | undefined>();
  const [itemType, setItemType] = useState<string | undefined>();
  const [itemCategoryId, setItemCategoryId] = useState<string | undefined>();
  const [keyword, setKeyword] = useState("");
  const [receiptType, setReceiptType] = useState<
    GoodsReceiptTypeFilter | undefined
  >();
  const [applied, setApplied] = useState<GoodsReceiptReportQuery>(() => ({
    dateFrom: dayjs().startOf("month").format("YYYY-MM-DD"),
    dateTo: dayjs().format("YYYY-MM-DD"),
  }));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);

  const warehousesQuery = useWarehousesQuery({ isActive: true });
  const categoriesQuery = useItemCategoriesQuery({ isActive: true });
  const reportQuery = useGoodsReceiptReportQuery({ ...applied, page, limit });

  const data = reportQuery.data?.data;
  const total = data?.total ?? 0;

  const canExport =
    !isMatrixPermissionMode() ||
    hasPermission("REPORTS_GOODS_RECEIPT.EXPORT");

  const columns = useMemo<ColumnsType<GoodsReceiptReportRow>>(
    () => [
      { title: t("ลำดับ"), dataIndex: "seq", width: 70 },
      {
        title: t("วันที่รับเข้า"),
        dataIndex: "receivedAt",
        width: 140,
        render: (value: string) => formatDateTime(value),
      },
      { title: t("เลขที่เอกสารรับเข้า"), dataIndex: "documentNo", width: 160 },
      {
        title: t("ประเภทการรับเข้า"),
        dataIndex: "receiptTypeLabel",
        width: 140,
        render: (value: string) => t(value),
      },
      { title: t("เอกสารอ้างอิง"), dataIndex: "referenceText", width: 190 },
      { title: t("ผู้ขาย / แหล่งที่มา"), dataIndex: "sourceName", width: 180 },
      { title: t("รหัสสินค้า"), dataIndex: "itemCode", width: 110 },
      { title: t("ชื่อสินค้า"), dataIndex: "itemName", width: 200 },
      { title: "Lot No.", dataIndex: "lotNo", width: 130 },
      { title: t("คลังที่รับเข้า"), dataIndex: "warehouseName", width: 160 },
      {
        title: t("จำนวนรับเข้า"),
        dataIndex: "quantity",
        align: "right",
        width: 130,
        render: (value: string) => formatQty(value),
      },
      { title: t("หน่วยนับ"), dataIndex: "unitCode", width: 80 },
      { title: t("ผู้บันทึก"), dataIndex: "recordedBy", width: 140 },
    ],
    [t],
  );

  const applySearch = () => {
    setPage(1);
    setApplied({
      dateFrom: range[0].format("YYYY-MM-DD"),
      dateTo: range[1].format("YYYY-MM-DD"),
      warehouseId,
      itemType,
      itemCategoryId,
      q: keyword.trim() || undefined,
      receiptType,
    });
  };

  const clearFilters = () => {
    const from = dayjs().startOf("month");
    const to = dayjs();
    setRange([from, to]);
    setWarehouseId(undefined);
    setItemType(undefined);
    setItemCategoryId(undefined);
    setKeyword("");
    setReceiptType(undefined);
    setPage(1);
    setApplied({
      dateFrom: from.format("YYYY-MM-DD"),
      dateTo: to.format("YYYY-MM-DD"),
    });
  };

  const filterSummary = () => {
    const lines: string[] = [];
    const wh = warehousesQuery.data?.data.find((w) => w.id === applied.warehouseId);
    if (wh) lines.push(`คลังสินค้า: ${wh.warehouseName}`);
    if (applied.itemType) {
      lines.push(`ประเภทสินค้า: ${itemTypeThaiLabel(applied.itemType)}`);
    }
    const cat = categoriesQuery.data?.data.find(
      (c) => c.id === applied.itemCategoryId,
    );
    if (cat) lines.push(`หมวดสินค้า: ${cat.nameTh}`);
    if (applied.q) lines.push(`สินค้า: ${applied.q}`);
    const type = RECEIPT_TYPE_OPTIONS.find((o) => o.value === applied.receiptType);
    if (type) lines.push(`ประเภทการรับเข้า: ${type.label}`);
    return lines;
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(format);
    try {
      const exported = await exportGoodsReceiptReport(getAccessToken(), applied);
      await downloadTabularReport(
        format,
        toSheet(
          exported.data.items,
          exported.data.totals,
          filterSummary(),
          exported.data.dateFrom,
          exported.data.dateTo,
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
        eyebrow="Reports · Goods Receipt"
        icon={<ImportOutlined />}
        title={t(TITLE)}
        subtitle={t(
          "ประวัติการรับสินค้าเข้าคลังจริงจาก Stock Movement พร้อมแหล่งที่มาและเอกสารอ้างอิง",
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
          <span className={styles.statLabel}>{t("จำนวนรายการรับเข้า")}</span>
          <span className={styles.statValue}>
            {total.toLocaleString("th-TH")}
          </span>
          <span className={styles.statHint}>{t("ตามเงื่อนไขที่กรอง")}</span>
        </div>
        {(data?.totals ?? []).map((sum) => (
          <div className={styles.statChip} key={sum.unitCode}>
            <span className={styles.statLabel}>
              {t("รวมจำนวนรับเข้า")} ({sum.unitCode})
            </span>
            <span className={styles.statValue}>{formatQty(sum.quantity)}</span>
            <span className={styles.statHint}>{t("ทุกหน้า")}</span>
          </div>
        ))}
      </div>

      <section className={styles.filterCard}>
        <div className={styles.filterGrid}>
          {filterItem(
            t("ช่วงวันที่รับเข้า"),
            <DatePicker.RangePicker
              allowClear={false}
              style={{ width: "100%" }}
              value={range}
              format="DD/MM/BBBB"
              onChange={(value) => {
                if (value?.[0] && value[1]) setRange([value[0], value[1]]);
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
            t("ประเภทการรับเข้า"),
            <Select
              allowClear
              placeholder={t("ทั้งหมด")}
              value={receiptType}
              options={RECEIPT_TYPE_OPTIONS.map((o) => ({
                value: o.value,
                label: t(o.label),
              }))}
              onChange={setReceiptType}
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

      <section className={styles.tableCard}>
        <div className={styles.tableToolbar}>
          <div className={styles.toolbarLeft}>
            {t("พบทั้งหมด")} <strong>{total.toLocaleString("th-TH")}</strong>{" "}
            {t("รายการ")}
          </div>
        </div>
        <Table<GoodsReceiptReportRow>
          rowKey={(row) => `${row.seq}-${row.documentNo}-${row.itemCode}`}
          loading={reportQuery.isLoading}
          columns={columns}
          dataSource={data?.items ?? []}
          pagination={false}
          className={styles.table}
          scroll={{ x: 1900 }}
          locale={{
            emptyText: (
              <div className={styles.emptyState}>
                <strong>{t("ไม่พบรายการรับเข้าตามเงื่อนไขที่ค้นหา")}</strong>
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
