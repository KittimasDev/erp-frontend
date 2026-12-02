"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  App,
  Button,
  DatePicker,
  Input,
  Select,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  InfoCircleOutlined,
  ClearOutlined,
  HistoryOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";

import ReportExportButtons, {
  type ReportExportFormat,
} from "@/components/reports/ReportExportButtons";
import { tNow, useT } from "@/lib/i18n/useT";
import {
  hasPermission,
  isMatrixPermissionMode,
} from "@/lib/auth/permissions-access";
import { useStockMovementsQuery } from "@/hooks/inventory/useInventoryQueries";
import { useWarehousesQuery } from "@/hooks/warehouses/useWarehousesQuery";
import { formatErpDate, formatErpTime } from "@/lib/datetime/erp-timezone";
import type {
  StockMovementQueryParams,
  StockMovementRow,
} from "@/types/inventory";
import {
  resolveStockMovementTypeLabel,
  STOCK_MOVEMENT_TYPE_LABEL,
} from "@/types/inventory";
import {
  describeReferenceDoc,
  describeStockMovement,
  isSalesOutMovement,
} from "@/utils/stock-movement-display";
import {
  getInventoryPageScope,
  inventoryScopeApiFilter,
  isFgInventoryScope,
} from "./inventory-page-copy";
import styles from "./StockMovementsPage.module.css";
import PageHeader from "@/components/common/PageHeader";

type DraftFilters = {
  warehouseId?: string;
  movementType?: string;
  q: string;
  range: [Dayjs, Dayjs] | null;
};

const MOVEMENT_OPTIONS = Object.entries(STOCK_MOVEMENT_TYPE_LABEL).map(
  ([value, label]) => ({ value, label }),
);

const PAGE_SIZE = 20;

function formatQty(value?: string) {
  const n = Number(value ?? 0);
  if (Number.isNaN(n) || Math.abs(n) < 1e-9) return "—";
  return n.toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

function formatQtyTotal(value: number) {
  return value.toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}

function formatMoney(value?: string | number) {
  const n = Number(value ?? 0);
  if (Number.isNaN(n)) return "—";
  return n.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function pageCopy(
  searchParams: { get(name: string): string | null } | null,
  itemCategoryCode?: string,
) {
  const scope = getInventoryPageScope(searchParams, itemCategoryCode);
  if (scope) {
    return {
      eyebrow: tNow(scope.eyebrow),
      title: tNow(scope.title),
      subtitle: tNow("ตรวจสอบประวัติความเคลื่อนไหวของสินค้า"),
    };
  }
  return {
    eyebrow: "Inventory · Audit",
    title: tNow("ประวัติความเคลื่อนไหวสต๊อก"),
    subtitle:
      tNow("ตรวจสอบรับเข้า · เบิกออก · ขายออก · ปรับยอด · โอนคลัง พร้อมเอกสารต้นทาง"),
  };
}

export default function StockMovementsPage() {
  const t = useT();
  const { message } = App.useApp();
  const searchParams = useSearchParams();
  const scopeFilter = inventoryScopeApiFilter(searchParams);
  const copy = pageCopy(searchParams, scopeFilter.itemCategoryCode);
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);
  const screenCode = isFgInventoryScope(searchParams)
    ? "FG_STOCK_MOVEMENTS"
    : "STOCK_MOVEMENTS";
  const canExport =
    !isMatrixPermissionMode() || hasPermission(`${screenCode}.EXPORT`);

  const [draft, setDraft] = useState<DraftFilters>({
    q: "",
    range: null,
  });
  const [filters, setFilters] = useState<StockMovementQueryParams>({
    ...scopeFilter,
  });
  const [page, setPage] = useState(1);

  const movementsQuery = useStockMovementsQuery({
    ...filters,
    itemCategoryCode: scopeFilter.itemCategoryCode,
    isFinishedGood: scopeFilter.isFinishedGood,
  });
  const warehousesQuery = useWarehousesQuery({ isActive: true });
  const rows = useMemo(() => {
    const list = movementsQuery.data?.data ?? [];
    // ล่าสุดขึ้นก่อน — ใช้ createdAt (เวลาทำรายการ) เป็นหลัก
    return [...list].sort((a, b) => {
      const aTime = new Date(a.createdAt ?? a.movementDate).getTime();
      const bTime = new Date(b.createdAt ?? b.movementDate).getTime();
      return bTime - aTime;
    });
  }, [movementsQuery.data?.data]);

  const warehouseOptions = useMemo(
    () =>
      (warehousesQuery.data?.data ?? []).map((w) => ({
        value: w.id,
        label: `${w.warehouseCode} — ${w.warehouseName}`,
      })),
    [warehousesQuery.data?.data],
  );

  const summary = useMemo(() => {
    let inQty = 0;
    let outQty = 0;
    let salesCount = 0;
    let revenue = 0;
    let expense = 0;
    for (const row of rows) {
      inQty += Number(row.quantityIn) || 0;
      outQty += Number(row.quantityOut) || 0;
      revenue += Number(row.revenueAmount) || 0;
      expense += Number(row.expenseAmount) || 0;
      if (isSalesOutMovement(row)) {
        salesCount += 1;
      }
    }
    return { inQty, outQty, salesCount, revenue, expense, total: rows.length };
  }, [rows]);

  const columns: ColumnsType<StockMovementRow> = [
    {
      title: t("ลำดับ"),
      key: "index",
      width: 72,
      align: "center",
      render: (_value, _row, index) => (page - 1) * PAGE_SIZE + index + 1,
    },
    {
      title: t("วันเวลา"),
      dataIndex: "movementDate",
      key: "movementDate",
      width: 150,
      render: (_v: string, row) => {
        // วันจาก movementDate / เวลาจริงจาก createdAt (movementDate เก่ามักเป็น 00:00 UTC)
        const dateText = formatErpDate(row.movementDate);
        const timeText = formatErpTime(row.createdAt ?? row.movementDate);
        if (dateText === "—" && timeText === "—") return "—";
        return (
          <div className={styles.dateCell}>
            <span className={styles.dateMain}>{dateText}</span>
            <span className={styles.dateSub}>{timeText}</span>
          </div>
        );
      },
    },
    {
      title: t("ประเภท"),
      dataIndex: "movementType",
      key: "movementType",
      width: 120,
      render: (_v: string, row) => {
        const label = resolveStockMovementTypeLabel(row);
        return (
          <Tag color={describeStockMovement(row).tagColor}>{t(label)}</Tag>
        );
      },
    },
    {
      title: t("รายการ"),
      key: "movementName",
      width: 240,
      render: (_v, row) => {
        const d = describeStockMovement(row);
        const remark = row.remark?.trim();
        return (
          <div className={styles.movementCell}>
            <span className={styles.movementStatus}>{t(d.name)}</span>
            {remark ? (
              <Tooltip title={remark} placement="topLeft">
                <span className={styles.movementDetail}>{remark}</span>
              </Tooltip>
            ) : null}
          </div>
        );
      },
    },
    {
      title: t("สินค้า"),
      key: "item",
      width: 220,
      render: (_, row) => (
        <div className={styles.itemCell}>
          <span className={styles.itemCode}>{row.itemCode}</span>
          <span className={styles.itemName}>{row.itemNameTh}</span>
        </div>
      ),
    },
    {
      title: t("คลัง / ตำแหน่ง"),
      key: "place",
      width: 150,
      render: (_, row) => (
        <div className={styles.placeCell}>
          <span className={styles.placeMain}>{row.warehouseCode}</span>
          <span className={styles.placeSub}>{row.locationCode}</span>
        </div>
      ),
    },
    {
      title: t("จำนวนเข้า"),
      dataIndex: "quantityIn",
      key: "quantityIn",
      align: "right",
      width: 100,
      render: (v: string) => {
        const n = Number(v);
        if (!n) return <span className={styles.qtyMuted}>—</span>;
        return <span className={styles.qtyIn}>{formatQty(v)}</span>;
      },
    },
    {
      title: t("จำนวนออก"),
      dataIndex: "quantityOut",
      key: "quantityOut",
      align: "right",
      width: 100,
      render: (v: string) => {
        const n = Number(v);
        if (!n) return <span className={styles.qtyMuted}>—</span>;
        return <span className={styles.qtyOut}>{formatQty(v)}</span>;
      },
    },
    {
      title: t("หน่วยนับ"),
      dataIndex: "unitCode",
      key: "unitCode",
      width: 90,
      render: (value?: string) =>
        value ? value : <span className={styles.qtyMuted}>—</span>,
    },
    {
      title: t("มูลค่า (บาท)"),
      key: "money",
      align: "right",
      width: 130,
      render: (_, row) => {
        const revenue = Number(row.revenueAmount) || 0;
        const expense = Number(row.expenseAmount) || 0;
        if (revenue > 0) {
          return (
            <span className={styles.moneyIn}>{formatMoney(revenue)}</span>
          );
        }
        if (expense > 0) {
          return (
            <span className={styles.moneyOut}>{formatMoney(expense)}</span>
          );
        }
        return <span className={styles.qtyMuted}>—</span>;
      },
    },
    {
      title: t("ต้นทุน"),
      dataIndex: "amount",
      key: "amount",
      align: "right",
      width: 130,
      render: (value: string) => formatMoney(value),
    },
    {
      title: (
        <Tooltip title={t("ยอดรวมสินค้าทุก Lot ในคลังและตำแหน่งนั้น ณ เวลาที่เกิดรายการ ไม่ใช่ยอดคงเหลือของ Lot ในแถวนี้")}>
          <span>
            {t("ยอดคงเหลือรวมหลังรายการ")}{" "}
            <InfoCircleOutlined style={{ color: "#8c8c8c" }} />
          </span>
        </Tooltip>
      ),
      dataIndex: "balanceQuantityAfter",
      key: "balanceQuantityAfter",
      align: "right",
      width: 170,
      render: (v: string) => (
        <span className={styles.qtyBalance}>{formatQty(v)}</span>
      ),
    },
    {
      title: "Lot",
      dataIndex: "lotNo",
      key: "lotNo",
      width: 140,
      render: (v?: string) => v || "—",
    },
    {
      title: t("เอกสารอ้างอิง"),
      key: "ref",
      width: 200,
      render: (_, row) => {
        const ref = describeReferenceDoc(row);
        if (!ref) return "—";
        return (
          <Tooltip title={row.referenceDocType || undefined}>
            <div className={styles.refChip}>
              {ref.typeLabel ? (
                <span className={styles.refType}>{t(ref.typeLabel)}</span>
              ) : null}
              <span className={styles.refNo}>{ref.docNo ?? "—"}</span>
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: t("ผู้ทำรายการ"),
      dataIndex: "createdByName",
      key: "createdByName",
      width: 130,
      render: (v?: string) => v || "—",
    },
  ];

  const applySearch = () => {
    setPage(1);
    setFilters({
      warehouseId: draft.warehouseId,
      movementType: draft.movementType,
      q: draft.q.trim() || undefined,
      from: draft.range?.[0]?.format("YYYY-MM-DD"),
      to: draft.range?.[1]?.format("YYYY-MM-DD"),
      ...scopeFilter,
    });
  };

  const clearFilters = () => {
    setPage(1);
    setDraft({ q: "", range: null });
    setFilters({ ...scopeFilter });
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(format);
    try {
      const [
        { downloadTabularReport },
        { resolveInventoryScopeTag, toStockMovementsSheet },
      ] = await Promise.all([
        import("@/utils/downloadTabularReport"),
        import("@/utils/inventoryExportSheets"),
      ]);
      const scopeTag = resolveInventoryScopeTag(scopeFilter.isFinishedGood);
      const warehouseLabel = filters.warehouseId
        ? warehouseOptions.find((o) => o.value === filters.warehouseId)?.label
        : null;
      const meta = [
        warehouseLabel ? `คลัง: ${warehouseLabel}` : "คลัง: ทุกคลัง",
        filters.movementType
          ? `ประเภท: ${STOCK_MOVEMENT_TYPE_LABEL[filters.movementType] ?? filters.movementType}`
          : null,
        filters.from || filters.to
          ? `ช่วงวันที่: ${filters.from ? dayjs(filters.from).format("DD/MM/BBBB") : "…"} – ${filters.to ? dayjs(filters.to).format("DD/MM/BBBB") : "…"}`
          : null,
        filters.q ? `ค้นหา: "${filters.q}"` : null,
      ].filter((v): v is string => Boolean(v));
      const sheet = toStockMovementsSheet(rows, {
        title: copy.title,
        scopeTag,
        meta,
      });
      await downloadTabularReport(format, sheet);
    } catch {
      message.error(t("ดาวน์โหลดรายงานไม่สำเร็จ"));
    } finally {
      setExporting(null);
    }
  };

  if (movementsQuery.isLoading && !movementsQuery.data) {
    return (
      <div className={styles.page} style={{ padding: 48, textAlign: "center" }}>
        <Spin />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow={copy.eyebrow}
        icon={<HistoryOutlined />}
        title={copy.title}
        subtitle={copy.subtitle}
        controls={
          <>
<div className={styles.headerMeta}>
          <span className={styles.headerMetaLabel}>{t("รายการที่พบ")}</span>
          <span className={styles.headerMetaValue}>{summary.total}</span>
        </div>
          </>
        }
        actions={
          <ReportExportButtons
            canExport={canExport}
            downloading={exporting}
            onExport={(format) => void handleExport(format)}
          />
        }
      />

      <div className={styles.summaryRow}>
        <div className={`${styles.summaryCard} ${styles.summaryIn}`}>
          <span>{t("ยอดเข้า (ในผลลัพธ์)")}</span>
          <strong>{formatQtyTotal(summary.inQty)}</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.summaryOut}`}>
          <span>{t("ยอดออก (ในผลลัพธ์)")}</span>
          <strong>{formatQtyTotal(summary.outQty)}</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.summaryIn}`}>
          <span>{t("รายรับ (ในผลลัพธ์)")}</span>
          <strong>{formatMoney(summary.revenue)}</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.summaryOut}`}>
          <span>{t("รายจ่าย (ในผลลัพธ์)")}</span>
          <strong>{formatMoney(summary.expense)}</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.summarySales}`}>
          <span>{t("รายการขายออก")}</span>
          <strong>{summary.salesCount}</strong>
        </div>
        <div className={styles.summaryCard}>
          <span>{t("ทั้งหมดในตาราง")}</span>
          <strong>{summary.total}</strong>
        </div>
      </div>

      <section className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <div className={styles.filterItem}>
            <label>{t("คลัง")}</label>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t("ทุกคลัง")}
              value={draft.warehouseId}
              onChange={(warehouseId) =>
                setDraft((d) => ({ ...d, warehouseId }))
              }
              options={warehouseOptions}
            />
          </div>
          <div className={styles.filterItem}>
            <label>{t("ประเภท")}</label>
            <Select
              allowClear
              placeholder={t("ทุกประเภท")}
              value={draft.movementType}
              onChange={(movementType) =>
                setDraft((d) => ({ ...d, movementType }))
              }
              options={MOVEMENT_OPTIONS.map((o) => ({ value: o.value, label: `${o.value} — ${t(o.label)}` }))}
            />
          </div>
          <div className={styles.filterItem}>
            <label>{t("ช่วงวันที่")}</label>
            <DatePicker.RangePicker
              style={{ width: "100%" }}
              value={draft.range}
              onChange={(range) =>
                setDraft((d) => ({
                  ...d,
                  range: range as [Dayjs, Dayjs] | null,
                }))
              }
              format="DD/MM/BBBB"
            />
          </div>
          <div className={styles.filterItem}>
            <label>{t("ค้นหา")}</label>
            <Input
              allowClear
              placeholder={t("สินค้า / เลขเอกสาร / Lot")}
              value={draft.q}
              onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
              onPressEnter={applySearch}
            />
          </div>
        </div>
        <div className={styles.filterActions}>
          <Button
            className={styles.secondaryBtn}
            icon={<ClearOutlined />}
            onClick={clearFilters}
          >
            {t("ล้าง")}
          </Button>
          <Button
            type="primary"
            className={styles.primaryBtn}
            icon={<SearchOutlined />}
            loading={movementsQuery.isFetching}
            onClick={applySearch}
          >
            {t("ค้นหา")}
          </Button>
        </div>
      </section>

      <section className={styles.tableCard}>
        <div className={styles.tableToolbar}>
          <div className={styles.toolbarLeft}>
            <p className={styles.toolbarTitle}>{t("รายการเคลื่อนไหว")}</p>
            <p className={styles.toolbarHint}>
              {t("สีเขียว = เข้าคลัง / รายรับ · สีแดง = ออกคลัง / รายจ่าย · สีฟ้า = ขายออกจากใบเบิก (มูลค่าจากราคาใบสั่งขาย)")}
            </p>
          </div>
        </div>
        <Table
          rowKey="id"
          className={styles.table}
          columns={columns}
          dataSource={rows}
          loading={movementsQuery.isFetching}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            showTotal: (total) => t("ทั้งหมด {n} รายการ", { n: total }),
            showSizeChanger: false,
            onChange: (next) => setPage(next),
          }}
          scroll={{ x: 2082 }}
          locale={{ emptyText: t("ยังไม่มีการเคลื่อนไหวตามเงื่อนไข") }}
        />
      </section>
    </div>
  );
}
