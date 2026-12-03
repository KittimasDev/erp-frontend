"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Modal, Popconfirm, Typography } from "antd";
import {
  ArrowLeftOutlined,
  AuditOutlined,
  CheckOutlined,
  CloseOutlined,
  FilePdfOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import MasterPageGate from "@/components/common/MasterPageGate";
import { useScreenActionPermissions } from "@/hooks/auth/useScreenActionPermissions";
import {
  useApproveProductionOutputStockRequestMutation,
  useRejectProductionOutputStockRequestMutation,
} from "@/hooks/production-output/useProductionOutputMutations";
import {
  useProductionOutputApprovalQuery,
  useProductionOutputStockRequestQuery,
} from "@/hooks/production-output/useProductionOutputQueries";
import {
  hasPermission,
  isMatrixPermissionMode,
} from "@/lib/auth/permissions-access";
import { RoleCode } from "@/lib/auth/role-codes";
import { userHasRole } from "@/lib/auth/session";
import {
  PRODUCTION_OUTPUT_REQUEST_STATUS_LABEL,
  productionOutputStatusLabel,
  ProductionOutputRequestStatus,
} from "@/types/production-output-stock-request";
import styles from "./ProductionOutputApprovalDetailPage.module.css";
import PageHeader from "@/components/common/PageHeader";
import { useT } from "@/lib/i18n/useT";
import { appLocale } from "@/components/weighbridge/receiving-i18n";
import { formatErpDateTime } from "@/lib/datetime/erp-timezone";

type Props = {
  requestId: string;
  backHref?: string;
  backLabel?: string;
  /**
   * ซ่อนปุ่มอนุมัติ/ไม่อนุมัติ — ใช้ตอนเปิดจากฝั่งการผลิต (ขอรับผลผลิตเข้าคลัง)
   * ให้เห็นสถานะคำขอของตัวเองได้ แต่การอนุมัติทำที่เมนูคลัง FG ที่เดียว
   * (สิทธิ์จริงบังคับที่ backend อยู่แล้ว อันนี้คือความชัดเจนของ flow)
   */
  readOnly?: boolean;
};

function formatQty(value?: string) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) {
    return "-";
  }
  return num.toLocaleString(appLocale(), { maximumFractionDigits: 3 });
}

function formatDate(value?: string) {
  if (!value) {
    return "-";
  }
  return dayjs(value).format("DD/MM/BBBB");
}

function formatDateTime(value?: string) {
  if (!value) {
    return "-";
  }
  return formatErpDateTime(value);
}

export default function ProductionOutputApprovalDetailPage({
  requestId,
  backHref = "/warehouse/production-output-approvals",
  backLabel = "กลับรายการอนุมัติ",
  readOnly = false,
}: Props) {
  const t = useT();
  const router = useRouter();
  /** มีสิทธิ์อนุมัติจริงไหม — ใช้ตัดสินว่าจะโชว์ทางลัดไปหน้าอนุมัติด้วย */
  const hasApproveRight =
    hasPermission("PRODUCTION_OUTPUT_APPROVALS.APPROVE") ||
    (!isMatrixPermissionMode() &&
      (userHasRole(RoleCode.WAREHOUSE_MANAGER) ||
        userHasRole(RoleCode.ADMINISTRATOR)));
  /** ปุ่มอนุมัติจริงมีเฉพาะหน้าฝั่งคลัง FG — ฝั่งผลิตดูอย่างเดียว */
  const canApprove = !readOnly && hasApproveRight;
  const canViewProductionOrders = useScreenActionPermissions(
    "PRODUCTION_ORDERS",
  ).canView;
  const canViewStockMovements =
    useScreenActionPermissions("STOCK_MOVEMENTS").canView;
  const canViewFgStockMovements = useScreenActionPermissions(
    "FG_STOCK_MOVEMENTS",
  ).canView;
  const stockMovementsHref = canViewStockMovements
    ? "/inventory/stock-movements"
    : canViewFgStockMovements
      ? "/inventory/stock-movements?isFinishedGood=true"
      : null;
  /** ฝั่งผลิตใช้ GET stock-requests (ไม่ต้องมีสิทธิ์อนุมัติคลัง) */
  const stockRequestQuery = useProductionOutputStockRequestQuery(
    readOnly ? requestId : undefined,
  );
  const approvalQuery = useProductionOutputApprovalQuery(
    readOnly ? undefined : requestId,
  );
  const detailQuery = readOnly ? stockRequestQuery : approvalQuery;
  const approveMutation = useApproveProductionOutputStockRequestMutation();
  const rejectMutation = useRejectProductionOutputStockRequestMutation();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const request = detailQuery.data?.data;
  const isPending =
    request?.status === ProductionOutputRequestStatus.PENDING_APPROVAL;
  const isApproved =
    request?.status === ProductionOutputRequestStatus.APPROVED;
  const isRejected =
    request?.status === ProductionOutputRequestStatus.REJECTED;

  const refs =
    request?.references && request.references.length > 0
      ? request.references
      : request?.referenceDocNo
        ? [
            {
              id: "primary",
              referenceDocType: request.referenceDocType ?? "",
              referenceDocId: request.referenceDocId ?? "",
              referenceDocNo: request.referenceDocNo,
            },
          ]
        : [];

  const handlePrint = async () => {
    if (!request) return;
    const { generateProductionOutputReceiptPdf } = await import(
      "@/utils/generateProductionOutputReceiptPdf"
    );
    const statusLabel =
      PRODUCTION_OUTPUT_REQUEST_STATUS_LABEL[request.status] ?? request.status;
    void generateProductionOutputReceiptPdf({
      requestNo: request.requestNo,
      postingDate: formatDate(request.postingDate),
      statusLabel,
      draftBanner: isApproved
        ? undefined
        : isPending
          ? "รออนุมัติ — ยังไม่ได้เพิ่มสต๊อก"
          : isRejected
            ? `ไม่อนุมัติ${request.rejectReason ? ` — ${request.rejectReason}` : ""}`
            : `${statusLabel} — ไม่มีผลกับสต๊อก`,
      productionOrderNo: request.productionOrderNo ?? "-",
      referenceNos: refs
        .map((ref) => ref.referenceDocNo)
        .filter((no): no is string => Boolean(no)),
      materialIssueNos: (request.linkedMaterialIssues ?? []).map(
        (issue) => issue.issueNo,
      ),
      warehouse: request.warehouseCode
        ? `${request.warehouseCode} — ${request.warehouseName ?? ""}`
        : "-",
      location: request.locationCode
        ? `${request.locationCode} — ${request.locationName ?? ""}`
        : "-",
      lotNo: request.lotNo || "สร้างตอนอนุมัติ",
      requestedBy: `${request.requestedByName ?? "-"} · ${formatDateTime(request.requestedAt)}`,
      approvedBy: request.approvedByName
        ? `${request.approvedByName} · ${formatDateTime(request.approvedAt)}`
        : "-",
      remark: request.remark?.trim() || "",
      item: {
        itemCode: request.itemCode ?? "-",
        itemName: request.itemNameTh ?? "-",
        unit: request.unitCode || request.unitNameTh || "-",
        qty: Number(request.quantity) || 0,
      },
    });
  };

  const handleApprove = () => {
    approveMutation.mutate(requestId, {
      onSuccess: () => {
        void detailQuery.refetch();
      },
    });
  };

  const handleReject = () => {
    if (!rejectReason.trim()) {
      return;
    }
    rejectMutation.mutate(
      { id: requestId, body: { rejectReason: rejectReason.trim() } },
      {
        onSuccess: () => {
          setRejectOpen(false);
          setRejectReason("");
          void detailQuery.refetch();
        },
      },
    );
  };

  const statusBannerClass = [
    styles.statusBanner,
    isPending ? styles.statusBannerPending : "",
    isApproved ? styles.statusBannerApproved : "",
    isRejected ? styles.statusBannerRejected : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <MasterPageGate isLoading={detailQuery.isLoading}>
      <section className={styles.page}>
        <PageHeader
          eyebrow="WAREHOUSE · APPROVAL"
          title={
            <>
              {t("รายละเอียดคำขอรับผลผลิต")}
              {request?.requestNo ? (
                <span className={styles.requestNo}>{request.requestNo}</span>
              ) : null}
            </>
          }
          subtitle={t("ตรวจรายการ เอกสารอ้างอิง และอนุมัติเพื่อ POST สต๊อก")}
          actions={
            <>
            <Button
              icon={<ArrowLeftOutlined />}
              className={styles.backButton}
              onClick={() => router.push(backHref)}
            >
              {t(backLabel)}
            </Button>
            {request ? (
              <Button
                icon={<FilePdfOutlined />}
                className={styles.backButton}
                onClick={() => void handlePrint()}
              >
                {t("พิมพ์ PDF")}
              </Button>
            ) : null}
            </>
          }
        />

        {request ? (
          <>
            <div className={styles.summaryGrid}>
              <div
                className={`${styles.summaryCard} ${styles.summaryCardAccent}`}
              >
                <span>{t("จำนวนรับเข้า")}</span>
                <strong>
                  {formatQty(request.quantity)}
                  <span className={styles.summaryUnit}>
                    {request.unitCode || request.unitNameTh || ""}
                  </span>
                </strong>
              </div>
              <div className={styles.summaryCard}>
                <span>{t("เอกสารอ้างอิง")}</span>
                <strong>{t("{n} ตั๋ว", { n: refs.length })}</strong>
              </div>
              <div className={styles.summaryCard}>
                <span>{t("วันที่รับเข้า")}</span>
                <strong className={styles.summaryCompact}>
                  {formatDate(request.postingDate)}
                </strong>
              </div>
              <div className={styles.summaryCard}>
                <span>{t("สถานะ")}</span>
                <strong className={styles.summaryCompact}>
                  {productionOutputStatusLabel(request.status)}
                </strong>
              </div>
            </div>

            <div className={styles.layout}>
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h3>{t("รายละเอียดรับเข้า")}</h3>
                  <p>{t("สินค้า / คลัง / Lot ที่จะ POST เมื่ออนุมัติ")}</p>
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.fieldGrid}>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>{t("สินค้า")}</span>
                      <span className={styles.fieldValue}>
                        {request.itemCode
                          ? `${request.itemCode} — ${request.itemNameTh ?? ""}`
                          : request.itemId}
                      </span>
                    </div>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>{t("จำนวน")}</span>
                      <span className={styles.fieldValue}>
                        {formatQty(request.quantity)}{" "}
                        {request.unitCode || request.unitNameTh || ""}
                      </span>
                    </div>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>{t("คลัง")}</span>
                      <span className={styles.fieldValue}>
                        {request.warehouseCode
                          ? `${request.warehouseCode} — ${request.warehouseName ?? ""}`
                          : "-"}
                      </span>
                    </div>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>{t("ตำแหน่ง")}</span>
                      <span className={styles.fieldValue}>
                        {request.locationCode
                          ? `${request.locationCode} — ${request.locationName ?? ""}`
                          : "-"}
                      </span>
                    </div>
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>Lot</span>
                      <span className={styles.fieldValue}>
                        {request.lotNo || t("สร้างตอนอนุมัติ")}
                      </span>
                    </div>
                    {request.productionOrderId ? (
                      <div className={styles.field}>
                        <span className={styles.fieldLabel}>{t("ใบสั่งผลิตต้นทาง")}</span>
                        <span className={styles.fieldValue}>
                          {canViewProductionOrders ? (
                            <button
                              type="button"
                              style={{
                                border: "none",
                                background: "transparent",
                                padding: 0,
                                cursor: "pointer",
                                color: "inherit",
                                textDecoration: "underline",
                              }}
                              onClick={() =>
                                router.push(
                                  `/production/production-orders/${request.productionOrderId}`,
                                )
                              }
                            >
                              {request.productionOrderNo ??
                                request.productionOrderId}
                            </button>
                          ) : (
                            (request.productionOrderNo ??
                              request.productionOrderId)
                          )}
                        </span>
                      </div>
                    ) : null}
                    <div className={styles.field}>
                      <span className={styles.fieldLabel}>{t("ผู้ขอ")}</span>
                      <span className={styles.fieldValue}>
                        {request.requestedByName ?? request.requestedById}
                      </span>
                    </div>
                    <div className={`${styles.field} ${styles.fieldFull}`}>
                      <span className={styles.fieldLabel}>{t("หมายเหตุ")}</span>
                      <span className={styles.fieldValue}>
                        {request.remark || "-"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.cardHeader}>
                  <h3>{t("เอกสารอ้างอิง (ตั๋วชั่ง)")}</h3>
                  <p>
                    {t("ตั๋วที่รวบในคำขอนี้ — จำนวนด้านบนเป็นยอดรวมของทั้งชุด")}
                  </p>
                </div>
                <div className={styles.cardBody}>
                  {refs.length > 0 ? (
                    <>
                      <div className={styles.ticketList}>
                        {refs.map((ref) => (
                          <span
                            key={ref.id || ref.referenceDocId}
                            className={styles.ticketChip}
                          >
                            {ref.referenceDocNo || ref.referenceDocId}
                          </span>
                        ))}
                      </div>
                      <div className={styles.ticketMeta}>
                        {t("รวม {n} ตั๋ว", { n: refs.length })}
                      </div>
                    </>
                  ) : (
                    <span className={styles.fieldValue}>-</span>
                  )}
                </div>
              </div>

              <aside className={styles.sideCard}>
                <div className={statusBannerClass}>
                  <span>{t("สถานะคำขอ")}</span>
                  <strong>
                    {productionOutputStatusLabel(request.status)}
                  </strong>
                </div>

                {isPending && canApprove ? (
                  <div className={styles.actionCard}>
                    <p className={styles.actionHint}>
                      {t("อนุมัติแล้วระบบจะสร้าง Lot / balances / movement RECEIVE และเพิ่มยอดคงเหลือทันที")}
                    </p>
                    <div className={styles.actionButtons}>
                      <Popconfirm
                        title={t("อนุมัติรับผลผลิตเข้าคลัง")}
                        description={t("ยืนยัน POST สต๊อกสำหรับคำขอนี้")}
                        okText={t("อนุมัติ")}
                        cancelText={t("ยกเลิก")}
                        onConfirm={handleApprove}
                      >
                        <Button
                          type="primary"
                          icon={<CheckOutlined />}
                          className={styles.approveButton}
                          loading={approveMutation.isPending}
                          block
                        >
                          {t("อนุมัติเข้าคลัง")}
                        </Button>
                      </Popconfirm>
                      <Button
                        danger
                        icon={<CloseOutlined />}
                        className={styles.rejectButton}
                        onClick={() => setRejectOpen(true)}
                        block
                      >
                        {t("ไม่อนุมัติ")}
                      </Button>
                    </div>
                  </div>
                ) : null}

                {readOnly && isPending ? (
                  <div className={styles.actionCard}>
                    <p className={styles.actionHint}>
                      {t("คำขอนี้รอหัวหน้าคลังอนุมัติ — สต๊อกจะเพิ่มหลังอนุมัติเท่านั้น การอนุมัติทำที่เมนู คลัง FG → อนุมัติรับผลผลิตเข้าคลัง")}
                    </p>
                    {hasApproveRight ? (
                      <div className={styles.actionButtons}>
                        <Button
                          icon={<AuditOutlined />}
                          block
                          onClick={() =>
                            router.push(
                              `/warehouse/production-output-approvals/${requestId}`,
                            )
                          }
                        >
                          {t("ไปหน้าอนุมัติ")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {!readOnly && !canApprove && isPending ? (
                  <div className={styles.actionCard}>
                    <p className={styles.actionHint}>
                      {t("ดูรายละเอียดได้ — การอนุมัติ/ไม่อนุมัติต้องเปิดสิทธิ์ PRODUCTION_OUTPUT_APPROVALS · APPROVE ที่หน้าผู้ใช้งาน → การอนุญาต")}
                    </p>
                  </div>
                ) : null}

                {isApproved ? (
                  <div className={styles.actionCard}>
                    <p className={styles.actionHint}>
                      {t("อนุมัติแล้ว — ดูรายการเคลื่อนไหวสต๊อกที่เกิดจากคำขอนี้ได้")}
                    </p>
                    {stockMovementsHref ? (
                      <Button
                        block
                        onClick={() => router.push(stockMovementsHref)}
                      >
                        {t("ดู Stock Movement")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {request.rejectReason ? (
                  <div className={styles.rejectBox}>
                    <strong>{t("เหตุผลไม่อนุมัติ")}</strong>
                    <p>{request.rejectReason}</p>
                  </div>
                ) : null}

                <div className={styles.metaList}>
                  <div className={styles.metaRow}>
                    <span>{t("ส่งคำขอ")}</span>
                    <strong>{formatDateTime(request.requestedAt)}</strong>
                  </div>
                  {request.approvedAt ? (
                    <div className={styles.metaRow}>
                      <span>{t("อนุมัติ")}</span>
                      <strong>
                        {formatDateTime(request.approvedAt)}
                        {request.approvedByName
                          ? ` · ${request.approvedByName}`
                          : ""}
                      </strong>
                    </div>
                  ) : null}
                  {request.rejectedAt ? (
                    <div className={styles.metaRow}>
                      <span>{t("ไม่อนุมัติ")}</span>
                      <strong>
                        {formatDateTime(request.rejectedAt)}
                        {request.rejectedByName
                          ? ` · ${request.rejectedByName}`
                          : ""}
                      </strong>
                    </div>
                  ) : null}
                </div>
              </aside>
            </div>
          </>
        ) : (
          <div className={styles.emptyState}>{t("ไม่พบคำขอที่ต้องการ")}</div>
        )}

        <Modal
          title={t("ไม่อนุมัติคำขอ")}
          open={rejectOpen}
          onCancel={() => setRejectOpen(false)}
          onOk={handleReject}
          okText={t("ยืนยัน")}
          confirmLoading={rejectMutation.isPending}
          okButtonProps={{ disabled: !rejectReason.trim(), danger: true }}
        >
          <Input.TextArea
            rows={4}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder={t("ระบุเหตุผล")}
          />
        </Modal>
      </section>
    </MasterPageGate>
  );
}
