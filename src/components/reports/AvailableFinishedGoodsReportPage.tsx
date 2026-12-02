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
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckSquareOutlined,
  MinusSquareOutlined,
  PlusSquareOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";

import PageHeader from "@/components/common/PageHeader";
import ReportExportButtons, {
  type ReportExportFormat,
} from "@/components/reports/ReportExportButtons";
import { useAvailableFgReportQuery } from "@/hooks/inventory-reports/useInventoryReportQueries";
import { useWarehousesQuery } from "@/hooks/warehouses/useWarehousesQuery";
import { exportAvailableFgReport } from "@/lib/api/inventory-reports";
import {
  hasPermission,
  isMatrixPermissionMode,
} from "@/lib/auth/permissions-access";
import { getAccessToken } from "@/lib/auth/token";
import { useT } from "@/lib/i18n/useT";
import type {
  AvailableFgProductStatusFilter,
  AvailableFgGroup,
  AvailableFgQcFilter,
  AvailableFgReportQuery,
  AvailableFgReportRow,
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
  formatQty,
} from "./inventoryReportCommon";

const TITLE = "รายงานสินค้าสำเร็จรูปพร้อมขาย";

const QC_OPTIONS: { value: AvailableFgQcFilter; label: string }[] = [
  { value: "ALL", label: "ทั้งหมด" },
  { value: "APPROVED", label: "ผ่าน" },
  { value: "PENDING", label: "รอตรวจ" },
  { value: "REJECTED", label: "ไม่ผ่าน" },
  { value: "HOLD", label: "พักไว้ (HOLD)" },
];

const PRODUCT_STATUS_OPTIONS: {
  value: AvailableFgProductStatusFilter;
  label: string;
}[] = [
  { value: "ALL", label: "ทั้งหมด" },
  { value: "READY", label: "พร้อมขาย" },
  { value: "NOT_READY", label: "ไม่พร้อมขาย" },
];

const EXPORT_HEADERS = [
  "ลำดับ",
  "รหัสสินค้า",
  "ชื่อสินค้า",
  "Lot No.",
  "วันที่ผลิต",
  "คลังสินค้า",
  "สถานะ QC",
  "จำนวนคงเหลือ",
  "จำนวนจอง (ประมาณการ)",
  "จำนวนพร้อมขาย",
  "หน่วยนับ",
  "สถานะสินค้า",
];

/* ความกว้างรวมต้องเป็น 1075 (TABLE_WIDTH ของ tabularReportPdf แนวนอน 1123 - 48) */
const PDF_COLUMNS: TabularPdfColumn[] = [
  { header: "ลำดับ", cells: [0], width: 44, align: "center" },
  { header: "สินค้า", cells: [1, 2], width: 232 },
  { header: "Lot", cells: [3], width: 132 },
  { header: "วันที่ผลิต", cells: [4], width: 74, align: "center" },
  { header: "คลัง", cells: [5], width: 128 },
  { header: "QC", cells: [6], width: 72, align: "center" },
  { header: "คงเหลือ", cells: [7], width: 80, numeric: true },
  { header: "จอง (ประมาณการ)", cells: [8], width: 102, numeric: true },
  { header: "พร้อมขาย", cells: [9], width: 80, numeric: true },
  { header: "หน่วย", cells: [10], width: 50, align: "center" },
  { header: "สถานะ", cells: [11], width: 81, align: "center" },
];

function toSheet(
  rows: AvailableFgReportRow[],
  groups: AvailableFgGroup[],
  asOfDate: string,
  filterLines: string[],
  collapsedKeys: Set<string>,
): TabularReport {
  const detail = (row: AvailableFgReportRow) => [
    String(row.seq),
    row.itemCode,
    row.itemName,
    row.lotNo,
    formatDate(row.manufacturingDate),
    row.warehouseName,
    row.qcStatusLabel,
    formatQty(row.quantityOnHand),
    formatQty(row.quantityReserved),
    formatQty(row.quantityAvailable),
    row.unitCode,
    row.productStatusLabel,
  ];
  // แถวแรกของแต่ละกลุ่ม = ชื่อสินค้า + ยอดรวม แล้วตามด้วยแถวราย Lot × คลัง
  const groupByKey = new Map(
    groups.map((g) => [`${g.itemCode}|${g.unitCode}`, g]),
  );
  const sheetRows: string[][] = [];
  const groupRows: number[] = [];
  const expandable: number[] = [];
  const collapsedRows: number[] = [];
  let currentKey = "";
  for (const row of rows) {
    const key = `${row.itemCode}|${row.unitCode}`;
    if (key !== currentKey) {
      currentKey = key;
      const group = groupByKey.get(key);
      groupRows.push(sheetRows.length);
      expandable.push(sheetRows.length);
      if (collapsedKeys.has(key)) collapsedRows.push(sheetRows.length);
      sheetRows.push([
        "",
        group?.itemCode ?? row.itemCode,
        group?.itemName ?? row.itemName,
        "",
        "",
        "",
        "",
        formatQty(group?.quantityOnHand ?? "0"),
        formatQty(group?.quantityReserved ?? "0"),
        formatQty(group?.quantityAvailable ?? "0"),
        row.unitCode,
        "",
      ]);
    }
    sheetRows.push(detail(row));
  }
  return {
    title: TITLE,
    subtitle: "Available Finished Goods Report",
    filename: `available-finished-goods-${asOfDate}`,
    plainMeta: true,
    meta: [`วันที่ดูยอด: ${formatDate(asOfDate)}`],
    metaRight: [
      `วันที่ออกรายงาน: ${dayjs().format("DD/MM/BBBB HH:mm")}`,
      ...filterLines,
    ],
    pdfGroup: { labelCells: [1, 2], expandable, collapsed: collapsedRows },
    notes: [HISTORICAL_STATE_NOTE, RESERVED_ESTIMATE_NOTE],
    headers: EXPORT_HEADERS,
    rows: sheetRows,
    groupRows,
    pdfColumns: PDF_COLUMNS,
    pdfOrientation: "landscape",
    pdfNoWrap: true,
    excelColumns: EXPORT_HEADERS.map((_, index) =>
      index >= 7 && index <= 9
        ? { type: "number" as const }
        : index === 0 || index === 10
          ? { type: "center" as const }
          : { type: "text" as const },
    ),
  };
}

type DisplayRow = AvailableFgReportRow & {
  key: string;
  isGroup?: boolean;
  children?: DisplayRow[];
};

/** แถวหัวกลุ่ม (ยอดรวมต่อสินค้าทุกหน้า) พร้อมแถวราย Lot × คลังเป็น children */
function withGroupRows(
  rows: AvailableFgReportRow[],
  groups: AvailableFgGroup[],
): DisplayRow[] {
  const groupByKey = new Map(
    groups.map((g) => [`${g.itemCode}|${g.unitCode}`, g]),
  );
  const out: DisplayRow[] = [];
  let current: DisplayRow | null = null;
  let currentKey = "";
  for (const row of rows) {
    const key = `${row.itemCode}|${row.unitCode}`;
    if (!current || key !== currentKey) {
      currentKey = key;
      const group = groupByKey.get(key);
      current = {
        ...row,
        key: `group-${key}-${row.seq}`,
        isGroup: true,
        seq: 0,
        itemName: group?.itemName ?? row.itemName,
        lotNo: "",
        manufacturingDate: null,
        warehouseName: "",
        qcStatusLabel: "",
        quantityOnHand: group?.quantityOnHand ?? "0",
        quantityReserved: group?.quantityReserved ?? "0",
        quantityAvailable: group?.quantityAvailable ?? "0",
        productStatusLabel: "",
        children: [],
      };
      out.push(current);
    }
    current.children!.push({ ...row, key: `row-${row.seq}` });
  }
  return out;
}

export default function AvailableFinishedGoodsReportPage() {
  const t = useT();
  const { message } = App.useApp();
  const [asOf, setAsOf] = useState<Dayjs>(() => dayjs());
  const [warehouseId, setWarehouseId] = useState<string | undefined>();
  const [keyword, setKeyword] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [qcStatus, setQcStatus] = useState<AvailableFgQcFilter>("ALL");
  const [productStatus, setProductStatus] =
    useState<AvailableFgProductStatusFilter>("ALL");
  const [applied, setApplied] = useState<AvailableFgReportQuery>(() => ({
    asOfDate: dayjs().format("YYYY-MM-DD"),
  }));
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);

  const warehousesQuery = useWarehousesQuery({ isActive: true });
  const reportQuery = useAvailableFgReportQuery({ ...applied, page, limit });

  const data = reportQuery.data?.data;
  const tableRows = useMemo(
    () => withGroupRows(data?.items ?? [], data?.groups ?? []),
    [data],
  );
  // กลุ่มที่ยุบอยู่ — ยุบแล้วเหลือแต่แถวหัวกลุ่ม (ยอดรวม) · ไอคอน + / − เป็นของ antd เหมือนรายงานอื่น
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const groupKeys = useMemo(() => tableRows.map((r) => r.key), [tableRows]);
  const expandedRowKeys = groupKeys.filter((k) => !collapsed.has(k));
  const total = data?.total ?? 0;
  const asOfDate = data?.asOfDate || applied.asOfDate || "";

  const canExport =
    !isMatrixPermissionMode() || hasPermission("REPORTS_AVAILABLE_FG.EXPORT");

  const columns = useMemo<ColumnsType<DisplayRow>>(
    () => [
      {
        title: t("ลำดับ"),
        dataIndex: "seq",
        width: 70,
        render: (value: number, row) => (row.isGroup ? "" : value),
      },
      { title: t("รหัสสินค้า"), dataIndex: "itemCode", width: 110 },
      { title: t("ชื่อสินค้า"), dataIndex: "itemName", width: 200 },
      { title: "Lot No.", dataIndex: "lotNo", width: 130 },
      {
        title: t("วันที่ผลิต"),
        dataIndex: "manufacturingDate",
        width: 110,
        render: (value: string | null, row) =>
          row.isGroup ? "" : formatDate(value),
      },
      { title: t("คลังสินค้า"), dataIndex: "warehouseName", width: 170 },
      {
        title: t("สถานะ QC"),
        dataIndex: "qcStatusLabel",
        width: 110,
        render: (value: string) => t(value),
      },
      {
        title: t("จำนวนคงเหลือ"),
        dataIndex: "quantityOnHand",
        align: "right",
        width: 130,
        render: (value: string) => formatQty(value),
      },
      {
        title: t("จำนวนจอง (ประมาณการ)"),
        dataIndex: "quantityReserved",
        align: "right",
        width: 170,
        render: (value: string) => formatQty(value),
      },
      {
        title: t("จำนวนพร้อมขาย"),
        dataIndex: "quantityAvailable",
        align: "right",
        width: 140,
        render: (value: string) => <strong>{formatQty(value)}</strong>,
      },
      { title: t("หน่วยนับ"), dataIndex: "unitCode", width: 80 },
      {
        title: t("สถานะสินค้า"),
        dataIndex: "productStatusLabel",
        width: 120,
        render: (value: string) => t(value),
      },
    ],
    [t],
  );

  const applySearch = () => {
    setPage(1);
    setApplied({
      asOfDate: asOf.format("YYYY-MM-DD"),
      warehouseId,
      q: keyword.trim() || undefined,
      lotNo: lotNo.trim() || undefined,
      qcStatus,
      productStatus,
    });
  };

  const clearFilters = () => {
    const today = dayjs();
    setAsOf(today);
    setWarehouseId(undefined);
    setKeyword("");
    setLotNo("");
    setQcStatus("ALL");
    setProductStatus("ALL");
    setPage(1);
    setApplied({ asOfDate: today.format("YYYY-MM-DD") });
  };

  const filterSummary = () => {
    const lines: string[] = [];
    const wh = warehousesQuery.data?.data.find((w) => w.id === applied.warehouseId);
    if (wh) lines.push(`คลังสินค้า: ${wh.warehouseName}`);
    if (applied.q) lines.push(`สินค้า: ${applied.q}`);
    if (applied.lotNo) lines.push(`Lot No.: ${applied.lotNo}`);
    const qc = QC_OPTIONS.find((o) => o.value === applied.qcStatus);
    if (qc && qc.value !== "ALL") lines.push(`สถานะ QC: ${qc.label}`);
    const ps = PRODUCT_STATUS_OPTIONS.find((o) => o.value === applied.productStatus);
    if (ps && ps.value !== "ALL") lines.push(`สถานะสินค้า: ${ps.label}`);
    return lines;
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(format);
    try {
      const exported = await exportAvailableFgReport(getAccessToken(), applied);
      await downloadTabularReport(
        format,
        toSheet(
          exported.data.items,
          exported.data.groups ?? [],
          exported.data.asOfDate || applied.asOfDate || "",
          filterSummary(),
          new Set(
            tableRows
              .filter((r) => collapsed.has(r.key))
              .map((r) => `${r.itemCode}|${r.unitCode}`),
          ),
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
        eyebrow="Reports · Available Finished Goods"
        icon={<CheckSquareOutlined />}
        title={t(TITLE)}
        subtitle={t("ยอดสินค้าสำเร็จรูปที่พร้อมขาย ณ วันที่เลือก แยกตาม Lot และคลัง")}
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
          <span className={styles.statLabel}>{t("จำนวนแถว (Lot × คลัง)")}</span>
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
              {t("รวมพร้อมขาย")} ({sum.unitCode})
            </span>
            <span className={styles.statValue}>
              {formatQty(sum.quantityAvailable)}
            </span>
            <span className={styles.statHint}>
              {t("คงเหลือ")} {formatQty(sum.quantityOnHand)}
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
            t("สถานะ QC"),
            <Select
              value={qcStatus}
              options={QC_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
              onChange={setQcStatus}
            />,
          )}
          {filterItem(
            t("สถานะสินค้า"),
            <Select
              value={productStatus}
              options={PRODUCT_STATUS_OPTIONS.map((o) => ({
                ...o,
                label: t(o.label),
              }))}
              onChange={setProductStatus}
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
          <div className={styles.toolbarActions}>
            <Button
              icon={<PlusSquareOutlined />}
              disabled={expandedRowKeys.length === groupKeys.length}
              onClick={() => setCollapsed(new Set())}
            >
              {t("ขยายทั้งหมด")}
            </Button>
            <Button
              icon={<MinusSquareOutlined />}
              disabled={expandedRowKeys.length === 0}
              onClick={() => setCollapsed(new Set(groupKeys))}
            >
              {t("ยุบทั้งหมด")}
            </Button>
          </div>
        </div>
        <Table<DisplayRow>
          rowKey="key"
          rowClassName={(row) => (row.isGroup ? styles.groupRow : "")}
          loading={reportQuery.isLoading}
          columns={columns}
          dataSource={tableRows}
          pagination={false}
          className={styles.table}
          scroll={{ x: 1500 }}
          expandable={{
            expandedRowKeys,
            expandRowByClick: true,
            onExpand: (expanded, row) => {
              setCollapsed((prev) => {
                const next = new Set(prev);
                if (expanded) next.delete(row.key);
                else next.add(row.key);
                return next;
              });
            },
          }}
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

      <Alert
        type="info"
        showIcon
        title={t("หมายเหตุ")}
        description={
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t(HISTORICAL_STATE_NOTE)}</li>
            <li>{t(RESERVED_ESTIMATE_NOTE)}</li>
          </ul>
        }
      />
    </div>
  );
}
