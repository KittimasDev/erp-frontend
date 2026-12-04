/** ใบรับชำระเงินฝั่งขาย — ตรงกับ backend `/api/ar-receipts` */
export const AR_RECEIPT_STATUS_LABEL: Record<string, string> = {
  POSTED: "บันทึกแล้ว",
  CANCELLED: "ยกเลิก",
};

export const AR_RECEIPT_STATUS_COLOR: Record<string, string> = {
  POSTED: "green",
  CANCELLED: "red",
};

export const AR_PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: "เงินสด",
  TRANSFER: "โอนเงิน",
  CHEQUE: "เช็ค",
  CREDIT: "หักจากเครดิตลูกค้า",
  CREDIT_NOTE: "หักด้วยใบลดหนี้",
  DEBIT_NOTE: "เพิ่มยอดด้วยใบเพิ่มหนี้",
};

export type ArReceiptAllocation = {
  id: string;
  salesInvoiceId: string;
  invoiceNo: string;
  salesOrderNo?: string;
  amount: string;
  whtAmount: string;
  isActive: boolean;
};

/** อ้างอิงเอกสารที่เกี่ยวข้องกับใบรับชำระ */
export type ArReceiptRef = { id: string; no: string; status?: string };

export type ArReceipt = {
  id: string;
  receiptNo: string;
  receiptDate: string;
  customerId: string;
  customerCode?: string;
  customerName?: string;
  paymentMethod: string;
  /** PAYMENT = รับชำระตัด AR · DEPOSIT = เงินมัดจำ/รับล่วงหน้า */
  receiptType: "PAYMENT" | "DEPOSIT" | string;
  salesOrderId?: string | null;
  transactionRef?: string | null;
  receivedAmount: string;
  allocatedAmount: string;
  whtAmount: string;
  overpayAmount: string;
  status: string;
  remark?: string | null;
  createdByName?: string;
  cancelledByName?: string;
  cancelledAt?: string;
  cancelReason?: string | null;
  createdAt: string;
  allocations: ArReceiptAllocation[];
  /** เอกสารที่เกี่ยวข้อง (อ่านอย่างเดียว) — SO เป็นหลัก พร้อมใบเสนอราคา / DN / AR / ใบวางบิล */
  quotations: ArReceiptRef[];
  salesOrders: ArReceiptRef[];
  deliveryOrders: ArReceiptRef[];
  invoices: ArReceiptRef[];
  billingNotes: ArReceiptRef[];
  /** ใบลดหนี้ที่อนุมัติแล้ว / ใบเพิ่มหนี้ที่ยืนยันแล้ว ของ AR ที่ตัดยอด */
  creditNotes?: ArReceiptRef[];
  debitNotes?: ArReceiptRef[];
};

export type OutstandingArInvoice = {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate?: string | null;
  salesOrderNo?: string;
  totalAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  billingNoteNo?: string | null;
  /** อัตรา WHT (%) ของ AR นี้ — "0.00" = ไม่หัก */
  whtPercent?: string;
  /** ฐานภาษี (ก่อน VAT) ของยอดค้างปัจจุบัน */
  whtBaseAmount?: string;
  /** WHT ที่ระบบแนะนำสำหรับตัดยอดค้างทั้งก้อน */
  suggestedWhtAmount?: string;
};

export type PaymentHistoryRow = {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptDate: string;
  customerId: string;
  customerName?: string;
  salesInvoiceId: string;
  invoiceNo: string;
  paymentMethod: string;
  transactionRef?: string | null;
  amount: string;
  whtAmount: string;
  status: string;
};

export type ArReceiptQuery = {
  keyword?: string;
  status?: string;
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
};

export type CreateArReceiptBody = {
  customerId: string;
  receiptDate: string;
  paymentMethod: string;
  transactionRef?: string;
  /** บัญชีธนาคารบริษัทที่รับเงิน — ใช้ผูกบัญชีในสมุดรายวันรับ */
  companyBankAccountId?: string;
  receivedAmount: number;
  allocations: Array<{ salesInvoiceId: string; amount: number; whtAmount?: number }>;
  overpayToCredit?: boolean;
  /** เงินมัดจำ/รับล่วงหน้า — ไม่ตัด AR (allocations ว่าง) เก็บทั้งก้อนเป็นเครดิตลูกค้า */
  isDeposit?: boolean;
  salesOrderId?: string;
  remark?: string;
};

export type CreditLedgerRow = {
  id: string;
  entryType: string;
  /** บวก = เครดิตเข้า · ลบ = เครดิตออก */
  amount: string;
  refId?: string | null;
  refNo?: string | null;
  createdAt: string;
};

export const CREDIT_ENTRY_LABEL: Record<string, string> = {
  RECEIPT_OVERPAY: "รับเกินจากใบรับชำระ",
  RECEIPT_CANCEL: "ยกเลิกใบรับชำระ",
  DEPOSIT: "เงินมัดจำ/รับล่วงหน้า",
  CREDIT_APPLY: "ใช้เครดิตหัก AR",
  CREDIT_APPLY_CANCEL: "ยกเลิกการใช้เครดิต",
  ADVANCE_APPLY: "หักเงินล่วงหน้าในใบแจ้งหนี้",
  ADVANCE_APPLY_CANCEL: "ยกเลิกการหักเงินล่วงหน้า",
  REFUND: "คืนเงินลูกค้า",
  REFUND_CANCEL: "ยกเลิกใบคืนเงิน",
};

export type DepositStatus = {
  salesOrderId: string;
  termType: string;
  requiredPercent: number;
  requiredAmount: string;
  receivedAmount: string;
  /** มัดจำของ SO นี้ที่หักกับ AR ของ SO นี้แล้ว */
  appliedAmount?: string;
  /** มัดจำของ SO นี้ที่ยังไม่ได้หัก (รับแล้ว − หักแล้ว) */
  availableAmount?: string;
  /** เครดิตที่ใช้จากปุ่มใช้เครดิตได้จริง (ไม่รวมเงินล่วงหน้าที่จองทุกใบสั่งขาย) */
  usableCreditAmount?: string;
  status: "NOT_REQUIRED" | "PENDING" | "PARTIAL" | "COMPLETE" | string;
};

export type ArRefund = {
  id: string;
  refundNo: string;
  refundDate: string;
  customerId: string;
  customerName?: string;
  amount: string;
  paymentMethod: string;
  transactionRef?: string | null;
  status: string;
  remark?: string | null;
  cancelReason?: string | null;
  createdAt: string;
};

export type CreateArRefundBody = {
  customerId: string;
  refundDate: string;
  paymentMethod: string;
  amount: number;
  transactionRef?: string;
  /** บัญชีธนาคารบริษัทที่จ่ายคืน */
  companyBankAccountId?: string;
  remark?: string;
};

export type ApplyCreditBody = {
  customerId: string;
  salesInvoiceId: string;
  amount: number;
  remark?: string;
};

type Api<T> = { success: boolean; message: string; data: T };
type Paged<T> = { items: T[]; total: number; page: number; limit: number };

export type ArReceiptApiResponse = Api<ArReceipt>;
export type ArReceiptListApiResponse = Api<Paged<ArReceipt>>;
export type OutstandingArInvoicesApiResponse = Api<OutstandingArInvoice[]>;
export type CreditLedgerApiResponse = Api<CreditLedgerRow[]>;
export type DepositStatusApiResponse = Api<DepositStatus>;
export type ArRefundApiResponse = Api<ArRefund>;
export type ArRefundListApiResponse = Api<Paged<ArRefund>>;
export type CreditApplicationApiResponse = Api<{ id: string; status: string; amount: string }>;
export type CustomerCreditApiResponse = Api<{ customerId: string; balance: string }>;
export type PaymentHistoryApiResponse = Api<Paged<PaymentHistoryRow>>;

export type SalesOrderFinancialStatus = "NOT_BILLED" | "BILLED" | "PARTIALLY_PAID" | "PAID";

export const SO_FINANCIAL_STATUS_LABEL: Record<string, string> = {
  NOT_BILLED: "ยังไม่ตั้งหนี้",
  BILLED: "ตั้งหนี้แล้ว รอรับชำระ",
  PARTIALLY_PAID: "รับชำระบางส่วน",
  PAID: "รับชำระครบ",
};

export const SO_FINANCIAL_STATUS_COLOR: Record<string, string> = {
  NOT_BILLED: "default",
  BILLED: "blue",
  PARTIALLY_PAID: "orange",
  PAID: "green",
};

export type SalesOrderFinance = {
  salesOrderId: string;
  status: string;
  deliveryStatus: string | null;
  financialStatus: SalesOrderFinancialStatus | string;
  billedAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  depositReceived: string;
  /** ส่งครบ + ตั้งหนี้ครบ + รับครบ + ไม่มีเอกสารค้าง */
  canClose: boolean;
  /** เหตุผลที่ยังปิด SO ไม่ได้ */
  blockers: string[];
  deposit: DepositStatus;
};

export type SalesOrderFinanceApiResponse = { success: boolean; message: string; data: SalesOrderFinance };

/** SO ที่รอรับเงิน (หน้า /finance/receivables/customers) — ตรงกับ backend GET /api/ar-receipts/awaiting-orders */
export const AWAITING_PAY_STATUS_LABEL: Record<string, string> = {
  AWAITING_DEPOSIT: "รอมัดจำ",
  NOT_BILLED: "ยังไม่ตั้ง AR",
  AWAITING_PAYMENT: "รอรับเงิน",
  PARTIALLY_PAID: "รับเงินบางส่วน",
};

export const AWAITING_PAY_STATUS_COLOR: Record<string, string> = {
  AWAITING_DEPOSIT: "orange",
  NOT_BILLED: "default",
  AWAITING_PAYMENT: "blue",
  PARTIALLY_PAID: "gold",
};

export type AwaitingOrder = {
  salesOrderId: string;
  soNo: string;
  soDate: string;
  customerId: string;
  customerCode?: string;
  customerName?: string;
  termCode?: string;
  termName?: string;
  termType: string;
  /** RECEIPT = ล่วงหน้า/มัดจำบางส่วน → รับเงินล่วงหน้าหรือรับชำระเมื่อตั้ง AR แล้ว · AR = เมื่อรับสินค้า/เครดิต → ใบตั้งลูกหนี้ */
  targetPage: "RECEIPT" | "AR";
  /** PENDING = มี DN ส่งแล้วที่ยังไม่ตั้ง AR (ไปหน้ารอตั้งลูกหนี้) · LIST = ไปรายการ AR */
  arTarget: "PENDING" | "LIST";
  deliveryStatus?: string;
  /** ยอดที่ใช้วัดคงค้าง: ยอดรวม SO หรือยอด AR (เมื่อส่งครบและตั้งหนี้ครบแล้ว) */
  totalAmount: string;
  receivedAmount: string;
  outstandingAmount: string;
  depositRequiredAmount?: string;
  paymentDueDate?: string;
  isOverdue: boolean;
  payStatus: string;
};

export type AwaitingOrdersQuery = {
  keyword?: string;
  customerId?: string;
  termGroup?: "PREPAY" | "ON_DELIVERY_OR_CREDIT";
  payStatus?: string;
  deliveryStatus?: string;
  overdueOnly?: boolean;
  page?: number;
  limit?: number;
};

export type AwaitingOrdersData = {
  items: AwaitingOrder[];
  total: number;
  page: number;
  limit: number;
  summary: { count: number; outstandingTotal: string };
};

export type AwaitingOrdersApiResponse = { data: AwaitingOrdersData };
