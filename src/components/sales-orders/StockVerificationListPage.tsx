"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button, Space, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckCircleOutlined,
  EyeOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import { usePendingStockVerificationQuery } from "@/hooks/sales-orders/useSalesOrdersQuery";
import type { StockVerificationPendingOrder } from "@/types/sales-orders";
import styles from "./StockVerificationListPage.module.css";
import { useT } from "@/lib/i18n/useT";
import PageHeader from "@/components/common/PageHeader";
import CopyDocNo from "@/components/common/CopyDocNo";

function formatDate(value?: string) {
  if (!value) return "—";
  return dayjs(value).format("DD/MM/BBBB");
}

export default function StockVerificationListPage() {
  const t = useT();
  const router = useRouter();
  const query = usePendingStockVerificationQuery();
  const rows = query.data?.data ?? [];

  const columns: ColumnsType<StockVerificationPendingOrder> = useMemo(
    () => [
      {
        title: t("ลำดับ"),
        width: 56,
        align: "center",
        render: (_v, _r, index) => index + 1,
      },
      {
        title: t("เลขที่ SO"),
        dataIndex: "soNo",
        render: (value: string) => <CopyDocNo value={value}><span className={styles.prNo}>{value}</span></CopyDocNo>,
      },
      {
        title: t("ลูกค้า"),
        key: "customer",
        render: (_v, row) =>
          row.customerCode
            ? `${row.customerCode} — ${row.customerName ?? ""}`
            : (row.customerName ?? "—"),
      },
      {
        title: t("วันที่ SO"),
        dataIndex: "soDate",
        width: 110,
        render: (value: string) => formatDate(value),
      },
      {
        title: t("วันที่ต้องการส่ง"),
        dataIndex: "requestedDeliveryDate",
        width: 130,
        render: (value?: string) => formatDate(value),
      },
      {
        title: t("รายการสินค้า"),
        dataIndex: "itemCount",
        width: 110,
        align: "center",
      },
      {
        title: t("สถานะ"),
        dataIndex: "status",
        width: 120,
        render: (value: string) => <Tag color="processing">{value}</Tag>,
      },
      {
        title: "",
        key: "actions",
        width: 160,
        render: (_v, row) => (
          <Space size={6} onClick={(e) => e.stopPropagation()}>
            <Button
              size="small"
              icon={<EyeOutlined />}
              onClick={() =>
                router.push(`/sales-orders/${row.id}/stock-verification`)
              }
            />
            <Button
              size="small"
              type="primary"
              className={styles.primaryBtn}
              icon={<CheckCircleOutlined />}
              onClick={() =>
                router.push(`/sales-orders/${row.id}/stock-verification`)
              }
            >
              {t("ตรวจสอบสต๊อก")}
            </Button>
          </Space>
        ),
      },
    ],
    [router, t],
  );

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Sales · Stock Verification"
        icon={<SearchOutlined />}
        title={t("ตรวจสอบสต๊อกขาย")}
        subtitle={t("ใบสั่งขายที่ยืนยันแล้วและรอตรวจยอดพร้อมขาย — ยังไม่ตัดสต๊อก")}
      />

      <section className={styles.tableCard}>
        <div className={styles.tableToolbar}>
          <div className={styles.toolbarLeft}>
            {t("รอตรวจสอบ")} <strong>{rows.length}</strong> {t("รายการ")}
          </div>
        </div>
        <Table
          rowKey="id"
          loading={query.isLoading}
          columns={columns}
          dataSource={rows}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          className={styles.table}
          onRow={(row) => ({
            onClick: () =>
              router.push(`/sales-orders/${row.id}/stock-verification`),
          })}
          locale={{ emptyText: t("ไม่มีใบสั่งขายที่รอตรวจสอบสต๊อก") }}
        />
      </section>
    </div>
  );
}
