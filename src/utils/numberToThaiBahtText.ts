/**
 * Convert number to Thai baht text, e.g. 524.30 → ห้าร้อยยี่สิบสี่บาทสามสิบสตางค์
 * ใช้ร่วมกันทุกเอกสาร (GR, AP, PV, ADN, ใบรับรอง ฯลฯ) — รองรับหลักหมื่น แสน ล้าน และ "เอ็ด"
 */
export function numberToThaiBahtText(value: string | number): string {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return "";
  }

  // ใช้จำนวนเต็มสตางค์ ป้องกัน floating point
  const totalSatang = Math.round(Math.abs(n) * 100);
  const baht = Math.floor(totalSatang / 100);
  const satang = totalSatang % 100;

  const bahtText = integerToThai(baht);
  if (satang === 0) {
    return `${bahtText}บาทถ้วน`;
  }
  const satangText = `${integerToThai(satang)}สตางค์`;
  return baht === 0 ? satangText : `${bahtText}บาท${satangText}`;
}

const DIGITS = [
  "ศูนย์",
  "หนึ่ง",
  "สอง",
  "สาม",
  "สี่",
  "ห้า",
  "หก",
  "เจ็ด",
  "แปด",
  "เก้า",
];
const POSITIONS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

/** แปลงเลขไม่เกิน 6 หลัก (0–999,999) */
function underMillion(n: number): string {
  const str = String(n);
  const len = str.length;
  let text = "";
  for (let i = 0; i < len; i++) {
    const d = Number(str[i]);
    const pos = len - i - 1;
    if (d === 0) continue;
    if (pos === 1) {
      if (d === 1) text += "สิบ";
      else if (d === 2) text += "ยี่สิบ";
      else text += `${DIGITS[d]}สิบ`;
    } else if (pos === 0) {
      text += d === 1 && len > 1 ? "เอ็ด" : DIGITS[d];
    } else {
      text += `${DIGITS[d]}${POSITIONS[pos]}`;
    }
  }
  return text;
}

function integerToThai(num: number): string {
  if (num === 0) {
    return "ศูนย์";
  }
  // แบ่งเป็นกลุ่มละ 6 หลัก แต่ละกลุ่มต่อด้วย "ล้าน" ตามลำดับ
  const groups: number[] = [];
  let rest = Math.floor(num);
  while (rest > 0) {
    groups.push(rest % 1_000_000);
    rest = Math.floor(rest / 1_000_000);
  }
  let text = "";
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g > 0) {
      // กลุ่มล่างที่มีกลุ่มสูงกว่านำหน้า และหลักหน่วยเป็น 1 → "เอ็ด" (เช่น 1,000,001)
      let part = underMillion(g);
      if (i === 0 && groups.length > 1 && g === 1) {
        part = "เอ็ด";
      }
      text += part;
    }
    if (i > 0) {
      text += "ล้าน";
    }
  }
  return text;
}
