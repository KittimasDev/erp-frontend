"use client";

import { useState } from "react";
import dayjs from "dayjs";
import { useRouter } from "next/navigation";
import { App, Button, Card, Input, Select, Space, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";

import { useSalesCreditNotesQuery } from "@/hooks/sales-credit-notes/useSalesCreditNotesQuery";
import { useCreateSalesCreditNoteMutation } from "@/hooks/sales-credit-notes/useSalesCreditNoteMutations";
import {
  SALES_CREDIT_NOTE_STATUS_LABEL,
  salesCreditNoteStatusColor,
  salesCreditNoteStatusLabel,
  type SalesCreditNote,
} from "@/types/sales-credit-notes";
import CreateCreditNoteModal from "@/components/sales-credit-notes/CreateCreditNoteModal";
import PageHeader from "@/components/common/PageHeader";
import FilterCard, { FilterField } from "@/components/common/FilterCard";
import { formatMoney } from "@/lib/i18n/format";
import { useLanguage } from "@/lib/i18n/language";
import { useT } from "@/lib/i18n/useT";

export default function SalesCreditNotesPage() {
  const { message } = App.useApp();
  const t = useT();
  const lang = useLanguage();
  const money = { format: (value: number) => formatMoney(value, lang) };
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [keyword, setKeyword] = useState("");
  const [draftStatus, setDraftStatus] = useState<string | undefined>();
  const listQuery = useSalesCreditNotesQuery({
    page,
    limit: 20,
    status,
    search: keyword,
  });
  const createNote = useCreateSalesCreditNoteMutation();
  const [createFromInvoice, setCreateFromInvoice] = useState(false);

  const noteColumns: ColumnsType<SalesCreditNote> = [
    {
      title: t("ลำดับ"),
      key: "seq",
      width: 64,
      align: "center",
      render: (_, __, index) => (page - 1) * 20 + index + 1,
    },
    { title: t("เลขที่"), dataIndex: "creditNoteNo", width: 180 },
    {
      title: t("วันที่"),
      dataIndex: "creditNoteDate",
      width: 120,
      render: (v?: string) => (v ? dayjs(v).format("DD/MM/BBBB") : "—"),
    },
    {
      title: t("สถานะ"),
      dataIndex: "status",
      width: 120,
      render: (value: string) => (
        <Tag color={salesCreditNoteStatusColor(value)}>
          {salesCreditNoteStatusLabel(value, lang)}
        </Tag>
      ),
    },
    { title: t("ลูกค้า"), dataIndex: "customerName" },
    { title: t("ใบสั่งขาย"), dataIndex: "salesOrderNo", width: 150 },
    { title: t("ใบส่งสินค้า"), dataIndex: "deliveryOrderNo", width: 160 },
    {
      title: t("ยอดรวม"),
      dataIndex: "totalAmount",
      align: "right",
      width: 140,
      render: (value: number) => money.format(value),
    },
  ];

  const applyFilters = () => {
    setPage(1);
    setStatus(draftStatus);
    setKeyword(search.trim());
  };
  const clearFilters = () => {
    setPage(1);
    setStatus(undefined);
    setDraftStatus(undefined);
    setSearch("");
    setKeyword("");
  };

  async function submitCreate(body: Parameters<typeof createNote.mutateAsync>[0]) {
    try {
      const res = await createNote.mutateAsync(body);
      message.success(t("สร้างใบลดหนี้ร่างแล้ว"));
      setCreateFromInvoice(false);
      router.push(`/finance/receivables/credit-notes/${res.data.id}`);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t("สร้างใบลดหนี้ไม่สำเร็จ"));
    }
  }

  return (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <PageHeader
        title={t("ใบลดหนี้")}
        actions={
          <Button type="primary" onClick={() => setCreateFromInvoice(true)}>
            {t("สร้างจากใบแจ้งหนี้")}
          </Button>
        }
      />

      <FilterCard onSearch={applyFilters} onClear={clearFilters} loading={listQuery.isFetching}>
        <FilterField label={t("ค้นหา")} wide>
          <Input
            allowClear
            placeholder={t("เลขที่ / ลูกค้า / SO / ใบส่ง")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FilterField>
        <FilterField label={t("สถานะ")}>
          <Select
            allowClear
            placeholder={t("สถานะ")}
            value={draftStatus}
            style={{ width: "100%" }}
            onChange={(value) => setDraftStatus(value)}
            options={Object.entries(SALES_CREDIT_NOTE_STATUS_LABEL).map(
              ([value]) => ({
                value,
                label: salesCreditNoteStatusLabel(value, lang),
              }),
            )}
          />
        </FilterField>
      </FilterCard>

      <Card title={t("ใบลดหนี้ทั้งหมด")}>
        <Table
          rowKey="id"
          loading={listQuery.isLoading}
          columns={noteColumns}
          dataSource={listQuery.data?.items ?? []}
          pagination={{
            current: page,
            pageSize: 20,
            total: listQuery.data?.total ?? 0,
            onChange: setPage,
            showSizeChanger: false,
          }}
          onRow={(record) => ({
            onClick: () =>
              router.push(`/finance/receivables/credit-notes/${record.id}`),
            style: { cursor: "pointer" },
          })}
        />
      </Card>
      <CreateCreditNoteModal
        open={createFromInvoice}
        saving={createNote.isPending}
        onClose={() => setCreateFromInvoice(false)}
        onSubmit={submitCreate}
      />
    </Space>
  );
}
