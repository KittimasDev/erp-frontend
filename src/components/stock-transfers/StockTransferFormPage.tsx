"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, DatePicker, Form, Input, InputNumber, Select, Typography } from "antd";
import {
  ArrowLeftOutlined,
  DeleteOutlined,
  PlusOutlined,
  SwapOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import { useInventoryLotsQuery } from "@/hooks/inventory/useInventoryQueries";
import { useDomainConvertsUnits } from "@/hooks/unit-conversions/useDomainConvertsUnits";
import { useEnteredUnitCeiling } from "@/hooks/unit-conversions/useEnteredUnitCeiling";
import { BaseQtyHint } from "@/components/common/BaseQtyHint";
import { useUnitFieldResolver } from "@/hooks/unit-conversions/useUnitFieldResolver";
import { useItemsQuery } from "@/hooks/items/useItemsQuery";
import {
  useCreateStockTransferMutation,
  useUpdateStockTransferMutation,
} from "@/hooks/stock-transfers/useStockTransferMutations";
import { useStockTransferQuery } from "@/hooks/stock-transfers/useStockTransfersQuery";
import { useWarehouseLocationsQuery } from "@/hooks/warehouse-locations/useWarehouseLocationsQuery";
import {
  itemInWarehouseGroup,
  readWarehouseGroup,
  withWarehouseGroup,
} from "@/components/inventory/warehouse-group-scope";
import { useWarehouseTypesQuery } from "@/hooks/warehouse-types/useWarehouseTypesQuery";
import { useWarehousesQuery } from "@/hooks/warehouses/useWarehousesQuery";
import type { InventoryLotBalanceRow } from "@/types/inventory";
import type { CreateStockTransferBody } from "@/types/stock-transfers";
import { useT } from "@/lib/i18n/useT";
import styles from "./StockTransferFormPage.module.css";
import PageHeader from "@/components/common/PageHeader";

type LineValues = {
  itemId?: string;
  unitId?: string;
  quantity?: number;
  fromWarehouseId?: string;
  fromLocationId?: string;
  toWarehouseId?: string;
  toLocationId?: string;
  lotId?: string;
  remark?: string;
};

type FormValues = {
  transferDate: dayjs.Dayjs;
  remark?: string;
  items: LineValues[];
};

type Props = {
  mode: "create" | "edit";
  id?: string;
};

export default function StockTransferFormPage({ mode, id }: Props) {
  const t = useT();
  const router = useRouter();
  const warehouseGroup = readWarehouseGroup(useSearchParams());
  const scopePath = (path: string) => withWarehouseGroup(path, warehouseGroup);
  const [form] = Form.useForm<FormValues>();
  const detailQuery = useStockTransferQuery(mode === "edit" ? id : undefined);
  const createMutation = useCreateStockTransferMutation();
  const updateMutation = useUpdateStockTransferMutation();

  const itemsQuery = useItemsQuery({ isActive: true });
  const warehousesQuery = useWarehousesQuery({
    isActive: true,
    menuScope: warehouseGroup,
  });
  const locationsQuery = useWarehouseLocationsQuery({ isActive: true });
  const lotsQuery = useInventoryLotsQuery({ hasStock: true });
  const warehouseTypesQuery = useWarehouseTypesQuery();

  // สินค้าที่อยู่ในใบเดิมต้องคงไว้ ไม่งั้นช่องสินค้า/หน่วยของบรรทัดเดิมหาข้อมูลไม่เจอ
  const lineItemIds = new Set(
    (detailQuery.data?.data?.items ?? []).map((line) => line.itemId),
  );
  // dropdown หน่วยต้องเสนอเท่าที่ backend โดเมนนี้รับได้ = หน่วยหลักของสินค้าเท่านั้น
  /*
    เปิดให้เลือกหน่วยอื่นได้เมื่อ backend โดเมนนี้แปลงหน่วยจริงแล้ว **และ**
    สวิตช์ระดับระบบเปิดอยู่ — ดู lib/units/domainCapability.ts
    ปิดอยู่ = dropdown เหลือหน่วยหลักตัวเดียวเหมือนเดิมทุกประการ
  */
  const canPickUnit = useDomainConvertsUnits("STOCK_TRANSFERS");
  const resolveCeiling = useEnteredUnitCeiling();
  const warehouses = Array.isArray(warehousesQuery.data?.data)
    ? warehousesQuery.data.data
    : [];
  const locations = Array.isArray(locationsQuery.data?.data)
    ? locationsQuery.data.data
    : [];
  // backend ปฏิเสธคลังนอกกลุ่ม (assertWarehousesInGroup) — ต้นทางต้องกรองด้วยชุดเดียวกับปลายทาง
  const scopedWarehouseIds = warehouseGroup
    ? new Set(warehouses.map((w) => w.id))
    : null;
  const lots = (lotsQuery.data?.data ?? []).filter(
    (lot) => !scopedWarehouseIds || scopedWarehouseIds.has(lot.warehouseId),
  );
  // ตัวเลือกสินค้า = สินค้าที่ตั้งค่าให้เบิก/โอนได้ในกลุ่มคลังนี้ + ทุกสินค้าที่มีสต๊อกอยู่จริงในคลังของกลุ่มนี้
  // (ก่อนหน้านี้กรองเฉพาะธง isIssueItem ทำให้สินค้าที่มีสต๊อกแต่ไม่ติดธงหายจากรายการโอน)
  const stockItemIds = new Set(lots.map((lot) => lot.itemId));
  const items = (itemsQuery.data?.data ?? []).filter((item) => {
    if (lineItemIds.has(item.id) || stockItemIds.has(item.id)) return true;
    return item.isIssueItem && itemInWarehouseGroup(item, warehouseGroup);
  });
  const { resolveUnitField } = useUnitFieldResolver(items, canPickUnit);
  // คลังที่ประเภทตั้ง "รับเข้าเป็นยอดพัก" — backend ตัดโอนออกจาก quantityOnHold แทน quantityAvailable
  const holdTypeCodes = new Set(
    (warehouseTypesQuery.data?.data ?? [])
      .filter((type) => type.receiveAsOnHold)
      .map((type) => type.code),
  );
  const holdWarehouseIds = new Set(
    warehouses
      .filter((w) => holdTypeCodes.has(w.warehouseType ?? w.warehouseGroup ?? ""))
      .map((w) => w.id),
  );
  const lotFreeQty = (lot: InventoryLotBalanceRow) =>
    Number(
      holdWarehouseIds.has(lot.warehouseId)
        ? (lot.quantityOnHold ?? 0)
        : lot.quantityAvailable,
    ) || 0;
  const warehouseEmptyText = warehousesQuery.isError
    ? t("โหลดรายชื่อคลังไม่สำเร็จ")
    : warehouseGroup
      ? t(
          "ไม่มีคลังที่เปิดใช้งานในเมนู {group} — ตั้ง \"แสดงในเมนู\" ที่ ข้อมูลหลัก > ประเภทคลัง",
          { group: warehouseGroup },
        )
      : t("ไม่มีคลังที่เปิดใช้งาน");

  const watchedItems = Form.useWatch("items", form) ?? [];

  useEffect(() => {
    if (mode === "create") {
      form.setFieldsValue({ transferDate: dayjs(), items: [{}] });
      return;
    }

    const data = detailQuery.data?.data;
    if (!data) return;

    if (data.status !== "DRAFT") {
      router.replace(scopePath(`/inventory/stock-transfers/${data.id}`));
      return;
    }

    form.setFieldsValue({
      transferDate: dayjs(data.transferDate),
      remark: data.remark,
      items: (data.items ?? []).map((item) => ({
        itemId: item.itemId,
        unitId: item.unitId,
        quantity: Number(item.quantity),
        fromWarehouseId: item.fromWarehouseId,
        fromLocationId: item.fromLocationId,
        toWarehouseId: item.toWarehouseId,
        toLocationId: item.toLocationId,
        lotId: item.lotId,
        remark: item.remark,
      })),
    });
  }, [detailQuery.data, form, mode, router]);

  const saving = createMutation.isPending || updateMutation.isPending;

  const previewLines = useMemo(
    () =>
      watchedItems
        .map((line, index) => {
          const item = items.find((row) => row.id === line.itemId);
          if (!item && line.quantity == null) return null;
          return {
            key: index,
            text: item
              ? `${item.itemNameTh} ${line.quantity ?? "-"}`
              : t("รายการที่ {n} (รอเลือกสินค้า)", { n: index + 1 }),
          };
        })
        .filter(Boolean) as Array<{ key: number; text: string }>,
    [watchedItems, items, t],
  );

  const onFinish = async (values: FormValues) => {
    for (const [index, line] of (values.items ?? []).entries()) {
      if (
        line.fromWarehouseId === line.toWarehouseId &&
        line.fromLocationId === line.toLocationId
      ) {
        form.setFields([
          {
            name: ["items", index, "toLocationId"],
            errors: [t("ปลายทางต้องไม่ใช่ที่เดียวกับต้นทาง")],
          },
        ]);
        return;
      }
    }

    const body: CreateStockTransferBody = {
      transferDate: values.transferDate.format("YYYY-MM-DD"),
      remark: values.remark?.trim() || undefined,
      warehouseGroup,
      items: (values.items ?? []).map((item, index) => ({
        itemId: item.itemId as string,
        unitId: item.unitId as string,
        quantity: Number(item.quantity),
        fromWarehouseId: item.fromWarehouseId as string,
        fromLocationId: item.fromLocationId as string,
        toWarehouseId: item.toWarehouseId as string,
        toLocationId: item.toLocationId as string,
        lotId: item.lotId as string,
        remark: item.remark?.trim() || undefined,
        sortOrder: index,
      })),
    };

    if (mode === "create") {
      const response = await createMutation.mutateAsync(body);
      router.push(scopePath(`/inventory/stock-transfers/${response.data.id}`));
      return;
    }

    if (!id) return;
    const response = await updateMutation.mutateAsync({ id, body });
    router.push(scopePath(`/inventory/stock-transfers/${response.data.id}`));
  };

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Stock Transfer"
        icon={<SwapOutlined />}
        title={
          mode === "create"
            ? t("สร้างใบโอนย้ายสินค้า")
            : t("แก้ไขใบโอนย้ายสินค้า")
        }
        subtitle={t("เลือกสินค้า/Lot ต้นทางที่มีสต๊อกพอ และปลายทางที่ไม่ใช่ที่เดียวกับต้นทาง")}
        actions={
          <>
<div className={styles.backLink}>
          <Link href={scopePath("/inventory/stock-transfers")}>
            <Button icon={<ArrowLeftOutlined />}>{t("กลับรายการ")}</Button>
          </Link>
        </div>
          </>
        }
      />

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={{ items: [{}] }}
        requiredMark="optional"
      >
        <div className={styles.layout}>
          <section className={styles.formCard}>
            <div className={styles.formBody}>
              <div className={styles.sectionBlock}>
                <div className={styles.sectionHead}>
                  <h2 className={styles.sectionTitle}>{t("ข้อมูลเอกสาร")}</h2>
                  <p className={styles.sectionHint}>
                    {t("เลขที่ใบโอนย้ายจะสร้างอัตโนมัติเมื่อบันทึก")}
                  </p>
                </div>

                <div className={styles.formGrid}>
                  <Form.Item
                    className={styles.field}
                    label={t("วันที่โอนย้าย")}
                    name="transferDate"
                    rules={[{ required: true, message: t("กรุณาเลือกวันที่โอนย้าย") }]}
                  >
                    <DatePicker style={{ width: "100%" }} format="DD/MM/BBBB" />
                  </Form.Item>

                  <Form.Item
                    className={`${styles.field} ${styles.formGridFull}`}
                    label={t("หมายเหตุ")}
                    name="remark"
                  >
                    <Input.TextArea rows={2} placeholder={t("หมายเหตุหัวเอกสาร (ถ้ามี)")} />
                  </Form.Item>
                </div>
              </div>

              <div className={styles.sectionBlock}>
                <div className={styles.sectionHead}>
                  <h2 className={styles.sectionTitle}>{t("รายการโอนย้าย")}</h2>
                  <p className={styles.sectionHint}>
                    {t("ต้องเลือก Lot ต้นทางที่มีสต๊อกคงเหลือพอ และปลายทางต้องไม่ใช่ที่เดียวกับต้นทาง")}
                  </p>
                </div>

                <Form.List
                  name="items"
                  rules={[
                    {
                      validator: async (_, value) => {
                        if (!value || value.length < 1) {
                          return Promise.reject(
                            new Error(t("ต้องมีรายการอย่างน้อย 1 รายการ")),
                          );
                        }
                      },
                    },
                  ]}
                >
                  {(fields, { add, remove }, { errors }) => (
                    <div className={styles.lineList}>
                      {fields.map(({ key, name, ...restField }, index) => {
                        const line = watchedItems[index];
                        const toLocations = locations.filter(
                          (loc) => loc.warehouseId === line?.toWarehouseId,
                        );
                        const itemLots = lots.filter(
                          (lot) => lot.itemId === line?.itemId,
                        );
                        const availableLots = itemLots.filter(
                          (lot) =>
                            lot.warehouseId === line?.fromWarehouseId &&
                            lot.locationId === line?.fromLocationId,
                        );

                        const fromWarehouseStock = new Map<
                          string,
                          { code: string; name: string; qty: number }
                        >();
                        for (const lot of itemLots) {
                          const qty = lotFreeQty(lot);
                          const existing = fromWarehouseStock.get(lot.warehouseId);
                          if (existing) {
                            existing.qty += qty;
                          } else {
                            fromWarehouseStock.set(lot.warehouseId, {
                              code: lot.warehouseCode,
                              name: lot.warehouseName,
                              qty,
                            });
                          }
                        }
                        const fromWarehouseOptions = Array.from(
                          fromWarehouseStock.entries(),
                        ).map(([value, info]) => ({
                          value,
                          label: `${info.code} — ${info.name} (${t("คงเหลือ")} ${info.qty.toFixed(3)})`,
                        }));

                        const fromLocationStock = new Map<
                          string,
                          { code: string; name: string; qty: number }
                        >();
                        for (const lot of itemLots) {
                          if (lot.warehouseId !== line?.fromWarehouseId) continue;
                          const qty = lotFreeQty(lot);
                          const existing = fromLocationStock.get(lot.locationId);
                          if (existing) {
                            existing.qty += qty;
                          } else {
                            fromLocationStock.set(lot.locationId, {
                              code: lot.locationCode,
                              name: lot.locationName,
                              qty,
                            });
                          }
                        }
                        const fromLocationOptions = Array.from(
                          fromLocationStock.entries(),
                        ).map(([value, info]) => ({
                          value,
                          label: `${info.code} — ${info.name} (${t("คงเหลือ")} ${info.qty.toFixed(3)})`,
                        }));

                        const selectedLot = availableLots.find(
                          (lot) => lot.lotId === line?.lotId,
                        );
                        const selectedLotBaseQty = selectedLot
                          ? lotFreeQty(selectedLot)
                          : undefined;
                        /*
                          ยอดคงเหลือของ Lot เป็นหน่วยฐาน — ต้องแปลงเป็นหน่วยที่ผู้ใช้
                          กำลังกรอกก่อนเอาไปเทียบ ไม่งั้น "1 ตัน ไม่เกินคงเหลือ 500 กก."
                          จะผ่านฉลุยแล้วไปโดนปฏิเสธเอาที่ backend
                        */
                        const lineBaseUnitId = line?.itemId
                          ? items.find((it) => it.id === line.itemId)?.unitId
                          : undefined;
                        const ceiling = resolveCeiling({
                          itemId: line?.itemId,
                          unitId: line?.unitId,
                          baseUnitId: lineBaseUnitId,
                          baseCeiling: selectedLotBaseQty,
                        });
                        const selectedLotQty = ceiling.max;

                        return (
                          <div key={key} className={styles.lineCard}>
                            <div className={styles.lineCardHeader}>
                              <strong>{t("รายการที่ {n}", { n: index + 1 })}</strong>
                              {fields.length > 1 ? (
                                <Button
                                  type="text"
                                  danger
                                  size="small"
                                  icon={<DeleteOutlined />}
                                  onClick={() => remove(name)}
                                >
                                  {t("ลบ")}
                                </Button>
                              ) : null}
                            </div>

                            <div className={styles.lineGrid}>
                              <Form.Item
                                {...restField}
                                className={styles.field}
                                label={t("สินค้า")}
                                name={[name, "itemId"]}
                                rules={[{ required: true, message: t("เลือกสินค้า") }]}
                              >
                                <Select
                                  placeholder={t("ค้นหา/เลือกสินค้า")}
                                  showSearch
                                  optionFilterProp="label"
                                  options={items.map((item) => ({
                                    value: item.id,
                                    label: `${item.itemCode} — ${item.itemNameTh}`,
                                  }))}
                                  onChange={(itemId) => {
                                    const selected = items.find(
                                      (item) => item.id === itemId,
                                    );
                                    if (selected?.unitId) {
                                      form.setFieldValue(
                                        ["items", name, "unitId"],
                                        selected.unitId,
                                      );
                                    }
                                    form.setFieldValue(
                                      ["items", name, "fromWarehouseId"],
                                      undefined,
                                    );
                                    form.setFieldValue(
                                      ["items", name, "fromLocationId"],
                                      undefined,
                                    );
                                    form.setFieldValue(
                                      ["items", name, "lotId"],
                                      undefined,
                                    );
                                  }}
                                />
                              </Form.Item>

                              <Form.Item
                                {...restField}
                                className={styles.field}
                                label={t("จำนวนโอนย้าย")}
                                name={[name, "quantity"]}
                                dependencies={[["items", name, "lotId"]]}
                                rules={[
                                  { required: true, message: t("ระบุจำนวน") },
                                  {
                                    validator: async (_, value) => {
                                      // แปลงเพดานไม่ได้ = ไม่มีกฎแปลงคู่นี้ กดบันทึกไปก็โดนปฏิเสธ
                                      if (ceiling.unconvertible) {
                                        throw new Error(
                                          t(
                                            "ยังไม่มีกฎแปลงหน่วยคู่นี้ — เลือกหน่วยหลักของสินค้า หรือตั้งกฎที่ ข้อมูลหลัก > กฎแปลงหน่วยนับ",
                                          ),
                                        );
                                      }
                                      if (
                                        selectedLotQty != null &&
                                        value != null &&
                                        Number(value) > selectedLotQty
                                      ) {
                                        throw new Error(
                                          t("จำนวนต้องไม่เกินคงเหลือ ({qty})", {
                                            qty: selectedLotQty.toFixed(3),
                                          }),
                                        );
                                      }
                                    },
                                  },
                                ]}
                              >
                                <InputNumber
                                  min={0.001}
                                  max={selectedLotQty}
                                  style={{ width: "100%" }}
                                  placeholder="0"
                                />
                              </Form.Item>

                              {/* เงียบสนิทเมื่อกรอกด้วยหน่วยหลักอยู่แล้ว */}
                              <BaseQtyHint
                                itemId={line?.itemId}
                                unitId={line?.unitId}
                                quantity={line?.quantity}
                                baseUnitId={lineBaseUnitId}
                              />

                              <Form.Item
                                {...restField}
                                className={styles.field}
                                label={t("หน่วย")}
                                name={[name, "unitId"]}
                                rules={[{ required: true, message: t("เลือกหน่วย") }]}
                              >
                                <Select
                                  showSearch
                                  optionFilterProp="title"
                                  {...resolveUnitField(
                                    watchedItems[name]?.itemId,
                                    watchedItems[name]?.unitId,
                                  )}
                                />
                              </Form.Item>
                            </div>

                            <div className={styles.routeBlock}>
                              <div className={styles.routeLabel}>{t("ต้นทาง")}</div>
                              <div className={styles.lineGrid}>
                                <Form.Item
                                  {...restField}
                                  className={styles.field}
                                  label={t("คลังต้นทาง (มีสต๊อก)")}
                                  name={[name, "fromWarehouseId"]}
                                  rules={[{ required: true, message: t("เลือกคลังต้นทาง") }]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    disabled={!line?.itemId}
                                    loading={
                                      warehousesQuery.isLoading || lotsQuery.isLoading
                                    }
                                    placeholder={
                                      !line?.itemId
                                        ? t("เลือกสินค้าก่อน")
                                        : scopedWarehouseIds &&
                                            scopedWarehouseIds.size === 0 &&
                                            !warehousesQuery.isLoading
                                          ? warehouseEmptyText
                                          : fromWarehouseOptions.length === 0
                                            ? t("ไม่มีสต๊อกคงเหลือสำหรับสินค้านี้")
                                            : t("เลือกคลังต้นทาง")
                                    }
                                    notFoundContent={
                                      scopedWarehouseIds && scopedWarehouseIds.size === 0
                                        ? warehouseEmptyText
                                        : t("ไม่มีสต๊อกคงเหลือสำหรับสินค้านี้")
                                    }
                                    options={fromWarehouseOptions}
                                    onChange={() => {
                                      form.setFieldValue(
                                        ["items", name, "fromLocationId"],
                                        undefined,
                                      );
                                      form.setFieldValue(
                                        ["items", name, "lotId"],
                                        undefined,
                                      );
                                    }}
                                  />
                                </Form.Item>

                                <Form.Item
                                  {...restField}
                                  className={styles.field}
                                  label={t("ตำแหน่งต้นทาง (มีสต๊อก)")}
                                  name={[name, "fromLocationId"]}
                                  rules={[{ required: true, message: t("เลือกตำแหน่งต้นทาง") }]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    disabled={!line?.fromWarehouseId}
                                    options={fromLocationOptions}
                                    onChange={() => {
                                      form.setFieldValue(
                                        ["items", name, "lotId"],
                                        undefined,
                                      );
                                    }}
                                  />
                                </Form.Item>

                                <Form.Item
                                  {...restField}
                                  className={styles.field}
                                  label={t("Lot ต้นทาง (คงเหลือ)")}
                                  name={[name, "lotId"]}
                                  rules={[{ required: true, message: t("เลือก Lot ต้นทาง") }]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    disabled={
                                      !line?.itemId ||
                                      !line?.fromWarehouseId ||
                                      !line?.fromLocationId
                                    }
                                    placeholder={
                                      !line?.itemId ||
                                      !line?.fromWarehouseId ||
                                      !line?.fromLocationId
                                        ? t("เลือกสินค้า/คลัง/ตำแหน่งต้นทางก่อน")
                                        : t("เลือก Lot")
                                    }
                                    options={availableLots.map((lot) => ({
                                      value: lot.lotId,
                                      label: `${lot.lotNo} — ${
                                        holdWarehouseIds.has(lot.warehouseId)
                                          ? t("ยอดพัก")
                                          : t("คงเหลือ")
                                      } ${lotFreeQty(lot).toFixed(3)}`,
                                    }))}
                                  />
                                </Form.Item>
                              </div>
                            </div>

                            <div className={styles.routeBlock}>
                              <div className={styles.routeLabel}>{t("ปลายทาง")}</div>
                              <div className={styles.lineGridTwo}>
                                <Form.Item
                                  {...restField}
                                  className={styles.field}
                                  label={t("คลังปลายทาง")}
                                  name={[name, "toWarehouseId"]}
                                  rules={[{ required: true, message: t("เลือกคลังปลายทาง") }]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    loading={warehousesQuery.isLoading}
                                    notFoundContent={warehouseEmptyText}
                                    options={warehouses.map((w) => ({
                                      value: w.id,
                                      label: `${w.warehouseCode} — ${w.warehouseName}`,
                                    }))}
                                    onChange={() => {
                                      form.setFieldValue(
                                        ["items", name, "toLocationId"],
                                        undefined,
                                      );
                                    }}
                                  />
                                </Form.Item>

                                <Form.Item
                                  {...restField}
                                  className={styles.field}
                                  label={t("ตำแหน่งปลายทาง")}
                                  name={[name, "toLocationId"]}
                                  rules={[{ required: true, message: t("เลือกตำแหน่งปลายทาง") }]}
                                >
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    disabled={!line?.toWarehouseId}
                                    options={toLocations.map((loc) => ({
                                      value: loc.id,
                                      label: `${loc.locationCode} — ${loc.locationName}`,
                                    }))}
                                  />
                                </Form.Item>
                              </div>
                            </div>

                            <Form.Item
                              {...restField}
                              className={styles.field}
                              label={t("หมายเหตุรายการ")}
                              name={[name, "remark"]}
                            >
                              <Input placeholder={t("หมายเหตุ (ถ้ามี)")} />
                            </Form.Item>
                          </div>
                        );
                      })}

                      <Button
                        block
                        className={styles.addLineButton}
                        icon={<PlusOutlined />}
                        onClick={() => add({})}
                      >
                        {t("เพิ่มรายการ")}
                      </Button>
                      <Form.ErrorList errors={errors} />
                    </div>
                  )}
                </Form.List>
              </div>
            </div>

            <div className={styles.footerBar}>
              <p className={styles.footerHint}>
                {t("บันทึกแล้วสถานะจะเป็น DRAFT — หัวหน้าคลังต้องอนุมัติก่อนตัด+เพิ่มสต๊อกจริง")}
              </p>
              <div className={styles.footerActions}>
                <Button
                  className={styles.cancelBtn}
                  onClick={() => router.push(scopePath("/inventory/stock-transfers"))}
                >
                  {t("ยกเลิก")}
                </Button>
                <Button
                  className={styles.saveBtn}
                  type="primary"
                  htmlType="submit"
                  loading={saving}
                >
                  {mode === "create" ? t("บันทึกใบโอนย้าย") : t("บันทึกการแก้ไข")}
                </Button>
              </div>
            </div>
          </section>

          <aside className={styles.summaryCard}>
            <div>
              <p className={styles.summaryEyebrow}>{t("สรุปแบบฟอร์ม")}</p>
              <h2 className={styles.summaryTitle}>
                {mode === "create" ? t("ใบโอนย้ายใหม่") : t("แก้ไข DRAFT")}
              </h2>
              <p className={styles.summaryLead}>
                {t("ตรวจข้อมูลก่อนบันทึก ระบบจะสร้างเลขที่เอกสารให้อัตโนมัติ")}
              </p>
            </div>

            <div>
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                {t("รายการโอนย้าย")}
              </Typography.Text>
              {previewLines.length > 0 ? (
                <ul className={styles.previewList}>
                  {previewLines.map((line) => (
                    <li key={line.key}>{line.text}</li>
                  ))}
                </ul>
              ) : (
                <p className={styles.previewMeta}>{t("ยังไม่มีรายการ")}</p>
              )}
            </div>

            <div className={styles.flowNote}>
              <strong>{t("ขั้นตอนถัดไป")}</strong>
              <p>
                {t("หลังบันทึก → เปิดหน้ารายละเอียด → กด “อนุมัติ” → หัวหน้าคลังตัด+เพิ่มสต๊อกจริง")}
              </p>
            </div>
          </aside>
        </div>
      </Form>
    </div>
  );
}
