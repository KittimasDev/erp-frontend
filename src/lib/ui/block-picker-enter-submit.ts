import type { KeyboardEvent } from "react";

/**
 * กด Enter ในช่องวันที่ (DatePicker) เพื่อยืนยันค่าที่พิมพ์ — ต้องไม่ไปกด submit ฟอร์มทั้งใบ
 * ใช้เป็น onKeyDown ของ <Form> (ปล่อยให้ picker จัดการ Enter ของตัวเองก่อน แล้วค่อยกัน implicit submit)
 */
export function blockPickerEnterSubmit(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== "Enter") return;
  const target = event.target as HTMLElement | null;
  if (target instanceof HTMLInputElement && target.closest(".ant-picker")) {
    event.preventDefault();
  }
}
