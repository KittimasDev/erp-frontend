import { getStoredLanguage, type Language } from "@/lib/i18n/language";
import { translate } from "@/lib/i18n/translate";
import {
  STANDARD_STATUS,
  standardStatusColor,
  standardStatusLabel,
} from "@/lib/status/standard-status";

export type BillingNoteStatus = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type BillingPvStatus = "NONE" | "PARTIAL" | "ALL";

export const BILLING_NOTE_STATUS_LABEL: Record<string, string> = {
  DRAFT: STANDARD_STATUS.DRAFT.th,
  CONFIRMED: "ยืนยันแล้ว",
  CANCELLED: STANDARD_STATUS.CANCELLED.th,
};
export const BILLING_NOTE_STATUS_COLOR: Record<string, string> = {
  DRAFT: standardStatusColor("DRAFT"),
  CONFIRMED: "green",
  CANCELLED: standardStatusColor("CANCELLED"),
};

/** ป้ายสถานะใบวางบิลตามภาษา — แบบร่าง/ยกเลิก ใช้ชื่อมาตรฐานกลาง */
export function billingNoteStatusLabel(status: string, lang?: Language): string {
  const l = lang ?? getStoredLanguage();
  if (status === "DRAFT") return standardStatusLabel("DRAFT", l);
  if (status === "CANCELLED") return standardStatusLabel("CANCELLED", l);
  const th = BILLING_NOTE_STATUS_LABEL[status];
  return th ? translate(l, th) : status;
}

/** ป้ายสถานะคิวสร้าง PV จากใบวางบิล */
export function billingQueueStatusLabel(status: string, lang?: Language): string {
  const l = lang ?? getStoredLanguage();
  if (status === "CANCELLED") return standardStatusLabel("CANCELLED", l);
  const th = BILLING_QUEUE_STATUS_LABEL[status];
  return th ? translate(l, th) : status;
}

export function billingQueueStatusColor(status: string): string {
  if (status === "CANCELLED") return standardStatusColor("CANCELLED");
  return status === "PV_CREATED" ? "green" : "gold";
}
export const BILLING_PV_STATUS_LABEL: Record<string, string> = {
  NONE: "ยังไม่ออก PV",
  PARTIAL: "ออก PV บางส่วน",
  ALL: "ออก PV ครบแล้ว",
};
/** สถานะการส่งเข้าคิว (แยกจากสถานะออก PV จริง) */
export const BILLING_QUEUE_PROGRESS_LABEL: Record<string, string> = {
  NONE: "ยังไม่ส่งเข้าคิว",
  PARTIAL: "ส่งเข้าคิวบางส่วน",
  ALL: "ส่งเข้าคิวครบแล้ว",
};
export const BILLING_PV_STATUS_COLOR: Record<string, string> = {
  NONE: "default",
  PARTIAL: "gold",
  ALL: "green",
};

export type PendingBillingAp = {
  apId: string;
  docNo: string;
  docDate: string;
  purchaseOrderId?: string;
  poNo?: string;
  creditorId: string;
  creditorCode: string;
  creditorName: string;
  totalAmount: number;
  adjustmentNet: number;
  depositDeductAmount: number;
  billableAmount: number;
  dueDate?: string;
};

export type PendingBillingApList = {
  items: PendingBillingAp[];
  total: number;
  page: number;
  limit: number;
};

export type PendingBillingApQuery = {
  search?: string;
  apDateFrom?: string;
  apDateTo?: string;
  dueFrom?: string;
  dueTo?: string;
  creditorId?: string;
  page?: number;
  limit?: number;
};

export type BillingNoteListItem = {
  id: string;
  billingNo: string;
  billingDate: string;
  creditorId: string;
  creditorCode: string;
  creditorName: string;
  apCount: number;
  totalAmount: number;
  /** ยอดที่ออก PV จริงแล้ว (ไม่นับที่ยังรอในคิว) */
  issuedPvAmount: number;
  /** ยอดที่ส่งเข้าคิวแล้ว (รอสร้าง PV + สร้างแล้ว) */
  queuedPvAmount: number;
  remainingAmount: number;
  status: BillingNoteStatus;
  pvStatus: BillingPvStatus;
  queueStatus: BillingPvStatus;
  createdAt: string;
};

export type BillingNoteList = {
  items: BillingNoteListItem[];
  total: number;
  page: number;
  limit: number;
};

export type BillingNoteQuery = {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  pvStatus?: string;
  creditorId?: string;
  page?: number;
  limit?: number;
};

export type BillingCreateInfo = {
  creditorId: string;
  creditorCode: string;
  creditorName: string;
  items: PendingBillingAp[];
  totalBillable: number;
};

export type SaveBillingNoteBody = {
  creditorId: string;
  billingDate?: string;
  appointmentDate?: string;
  remark?: string;
  items: Array<{ apDocumentId: string; amount: number }>;
};

export type BillingNoteDetailItem = {
  apId: string;
  docNo: string;
  purchaseOrderId?: string;
  poNo?: string;
  dueDate?: string;
  /** ยอดพร้อมวางบิลของ AP ตอนนี้ */
  billableAmount: number;
  /** ยอดที่วางบิลของ AP ใบนี้ในใบวางบิล */
  amount: number;
  issuedAmount: number;
};

export type BillingNotePv = {
  queueItemId: string;
  queueNo: string;
  amount: number;
  queueStatus: string;
  voucherId?: string;
  voucherNo?: string;
  voucherStatus?: string;
  createdAt: string;
};

export type BillingNoteDetail = {
  id: string;
  billingNo: string;
  billingDate: string;
  appointmentDate?: string;
  status: BillingNoteStatus;
  creditorId: string;
  creditorCode: string;
  creditorName: string;
  contactName?: string;
  contactPhone?: string;
  creditorAddress?: string;
  paymentTerm?: string;
  remark?: string;
  totalAmount: number;
  /** ยอดที่ออก PV จริงแล้ว (ไม่นับที่ยังรอในคิว) */
  issuedPvAmount: number;
  /** ยอดที่ส่งเข้าคิวแล้ว (รอสร้าง PV + สร้างแล้ว) */
  queuedPvAmount: number;
  remainingAmount: number;
  pvStatus: BillingPvStatus;
  queueStatus: BillingPvStatus;
  items: BillingNoteDetailItem[];
  pvs: BillingNotePv[];
  createdByName?: string;
  createdAt: string;
  confirmedByName?: string;
  confirmedAt?: string;
  cancelledByName?: string;
  cancelledAt?: string;
  cancelReason?: string;
};

export const BILLING_QUEUE_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอสร้าง PV",
  PV_CREATED: "สร้าง PV แล้ว",
  CANCELLED: STANDARD_STATUS.CANCELLED.th,
};
