"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { App, Checkbox, DatePicker, Select, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs, { type Dayjs } from "dayjs";

import { useArAgingReportQuery } from "@/hooks/sales-reports/useSalesReportsQuery";
import { useCustomersQuery } from "@/hooks/customers/useCustomersQuery";
import {
  downloadArAgingReportCsv,
  fetchAllReportRows,
  getArAgingReport,
} from "@/lib/api/sales-reports";
import {
  hasPermission,
  isMatrixPermissionMode,
} from "@/lib/auth/permissions-access";
import { getAccessToken } from "@/lib/auth/token";
import type { ArAgingRow } from "@/types/sales-reports";
import {
  PAYMENT_TERM_TYPE_COLOR,
  PAYMENT_TERM_TYPE_LABEL,
  type PaymentTermType,
} from "@/types/payment-terms";
import { describeDueCountdown, type DueCountdownTone } from "@/utils/arDueCountdown";
import { salesInvoicePaymentStatusLabel } from "@/types/sales-invoices";
import { useT } from "@/lib/i18n/useT";
import { useLanguage } from "@/lib/i18n/language";
import { formatMoney as formatMoneyByLang } from "@/lib/i18n/format";
import type { Language } from "@/lib/i18n/translate";
import ReportExportButtons, {
  type ReportExportFormat,
} from "@/components/reports/ReportExportButtons";
import { downloadTabularReport } from "@/utils/downloadTabularReport";
import { toArAgingSheet } from "@/utils/salesReportSheets";
import masterStyles from "@/components/masters/shared/master-page.module.css";
import FilterCard, { FilterField } from "@/components/common/FilterCard";
import PageHeader from "@/components/common/PageHeader";
import CopyDocNo from "@/components/common/CopyDocNo";

/** สีอายุหนี้: เขียว = ยังไม่ใกล้ครบกำหนด · ส้ม = ภายใน 7 วัน/วันนี้ · แดง = เกินกำหนด */
const COUNTDOWN_COLOR: Record<DueCountdownTone, string> = {
  success: "success",
  warning: "warning",
  danger: "error",
  default: "default",
};

const PAYMENT_TERM_TYPES = Object.keys(PAYMENT_TERM_TYPE_LABEL) as PaymentTermType[];

const PAGE_SIZE = 20;

function formatMoney(value: string | undefined, lang: Language) {
  const n = Number(value ?? 0);
  if (Number.isNaN(n)) return "—";
  return formatMoneyByLang(n, lang);
}

function formatDate(value?: string) {
  return value ? dayjs(value).format("DD/MM/BBBB") : "—";
}

export default function ArAgingReportPage() {
  const t = useT();
  const lang = useLanguage();
  const [draftRange, setDraftRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [draftCustomerId, setDraftCustomerId] = useState<string | undefined>();
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [draftAdjustments, setDraftAdjustments] = useState(false);
  const [includeAdjustments, setIncludeAdjustments] = useState(false);
  const [draftPaymentTermType, setDraftPaymentTermType] = useState<PaymentTermType | undefined>();
  const [paymentTermType, setPaymentTermType] = useState<PaymentTermType | undefined>();
  const [page, setPage] = useState(1);
  const applyFilters = () => {
    setRange(draftRange);
    setCustomerId(draftCustomerId);
    setPaymentTermType(draftPaymentTermType);
    setIncludeAdjustments(draftAdjustments);
    setPage(1);
  };
  const clearFilters = () => {
    setDraftRange(null);
    setDraftCustomerId(undefined);
    setDraftAdjustments(false);
    setDraftPaymentTermType(undefined);
    setRange(null);
    setCustomerId(undefined);
    setPaymentTermType(undefined);
    setIncludeAdjustments(false);
    setPage(1);
  };
  const [downloading, setDownloading] = useState<ReportExportFormat | null>(null);
  const { message } = App.useApp();
  /** CSV เดิมไม่ผูกสิทธิ์ (backend เช็คแค่ VIEW) — Excel/PDF ที่เพิ่มใหม่ผูก EXPORT เหมือนรายงานตัวอื่น */
  const canExport =
    !isMatrixPermissionMode() ||
    hasPermission("REPORTS_AR_AGING.EXPORT") ||
    hasPermission("FINANCE_REPORT_RECEIVABLES.EXPORT");

  const customersQuery = useCustomersQuery({ isActive: true });

  const queryParams = useMemo(
    () => ({
      dateFrom: range?.[0]?.format("YYYY-MM-DD"),
      dateTo: range?.[1]?.format("YYYY-MM-DD"),
      customerId,
      paymentTermType,
      includeAdjustments: includeAdjustments || undefined,
      page,
      limit: PAGE_SIZE,
    }),
    [range, customerId, paymentTermType, includeAdjustments, page],
  );

  const reportQuery = useArAgingReportQuery(queryParams);
  const data = reportQuery.data?.data;
  const summary = data?.summary;

  const handleExport = async (format: ReportExportFormat) => {
    setDownloading(format);
    try {
      if (format === "csv") {
        await downloadArAgingReportCsv(getAccessToken(), queryParams);
        return;
      }
      const all = await fetchAllReportRows((exportPage, limit) =>
        getArAgingReport(getAccessToken(), { ...queryParams, page: exportPage, limit }),
      );
      if (all.truncated) {
        message.warning(t("มี {total} ใบ — ไฟล์มีเฉพาะ 5,000 ใบแรก", { total: all.total.toLocaleString(lang === "en" ? "en-GB" : "th-TH") }));
      }
      const customer = (customersQuery.data?.data ?? []).find((c) => c.id === customerId);
      await downloadTabularReport(
        format,
        toArAgingSheet(all.rows, all.first.summary, {
          dateFrom: queryParams.dateFrom,
          dateTo: queryParams.dateTo,
          filters: [
            ...(customer ? [`ลูกค้า: ${customer.customerCode} — ${customer.nameTh}`] : []),
            ...(paymentTermType ? [`ประเภทการชำระเงิน: ${PAYMENT_TERM_TYPE_LABEL[paymentTermType]}`] : []),
            ...(includeAdjustments ? ["เอกสารปรับหนี้: แสดงใบลดหนี้และใบเพิ่มหนี้ใต้ใบแจ้งหนี้"] : []),
          ],
          total: all.total,
          truncated: all.truncated,
        }),
      );
    } catch {
      message.error(t("ดาวน์โหลดรายงานไม่สำเร็จ"));
    } finally {
      setDownloading(null);
    }
  };

  // ลำดับ: ลำดับ → เลขที่ → ลูกค้า → ยอดเงิน 3 ช่อง → สถานะชำระ → ประเภทการชำระเงิน → วันที่ออก → วันที่ครบกำหนด → อายุหนี้
  const columns: ColumnsType<ArAgingRow> = [
    {
      title: t("ลำดับ"),
      key: "seq",
      width: 64,
      align: "center",
      render: (_, __, index) => (page - 1) * PAGE_SIZE + index + 1,
    },
    {
      title: t("เลขที่ใบแจ้งหนี้"),
      dataIndex: "invoiceNo",
      width: 150,
      render: (value: string, row) => (
        <CopyDocNo value={value}>
        <Link href={`/finance/receivables/ar-invoices/${row.invoiceId}`} style={{ whiteSpace: "nowrap" }}>
          {value}
        </Link>
        </CopyDocNo>
      ),
    },
    {
      title: t("ลูกค้า"),
      key: "customer",
      width: 200,
      render: (_, row) =>
        row.customerId ? (
          <Link href={`/customers/${row.customerId}`}>
            {row.customerName ?? row.customerCode ?? "—"}
          </Link>
        ) : (
          "—"
        ),
    },
    {
      title: t("ยอดรวม"),
      dataIndex: "totalAmount",
      width: 120,
      align: "right",
      render: (v: string) => <span style={{ whiteSpace: "nowrap" }}>{formatMoney(v, lang)}</span>,
    },
    {
      title: t("ชำระแล้ว"),
      dataIndex: "paidAmount",
      width: 120,
      align: "right",
      render: (v: string) => <span style={{ whiteSpace: "nowrap" }}>{formatMoney(v, lang)}</span>,
    },
    {
      title: t("คงค้าง"),
      dataIndex: "outstandingAmount",
      width: 120,
      align: "right",
      render: (v: string) => <strong style={{ whiteSpace: "nowrap" }}>{formatMoney(v, lang)}</strong>,
    },
    {
      title: t("สถานะชำระ"),
      dataIndex: "paymentStatus",
      width: 110,
      render: (v: string) => salesInvoicePaymentStatusLabel(v, lang),
    },
    {
      title: t("ประเภทการชำระเงิน"),
      dataIndex: "paymentTermType",
      width: 160,
      render: (v: PaymentTermType | undefined, row) =>
        v ? (
          <Tag color={PAYMENT_TERM_TYPE_COLOR[v] ?? "default"} title={row.paymentTermName}>
            {t(PAYMENT_TERM_TYPE_LABEL[v] ?? v)}
          </Tag>
        ) : (
          "—"
        ),
    },
    {
      title: t("วันที่ออก"),
      dataIndex: "invoiceDate",
      width: 110,
      align: "center",
      render: (v: string) => formatDate(v),
    },
    {
      title: t("วันที่ครบกำหนด"),
      dataIndex: "dueDate",
      width: 120,
      align: "center",
      render: (v?: string) => formatDate(v),
    },
    {
      title: t("อายุหนี้"),
      key: "dueCountdown",
      width: 140,
      align: "center",
      render: (_, row) => {
        const countdown = describeDueCountdown(row);
        return (
          <Tag color={COUNTDOWN_COLOR[countdown.tone]} style={{ marginInlineEnd: 0 }}>
            {t(countdown.text, countdown.vars)}
          </Tag>
        );
      },
    },
  ];

  return (
    <section className={masterStyles.page}>
      <PageHeader
        eyebrow="REPORTS · ACCOUNTS RECEIVABLE"
        title={t("รายงานสถานะลูกหนี้")}
        subtitle={t("ใบแจ้งหนี้ที่ยังไม่ชำระครบ พร้อมช่วงอายุหนี้")}
        actions={
          <>
<ReportExportButtons
          canExport={canExport}
          downloading={downloading}
          onExport={(format) => void handleExport(format)}
        />
          </>
        }
      />

      <div className={masterStyles.summaryRow} style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className={`${masterStyles.summaryCard} ${masterStyles.summaryTotal}`}>
          <span className={masterStyles.summaryLabel}>{t("ยอดออกใบแจ้งหนี้รวม")}</span>
          <strong>{formatMoney(summary?.totalInvoiced, lang)}</strong>
        </div>
        <div className={`${masterStyles.summaryCard} ${masterStyles.summaryActive}`}>
          <span className={masterStyles.summaryLabel}>{t("ชำระแล้วรวม")}</span>
          <strong>{formatMoney(summary?.totalPaid, lang)}</strong>
        </div>
        <div className={masterStyles.summaryCard}>
          <span className={masterStyles.summaryLabel}>{t("คงค้างรวม")}</span>
          <strong>{formatMoney(summary?.totalOutstanding, lang)}</strong>
        </div>
        <div className={`${masterStyles.summaryCard} ${masterStyles.summaryInactive}`}>
          <span className={masterStyles.summaryLabel}>{t("เกินกำหนดชำระ")}</span>
          <strong>{formatMoney(summary?.overdueAmount, lang)}</strong>
        </div>
      </div>

      <FilterCard onSearch={applyFilters} onClear={clearFilters} loading={reportQuery.isFetching}>
        <FilterField label={t("วันที่ออก")} wide>
          <DatePicker.RangePicker
            style={{ width: "100%" }}
            format="DD/MM/BBBB"
            value={draftRange}
            onChange={(values) =>
              setDraftRange(values && values[0] && values[1] ? [values[0], values[1]] : null)
            }
          />
        </FilterField>
        <FilterField label={t("ลูกค้า")}>
          <Select
            allowClear
            showSearch
            style={{ width: "100%" }}
            placeholder={t("ลูกค้าทั้งหมด")}
            optionFilterProp="label"
            value={draftCustomerId}
            onChange={setDraftCustomerId}
            options={(customersQuery.data?.data ?? []).map((c) => ({
              value: c.id,
              label: `${c.customerCode} — ${c.nameTh}`,
            }))}
          />
        </FilterField>
        <FilterField label={t("ประเภทการชำระเงิน")}>
          <Select
            allowClear
            style={{ width: "100%" }}
            placeholder={t("ทุกประเภท")}
            value={draftPaymentTermType}
            onChange={setDraftPaymentTermType}
            options={PAYMENT_TERM_TYPES.map((type) => ({
              value: type,
              label: t(PAYMENT_TERM_TYPE_LABEL[type]),
            }))}
          />
        </FilterField>
        <FilterField label={t("เอกสารปรับหนี้")}>
          <Checkbox checked={draftAdjustments} onChange={(event) => setDraftAdjustments(event.target.checked)}>
            {t("แสดงใบลดหนี้และใบเพิ่มหนี้ใต้ใบแจ้งหนี้")}
          </Checkbox>
        </FilterField>
      </FilterCard>

      <div className={masterStyles.tableCard}>
        <div className={masterStyles.tableHeader}>
          <div>
            <div className={masterStyles.tableEyebrow}>{t("รายการ")}</div>
            <h3>{t("ใบแจ้งหนี้ค้างชำระ")}</h3>
          </div>
          <span className={masterStyles.tableCount}>{lang === "en" ? `${data?.total ?? 0} invoices` : `${data?.total ?? 0} ใบ`}</span>
        </div>
        <Table
          className={masterStyles.dataTable}
          rowKey="invoiceId"
          columns={columns}
          dataSource={data?.items ?? []}
          loading={reportQuery.isFetching}
          scroll={{ x: 1414 }}
          expandable={
            includeAdjustments
              ? {
                  rowExpandable: (row) => (row.adjustments?.length ?? 0) > 0,
                  expandedRowRender: (row) => (
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="docNo"
                      dataSource={row.adjustments ?? []}
                      columns={[
                        {
                          title: t("ประเภท"),
                          dataIndex: "kind",
                          render: (kind: string) =>
                            kind === "DEBIT_NOTE" ? t("ใบเพิ่มหนี้") : t("ใบลดหนี้"),
                        },
                        { title: t("เลขที่"), dataIndex: "docNo" },
                        { title: t("วันที่"), dataIndex: "docDate", render: (v: string) => formatDate(v) },
                        { title: t("ใบกำกับ"), dataIndex: "taxInvoiceNo", render: (v?: string) => v || "—" },
                        {
                          title: t("ยอดเอกสาร"),
                          dataIndex: "amount",
                          align: "right",
                          render: (v: string) => formatMoney(v, lang),
                        },
                      ]}
                    />
                  ),
                }
              : undefined
          }
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: data?.total ?? 0,
            onChange: setPage,
            showTotal: (total) => t("ทั้งหมด {n} รายการ", { n: total }),
          }}
        />
      </div>
    </section>
  );
}
