import dayjs from "dayjs";
import { ITEM_TYPE_OPTIONS } from "@/components/masters/items/item-type-options";
import { formatErpDateTime } from "@/lib/datetime/erp-timezone";

/** ตัวช่วยร่วมของรายงานคลังสินค้า 3 ตัว (รับเข้า / พร้อมขาย / ยอดคงเหลือ) */

export function formatQty(value: string | number) {
  return Number(value).toLocaleString("th-TH", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

export function formatDate(value: string | null | undefined) {
  return value ? dayjs(value).format("DD/MM/BBBB") : "—";
}

export function formatDateTime(value: string | null | undefined) {
  return value ? formatErpDateTime(value) : "—";
}

/** หมายเหตุข้อจำกัดข้อมูลย้อนหลัง — แสดงบนหน้ารายงานและใส่ในไฟล์ Export */
export const HISTORICAL_STATE_NOTE =
  "ยอดคงเหลือและยอดจองคำนวณย้อนหลังตามวันที่เลือก แต่สถานะ QC ของ Lot และ isSellable ของคลังใช้ค่าปัจจุบัน (ระบบไม่มีประวัติการเปลี่ยนสถานะ) — ยอดพร้อมขาย/สถานะ Stock ย้อนหลังจึงเป็นยอดคำนวณจากจำนวนย้อนหลังร่วมกับเงื่อนไขปัจจุบัน ไม่ใช่สถานะจริง ณ วันนั้น";

export const RESERVED_ESTIMATE_NOTE =
  "ยอดจองรายแถว (Lot) เป็น “ยอดจองประมาณการ” — ระบบเก็บยอดจองระดับสินค้า-คลัง-ตำแหน่ง ไม่ผูกกับ Lot จึงกระจายแบบ FIFO (Lot เก่าก่อน)";

export function sheetMeta(lines: string[]) {
  return [...lines, `วันที่ออกรายงาน: ${dayjs().format("DD/MM/BBBB HH:mm")}`];
}

/** ชื่อไทยของประเภทสินค้า (ไม่เอารหัสอังกฤษ) — ใช้ในบรรทัดตัวกรองของไฟล์ export */
export function itemTypeThaiLabel(code: string): string {
  const option = ITEM_TYPE_OPTIONS.find((o) => o.value === code);
  if (!option) return code;
  const [, thai] = option.label.split(" — ");
  return thai ?? option.label;
}
