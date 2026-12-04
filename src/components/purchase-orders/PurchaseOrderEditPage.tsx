"use client";

import { useT } from "@/lib/i18n/useT";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getPurchaseOrderBackHref } from "@/lib/navigation/purchase-order-list-return";
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Select,
  Spin,
} from "antd";
import { ArrowLeftOutlined, EditOutlined } from "@ant-design/icons";
import dayjs from "dayjs";

import { useVendorsQuery } from "@/hooks/vendors/useVendorsQuery";
import { usePaymentTermsQuery } from "@/hooks/payment-terms/usePaymentTermsQuery";
import { useUpdatePurchaseOrderMutation } from "@/hooks/purchase-orders/usePurchaseOrderMutations";
import { usePurchaseOrderQuery } from "@/hooks/purchase-orders/usePurchaseOrdersQuery";
import { usePoDeliverySchedulesQuery } from "@/hooks/po-delivery-schedules/usePoDeliverySchedulesQuery";
import {
  resolveVatMode,
  resolveWithholdingPercent,
  resolveWithholdingTaxType,
  VatMode,
  VAT_MODE_OPTIONS,
  WITHHOLDING_TAX_TYPE_OPTIONS,
  WithholdingTaxType,
} from "@/lib/money/vat-totals";
import { SUPPLIER_PAYMENT_METHOD_LABEL } from "@/types/purchase-payments";
import DocumentHtmlEditor from "@/components/common/DocumentHtmlEditor";
import { sanitizeDocumentHtml } from "@/lib/html/sanitize-document-html";
import PoDeliverySchedulesEditor, {
  sumScheduledQty,
} from "./PoDeliverySchedulesEditor";
import PoChargesEditor, {
  chargeRowsToBody,
  chargesToFormRows,
  usePoChargesPreview,
  type ChargeFormRow,
} from "./PoChargesEditor";
import { blockPickerEnterSubmit } from "@/lib/ui/block-picker-enter-submit";
import styles from "./PurchaseOrderFormPage.module.css";
import PageHeader from "@/components/common/PageHeader";

type LineValues = {
  id: string;
  purchaseRequestItemId?: string;
  itemId: string;
  itemLabel: string;
  quantity: number;
  unitId: string;
  unitLabel: string;
  unitPrice: number;
  discountAmount?: number;
  description?: string;
};

type FormValues = {
  poDate: dayjs.Dayjs;
  creditorId: string;
  paymentTermId?: string;
  vatMode: VatMode;
  expectedDeliveryDate?: dayjs.Dayjs | null;
  paymentMethod?: string;
  withholdingTaxType: WithholdingTaxType;
  withholdingTaxPercent?: number;
  discountAmount?: number;
  remark?: string;
  items: LineValues[];
  charges?: ChargeFormRow[];
  deliverySchedules?: Array<{
    deliveryDate?: dayjs.Dayjs;
    items?: Array<{ purchaseRequestItemId: string; quantity?: number }>;
  }>;
};

const PAYMENT_METHOD_OPTIONS = Object.entries(SUPPLIER_PAYMENT_METHOD_LABEL).map(
  ([value, label]) => ({ value, label }),
);

type Props = { id: string };

export default function PurchaseOrderEditPage({ id }: Props) {
  const t = useT();
  const router = useRouter();
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const detailQuery = usePurchaseOrderQuery(id);
  const schedulesQuery = usePoDeliverySchedulesQuery(id);
  const updateMutation = useUpdatePurchaseOrderMutation();

  const vendorsQuery = useVendorsQuery({ isActive: true });
  const paymentTermsQuery = usePaymentTermsQuery({ isActive: true });

  const vendors = vendorsQuery.data?.data ?? [];
  const paymentTerms = paymentTermsQuery.data?.data ?? [];
  const data = detailQuery.data?.data;

  const watchedItems = Form.useWatch("items", form) ?? [];
  const watchedWhtType = Form.useWatch("withholdingTaxType", form);
  const watchedCharges = Form.useWatch("charges", form) as
    | ChargeFormRow[]
    | undefined;
  const chargePreview = usePoChargesPreview(watchedCharges);
  const schedules = schedulesQuery.data?.data;

  const scheduleSourceLines = useMemo(
    () =>
      watchedItems
        .filter((item) => item?.purchaseRequestItemId)
        .map((item) => ({
          purchaseRequestItemId: item.purchaseRequestItemId!,
          label: item.itemLabel || t("สินค้า"),
          quantity: Number(item.quantity) || 0,
          unitLabel: item.unitLabel || "",
        })),
    [watchedItems, t],
  );

  useEffect(() => {
    if (!data || !schedules) return;
    // ใบที่ถูกส่งกลับแก้ไขต้องเข้าฟอร์มได้ ไม่งั้นแก้ตามที่หัวหน้าสั่งไม่ได้เลย
    if (data.status !== "DRAFT" && data.status !== "REVISING") {
      router.replace(`/purchase-orders/${data.id}`);
      return;
    }
    form.setFieldsValue({
      poDate: dayjs(data.poDate),
      creditorId: data.creditorId,
      paymentTermId: data.paymentTermId,
      vatMode: resolveVatMode(data.vatMode),
      expectedDeliveryDate: data.expectedDeliveryDate
        ? dayjs(data.expectedDeliveryDate)
        : null,
      paymentMethod: data.paymentMethod,
      withholdingTaxType: resolveWithholdingTaxType(data.withholdingTaxType),
      withholdingTaxPercent: Number(data.withholdingTaxPercent) || 0,
      discountAmount: Number(data.discountAmount),
      remark: data.remark,
      charges: chargesToFormRows(data.charges),
      deliverySchedules: schedules.map((round) => ({
        deliveryDate: dayjs(round.deliveryDate),
        items: (round.items ?? [])
          .map((line) => {
            const poItem = (data.items ?? []).find(
              (item) => item.id === line.purchaseOrderItemId,
            );
            if (!poItem?.purchaseRequestItemId) return null;
            return {
              purchaseRequestItemId: poItem.purchaseRequestItemId,
              quantity: Number(line.quantity),
            };
          })
          .filter((line) => line != null),
      })),
      items: (data.items ?? []).map((item) => ({
        id: item.id,
        purchaseRequestItemId: item.purchaseRequestItemId,
        itemId: item.itemId,
        itemLabel: `${item.itemCode ?? ""} — ${item.itemNameTh ?? ""}`,
        quantity: Number(item.quantity),
        unitId: item.unitId,
        unitLabel: item.unitNameTh ?? item.unitCode ?? "—",
        unitPrice: Number(item.unitPrice),
        discountAmount: Number(item.discountAmount),
        description: item.description,
      })),
    });
  }, [data, form, router, schedules]);

  if (detailQuery.isLoading || schedulesQuery.isLoading) {
    return (
      <div className={styles.page}>
        <Spin /> {t("กำลังโหลด...")}
      </div>
    );
  }

  if (!data) {
    return (
      <div className={styles.page}>
        {t("ไม่พบใบสั่งซื้อ")}
        <div style={{ marginTop: 12 }}>
          <Link
            href="/purchase-orders"
            onClick={(event) => {
              event.preventDefault();
              router.push(getPurchaseOrderBackHref());
            }}
          >
            {t("กลับ")}
          </Link>
        </div>
      </div>
    );
  }

  if (schedulesQuery.isError || !schedules) {
    return (
      <div className={styles.page}>
        {t("โหลดรอบจัดส่งไม่สำเร็จ")}
        <div style={{ marginTop: 12 }}>
          <Link href={`/purchase-orders/${id}`}>{t("กลับ")}</Link>
        </div>
      </div>
    );
  }

  const onFinish = async (values: FormValues) => {
    const rounds = values.deliverySchedules ?? [];
    if (!rounds.length || rounds.some((round) => !round.deliveryDate)) {
      message.error(t("ต้องมีอย่างน้อย 1 รอบจัดส่งและระบุวันที่กำหนดส่ง"));
      return;
    }
    for (const line of values.items) {
      if (!line.purchaseRequestItemId) continue;
      const ordered = Number(line.quantity) || 0;
      const scheduled = sumScheduledQty(rounds, line.purchaseRequestItemId);
      if (Math.abs(scheduled - ordered) > 0.0005) {
        message.error(
          t("จำนวนรอบของ {item} ต้องเท่ากับจำนวนที่สั่ง ({scheduled}/{ordered})", {
            item: line.itemLabel || t("สินค้า"),
            scheduled: scheduled.toFixed(3),
            ordered: ordered.toFixed(3),
          }),
        );
        return;
      }
    }

    const response = await updateMutation.mutateAsync({
      id,
      body: {
        poDate: values.poDate.format("YYYY-MM-DD"),
        creditorId: values.creditorId,
        paymentTermId: values.paymentTermId ?? null,
        vatMode: resolveVatMode(values.vatMode),
        expectedDeliveryDate: values.expectedDeliveryDate
          ? values.expectedDeliveryDate.format("YYYY-MM-DD")
          : null,
        paymentMethod: values.paymentMethod || null,
        withholdingTaxType: values.withholdingTaxType,
        withholdingTaxPercent: resolveWithholdingPercent(
          values.withholdingTaxType,
          values.withholdingTaxPercent,
        ),
        discountAmount: values.discountAmount ?? 0,
        remark: sanitizeDocumentHtml(values.remark) || undefined,
        items: values.items.map((item, index) => ({
          id: item.id,
          purchaseRequestItemId: item.purchaseRequestItemId,
          itemId: item.itemId,
          unitId: item.unitId,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          discountAmount: Number(item.discountAmount) || 0,
          description: item.description?.trim() || undefined,
          sortOrder: index,
        })),
        // ส่งรายการทั้งชุดเสมอ (upsert ตาม id) — ที่ตั้งหนี้แล้วลบ/ลดต่ำกว่ายอดที่ตั้งไม่ได้ backend ตรวจให้
        charges: chargeRowsToBody(values.charges),
        deliverySchedules: rounds
          .map((round) => ({
            deliveryDate: round.deliveryDate!.format("YYYY-MM-DD"),
            items: (round.items ?? [])
              .filter(
                (item) =>
                  item.purchaseRequestItemId && Number(item.quantity) > 0,
              )
              .map((item) => ({
                purchaseRequestItemId: item.purchaseRequestItemId,
                quantity: Number(item.quantity),
              })),
          }))
          .filter((round) => round.items.length > 0),
      },
    });
    router.push(`/purchase-orders/${response.data.id}`);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Purchase Order"
        icon={<EditOutlined />}
        title={t("แก้ไขใบสั่งซื้อ")}
        subtitle={data.poNo}
        actions={
          <>
<div className={styles.backLink}>
          <Link href={`/purchase-orders/${data.id}`}>
            <Button icon={<ArrowLeftOutlined />}>{t("กลับ")}</Button>
          </Link>
        </div>
          </>
        }
      />

      <Form form={form} layout="vertical" onFinish={onFinish} onKeyDown={blockPickerEnterSubmit}>
        <div className={styles.layout}>
          <section className={styles.formCard}>
            <div className={styles.formBody}>
              <div className={styles.sectionBlock}>
                <div className={styles.formGrid}>
                  <Form.Item
                    className={styles.field}
                    label={t("วันที่")}
                    name="poDate"
                    rules={[{ required: true }]}
                  >
                    <DatePicker style={{ width: "100%" }} format="DD/MM/BBBB" />
                  </Form.Item>
                  <Form.Item
                    className={styles.field}
                    label={t("ผู้ขาย")}
                    name="creditorId"
                    rules={[{ required: true }]}
                  >
                    <Select
                      showSearch
                      optionFilterProp="label"
                      options={vendors.map((v) => ({
                        value: v.id,
                        label: `${v.creditorCode} — ${v.nameTh}`,
                      }))}
                    />
                  </Form.Item>
                  <Form.Item
                    className={styles.field}
                    label={t("เงื่อนไขชำระ")}
                    name="paymentTermId"
                  >
                    <Select
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      options={paymentTerms.map((t) => ({
                        value: t.id,
                        label: `${t.code} — ${t.name}`,
                      }))}
                    />
                  </Form.Item>
                  {/*
                    ไม่มีช่อง "อัตรา VAT" — เมื่อคิด VAT บังคับ 7% ตามรูปแบบ VAT
                    (ดู resolveDocumentVatPercent)
                  */}
                  <Form.Item
                    className={styles.field}
                    label={t("รูปแบบ VAT")}
                    name="vatMode"
                  >
                    <Select options={VAT_MODE_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} />
                  </Form.Item>
                  <Form.Item
                    className={styles.field}
                    label={t("ภาษีหัก ณ ที่จ่าย")}
                    name="withholdingTaxType"
                  >
                    <Select options={WITHHOLDING_TAX_TYPE_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} />
                  </Form.Item>
                  {watchedWhtType === WithholdingTaxType.CUSTOM ? (
                    <Form.Item
                      className={styles.field}
                      label={t("อัตราหัก ณ ที่จ่าย (%)")}
                      name="withholdingTaxPercent"
                    >
                      <InputNumber min={0} max={100} style={{ width: "100%" }} />
                    </Form.Item>
                  ) : null}
                  <Form.Item
                    className={styles.field}
                    label={t("วิธีการชำระเงิน")}
                    name="paymentMethod"
                  >
                    <Select
                      allowClear
                      placeholder={t("ถ้ามี")}
                      options={PAYMENT_METHOD_OPTIONS.map((o) => ({
                        ...o,
                        label: t(o.label),
                      }))}
                    />
                  </Form.Item>
                  <Form.Item
                    className={styles.field}
                    label={t("วันที่ส่งมอบ")}
                    name="expectedDeliveryDate"
                  >
                    <DatePicker style={{ width: "100%" }} format="DD/MM/BBBB" />
                  </Form.Item>
                  <Form.Item
                    className={styles.field}
                    label={t("ส่วนลดท้ายบิล")}
                    name="discountAmount"
                  >
                    <InputNumber min={0} style={{ width: "100%" }} />
                  </Form.Item>
                  <Form.Item
                    className={`${styles.field} ${styles.formGridFull}`}
                    label={t("หมายเหตุ")}
                    name="remark"
                    style={{ marginBottom: 0 }}
                  >
                    <DocumentHtmlEditor
                      ariaLabel={t("หมายเหตุ")}
                      placeholder={t("รายละเอียดเพิ่มเติมบนใบสั่งซื้อ")}
                    />
                  </Form.Item>
                </div>
              </div>

              <div className={styles.sectionBlock}>
                <Form.List name="items">
                  {(fields) => (
                    <div className={styles.lineList}>
                      {fields.map(({ key, name, ...restField }, index) => (
                        <div key={key} className={styles.lineCard}>
                          <div className={styles.lineCardHeader}>
                            <strong>
                              {watchedItems[index]?.itemLabel ||
                                t("รายการที่ {n}", { n: index + 1 })}
                            </strong>
                          </div>
                          <Form.Item {...restField} name={[name, "id"]} hidden>
                            <Input />
                          </Form.Item>
                          <Form.Item
                            {...restField}
                            name={[name, "purchaseRequestItemId"]}
                            hidden
                          >
                            <Input />
                          </Form.Item>
                          <Form.Item
                            {...restField}
                            name={[name, "itemId"]}
                            hidden
                          >
                            <Input />
                          </Form.Item>
                          <Form.Item
                            {...restField}
                            name={[name, "unitId"]}
                            hidden
                          >
                            <Input />
                          </Form.Item>
                          <div className={styles.lineGrid}>
                            <Form.Item
                              {...restField}
                              className={styles.field}
                              label={t("จำนวน")}
                              name={[name, "quantity"]}
                              rules={[{ required: true }]}
                            >
                              <InputNumber min={0.001} style={{ width: "100%" }} />
                            </Form.Item>
                            <Form.Item
                              {...restField}
                              className={styles.field}
                              label={t("ราคา/หน่วย")}
                              name={[name, "unitPrice"]}
                              rules={[{ required: true }]}
                            >
                              <InputNumber min={0} style={{ width: "100%" }} />
                            </Form.Item>
                            <Form.Item
                              {...restField}
                              className={styles.field}
                              label={t("ส่วนลด")}
                              name={[name, "discountAmount"]}
                            >
                              <InputNumber min={0} style={{ width: "100%" }} />
                            </Form.Item>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Form.List>
              </div>

              <PoDeliverySchedulesEditor
                form={form}
                sourceLines={scheduleSourceLines}
              />

              <PoChargesEditor form={form} disabled={updateMutation.isPending} />
            </div>
            <div className={styles.footerBar}>
              <div />
              <div className={styles.footerActions}>
                <Button onClick={() => router.push(`/purchase-orders/${id}`)}>
                  {t("ยกเลิก")}
                </Button>
                <Button
                  className={styles.saveBtn}
                  type="primary"
                  htmlType="submit"
                  loading={updateMutation.isPending}
                >
                  {t("บันทึก")}
                </Button>
              </div>
            </div>
          </section>
          <aside className={styles.summaryCard}>
            <p className={styles.summaryEyebrow}>{t("แก้ไข DRAFT")}</p>
            <h2 className={styles.summaryTitle}>{data.poNo}</h2>
            <p className={styles.summaryLead}>
              {t("บันทึกแล้วระบบจะคำนวณยอดใหม่ให้อัตโนมัติ")}
            </p>
            <div className={styles.summaryRows}>
              <div className={styles.summaryRow}>
                <span>{t("ค่าใช้จ่ายเพิ่มเติม (ก่อน VAT)")}</span>
                <strong>
                  {chargePreview.amountBeforeVat.toLocaleString("th-TH", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>
              <div className={styles.summaryRow}>
                <span>{t("VAT ค่าใช้จ่าย")}</span>
                <strong>
                  {chargePreview.vat.toLocaleString("th-TH", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>
              <div className={styles.summaryRow}>
                <span>{t("รวมค่าใช้จ่าย")}</span>
                <strong>
                  {chargePreview.total.toLocaleString("th-TH", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>
            </div>
          </aside>
        </div>
      </Form>
    </div>
  );
}
