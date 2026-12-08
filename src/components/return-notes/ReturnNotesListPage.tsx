"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, DatePicker, Input, Pagination, Select, Space, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckOutlined,
  CloseOutlined,
  EyeOutlined,
  PlusOutlined,
  RollbackOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import { useScreenActionPermissions } from "@/hooks/auth/useScreenActionPermissions";
import { useReturnNotesQuery } from "@/hooks/return-notes/useReturnNotesQuery";
import type { ReturnNote, ReturnNoteStatus } from "@/types/return-notes";
import { RETURN_NOTE_STATUS_LABEL, returnNoteStatusLabel } from "@/types/return-notes";
import {
  ApproveReturnNoteModal,
  RejectReturnNoteModal,
} from "./ReturnNoteDecisionModals";
import styles from "./ReturnNotesListPage.module.css";
import PageHeader from "@/components/common/PageHeader";
import { useT } from "@/lib/i18n/useT";
import CopyDocNo from "@/components/common/CopyDocNo";

function StatusPill({ status }: { status: string }) {
  useT();
  const tone =
    status === "APPROVED"
      ? styles.statusConfirmed
      : status === "REJECTED"
        ? styles.statusRejected
        : styles.statusPending;
  return (
    <span className={`${styles.statusPill} ${tone}`}>
      <span className={styles.statusDot} aria-hidden />
      {returnNoteStatusLabel(status)}
    </span>
  );
}

function formatQty(value: string) {
  const n = Number(value);
  return Number.isNaN(n) ? value : n.toLocaleString("th-TH");
}

export default function ReturnNotesListPage() {
  const t = useT();
  const router = useRouter();
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState<string | undefined>();
  const [range, setRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(
    null,
  );
  const [applied, setApplied] = useState<{
    keyword?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }>({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [approveTarget, setApproveTarget] = useState<ReturnNote | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ReturnNote | null>(null);

  const screenActions = useScreenActionPermissions("RETURN_NOTES");
  const canAdd = screenActions.canAdd;
  const canApprove = screenActions.canApprove;

  const query = useReturnNotesQuery({ ...applied, page, limit });
  const allQuery = useReturnNotesQuery({ page: 1, limit: 1 });
  const pendingQuery = useReturnNotesQuery({
    status: "PENDING_APPROVAL",
    page: 1,
    limit: 1,
  });
  const approvedQuery = useReturnNotesQuery({
    status: "APPROVED",
    page: 1,
    limit: 1,
  });
  const rejectedQuery = useReturnNotesQuery({
    status: "REJECTED",
    page: 1,
    limit: 1,
  });

  const rows = query.data?.data?.items ?? [];
  const total = query.data?.data?.total ?? 0;

  const buildApplied = (nextStatus?: string) => ({
    keyword: keyword.trim() || undefined,
    status: nextStatus,
    dateFrom: range?.[0]?.format("YYYY-MM-DD"),
    dateTo: range?.[1]?.format("YYYY-MM-DD"),
  });

  const applySearch = () => {
    setPage(1);
    setApplied(buildApplied(status));
  };

  const clearFilters = () => {
    setKeyword("");
    setStatus(undefined);
    setRange(null);
    setApplied({});
    setPage(1);
  };

  const setQuickStatus = (next?: ReturnNoteStatus) => {
    setStatus(next);
    setPage(1);
    setApplied(buildApplied(next));
  };

  const columns: ColumnsType<ReturnNote> = useMemo(
    () => [
      {
        title: t("ลำดับ"),
        key: "no",
        width: 52,
        align: "center",
        render: (_v, _r, index) => (page - 1) * limit + index + 1,
      },
      {
        title: t("เลขที่ใบคืน"),
        dataIndex: "returnNoteNo",
        key: "returnNoteNo",
        width: 160,
        render: (value: string) => <CopyDocNo value={value}><span className={styles.countNo}>{value}</span></CopyDocNo>,
      },
      {
        title: t("วันที่"),
        dataIndex: "createdAt",
        key: "createdAt",
        width: 110,
        render: (value: string) => dayjs(value).format("DD/MM/BBBB"),
      },
      {
        title: t("ลูกค้า"),
        dataIndex: "customerName",
        key: "customerName",
        ellipsis: true,
        render: (value?: string) => value || "—",
      },
      {
        title: t("อ้างอิง"),
        key: "refs",
        width: 220,
        render: (_: unknown, row) => (
          <div style={{ lineHeight: 1.4 }}>
            <div>{row.salesOrderNo ?? "—"}{row.roundNo ? t(" · รอบที่ {roundNo}", { roundNo: row.roundNo }) : ""}</div>
            <div style={{ color: "#64748b", fontSize: 12 }}>
              {row.pickingNo ?? "—"}
              {row.deliveryOrderNo ? ` · ${row.deliveryOrderNo}` : ""}
            </div>
          </div>
        ),
      },
      {
        title: t("จำนวนคืน"),
        key: "totalReturnQty",
        width: 110,
        align: "right",
        render: (_: unknown, row) => formatQty(row.totalReturnQty),
      },
      {
        title: t("สถานะ"),
        dataIndex: "status",
        key: "status",
        width: 140,
        render: (value: string) => <StatusPill status={value} />,
      },
      {
        title: "",
        key: "actions",
        width: 120,
        render: (_: unknown, row) => (
          <Space size={6} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.actionBtn}
              title={t("ดูรายละเอียด")}
              onClick={() => router.push(`/return-notes/${row.id}`)}
            >
              <EyeOutlined />
            </button>
            {canApprove && row.status === "PENDING_APPROVAL" ? (
              <>
                <button
                  type="button"
                  className={styles.actionBtn}
                  title={t("อนุมัติ")}
                  onClick={() => setApproveTarget(row)}
                >
                  <CheckOutlined />
                </button>
                <button
                  type="button"
                  className={styles.actionBtn}
                  title={t("ไม่อนุมัติ")}
                  onClick={() => setRejectTarget(row)}
                >
                  <CloseOutlined />
                </button>
              </>
            ) : null}
          </Space>
        ),
      },
    ],
    [canApprove, limit, page, router, t],
  );

  const chips: Array<{
    key?: ReturnNoteStatus;
    label: string;
    hint: string;
    value: number;
  }> = [
    { label: t("ทั้งหมด"), hint: t("เอกสารทั้งหมด"), value: allQuery.data?.data?.total ?? 0 },
    {
      key: "PENDING_APPROVAL",
      label: returnNoteStatusLabel("PENDING_APPROVAL"),
      hint: t("ยังไม่รับของเข้า"),
      value: pendingQuery.data?.data?.total ?? 0,
    },
    {
      key: "APPROVED",
      label: returnNoteStatusLabel("APPROVED"),
      hint: t("อยู่ในคลังตรวจสอบ"),
      value: approvedQuery.data?.data?.total ?? 0,
    },
    {
      key: "REJECTED",
      label: returnNoteStatusLabel("REJECTED"),
      hint: t("ไม่รับของเข้า"),
      value: rejectedQuery.data?.data?.total ?? 0,
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Finished Goods · Return Note"
        icon={<RollbackOutlined />}
        title={t("คืนสินค้า")}
        subtitle={t("บันทึกสินค้าที่ลูกค้าตีกลับ อ้างอิงใบเบิกสินค้า แล้วให้คลังอนุมัติรับเข้าคลังตรวจสอบ")}
        actions={
          <>
{canAdd ? (
          <div className={styles.heroActions}>
            <Button
              className={styles.primaryBtn}
              icon={<PlusOutlined />}
              onClick={() => router.push("/return-notes/create")}
            >
              {t("สร้างใบคืนสินค้า")}
            </Button>
          </div>
        ) : null}
          </>
        }
      />

      <div className={styles.statRow}>
        {chips.map((chip) => (
          <button
            key={chip.key ?? "ALL"}
            type="button"
            className={`${styles.statChip} ${applied.status === chip.key ? styles.statChipActive : ""}`}
            onClick={() => setQuickStatus(chip.key)}
          >
            <span className={styles.statLabel}>{chip.label}</span>
            <span className={styles.statValue}>{chip.value}</span>
            <span className={styles.statHint}>{chip.hint}</span>
          </button>
        ))}
      </div>

      <section className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <div className={styles.filterItem}>
            <label>{t("ค้นหา")}</label>
            <Input
              allowClear
              placeholder={t("เลขที่ใบคืน / SO / ใบเบิก / ใบส่ง / ลูกค้า")}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onPressEnter={applySearch}
            />
          </div>
          <div className={styles.filterItem}>
            <label>{t("วันที่สร้าง")}</label>
            <DatePicker.RangePicker
              style={{ width: "100%" }}
              value={range}
              onChange={(value) => setRange(value)}
              format="DD/MM/BBBB"
            />
          </div>
          <div className={styles.filterItem}>
            <label>{t("สถานะ")}</label>
            <Select
              allowClear
              style={{ width: "100%" }}
              placeholder={t("ทั้งหมด")}
              value={status}
              onChange={setStatus}
              options={(
                Object.keys(RETURN_NOTE_STATUS_LABEL) as ReturnNoteStatus[]
              ).map((value) => ({
                value,
                label: returnNoteStatusLabel(value),
              }))}
            />
          </div>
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
            {t("พบทั้งหมด")} <strong>{total}</strong> {t("รายการ")}
          </div>
          <div className={styles.entriesBox}>
            <span>{t("แสดง")}</span>
            <Select
              size="small"
              value={limit}
              style={{ width: 72 }}
              options={[
                { label: "10", value: 10 },
                { label: "25", value: 25 },
                { label: "50", value: 50 },
              ]}
              onChange={(value) => {
                setLimit(value);
                setPage(1);
              }}
            />
            <span>{t("รายการ/หน้า")}</span>
          </div>
        </div>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={query.isLoading}
          pagination={false}
          className={styles.table}
          scroll={{ x: 1000 }}
          onRow={(row) => ({
            onClick: () => router.push(`/return-notes/${row.id}`),
          })}
          locale={{
            emptyText: (
              <div className={styles.emptyState}>
                <strong>{t("ยังไม่มีใบคืนสินค้า")}</strong>
                {t("สร้างจากใบส่งสินค้าที่ถูกตีกลับ หรือกดปุ่ม “สร้างใบคืนสินค้า”")}
              </div>
            ),
          }}
        />

        <div className={styles.tableFooter}>
          <div className={styles.footerText}>
            {t("แสดง")} {total === 0 ? 0 : (page - 1) * limit + 1}–
            {Math.min(page * limit, total)} {t("จาก")} {total}
          </div>
          <Pagination
            size="small"
            current={page}
            total={total}
            pageSize={limit}
            showSizeChanger={false}
            onChange={setPage}
          />
        </div>
      </section>

      <ApproveReturnNoteModal
        note={approveTarget}
        onClose={() => setApproveTarget(null)}
      />
      <RejectReturnNoteModal
        note={rejectTarget}
        onClose={() => setRejectTarget(null)}
      />
    </div>
  );
}
