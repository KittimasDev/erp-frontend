/**
 * อายุหนี้แบบนับถอยหลังถึงวันครบกำหนด — ใช้ทั้งตาราง /reports/ar-aging และไฟล์ Excel / PDF
 * ข้อความต้องตรงกับ CSV ฝั่ง backend (`backend/src/reports/reports.service.ts` → describeDueCountdown)
 *
 * คำนวณจาก daysOverdue ที่ backend ส่งมา (= วันนี้ − วันครบกำหนด) · ใบไม่มีวันครบกำหนดได้ null
 * → "ไม่ระบุวันครบกำหนด" สีปกติ ไม่ตีว่าเกินกำหนด (เดิม backend เอาวันที่ออกมานับแทน ป้ายแดงผิด)
 * ไม่คิดวันใหม่ฝั่งเบราว์เซอร์ เพื่อให้ตรงกับ bucket / ยอดเกินกำหนดที่ backend สรุปไว้
 */

/** ภายในกี่วันก่อนครบกำหนดถือว่า "ใกล้ครบกำหนด" — ระบบยังไม่มีค่าตั้งฝั่งลูกหนี้ ใช้ค่าเริ่มต้นตามใบงาน */
export const AR_DUE_SOON_DAYS = 7;

export type DueCountdownTone = "success" | "warning" | "danger" | "default";

export type DueCountdown = {
  /** ข้อความภาษาไทย (ใช้เป็น key ของ t() ด้วย) */
  text: string;
  /** ตัวแปรของข้อความ เช่น { n: 5 } */
  vars?: Record<string, number>;
  tone: DueCountdownTone;
};

export function describeDueCountdown(row: {
  paymentStatus: string;
  daysOverdue: number | null;
}): DueCountdown {
  if (row.paymentStatus === "PAID") {
    return { text: "ชำระครบแล้ว", tone: "default" };
  }
  if (row.daysOverdue === null || row.daysOverdue === undefined) {
    return { text: "ไม่ระบุวันครบกำหนด", tone: "default" };
  }
  const daysLeft = -row.daysOverdue;
  if (daysLeft < 0) {
    return { text: "เกินกำหนด {n} วัน", vars: { n: -daysLeft }, tone: "danger" };
  }
  if (daysLeft === 0) {
    return { text: "ครบกำหนดวันนี้", tone: "warning" };
  }
  return {
    text: "เหลือ {n} วัน",
    vars: { n: daysLeft },
    tone: daysLeft <= AR_DUE_SOON_DAYS ? "warning" : "success",
  };
}

/** ข้อความภาษาไทยสำเร็จรูป (ไฟล์ส่งออกเป็นภาษาไทยเสมอ) */
export function dueCountdownText(countdown: DueCountdown): string {
  return countdown.text.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(countdown.vars?.[key] ?? ""),
  );
}
