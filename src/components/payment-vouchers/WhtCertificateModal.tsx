"use client";

import { formatErpDate } from "@/lib/datetime/erp-timezone";
import { AutoComplete, Descriptions, Form, Modal, Select, Typography } from "antd";

import { useIssueWhtMutation } from "@/hooks/payment-vouchers/usePaymentVouchers";
import {
  WHT_INCOME_TYPE_OPTIONS,
  WHT_TAX_FORM_LABEL,
  type PaymentRecordDetail,
  type WhtCertificate,
} from "@/types/payment-vouchers";
import type { WhtCertificatePdfData } from "@/utils/generateWhtCertificatePdf";
import { useT } from "@/lib/i18n/useT";
import { fmtMoney } from "./paymentVoucherUtils";
import { WhtLinesTable } from "./VoucherSections";
import CopyDocNo from "@/components/common/CopyDocNo";

type FormValues = { taxForm: string; incomeType: string };

/** แปลงหนังสือรับรองที่เก็บใน DB เป็นข้อมูลสำหรับสร้าง PDF */
export function certToPdfData(cert: WhtCertificate, referenceText?: string): WhtCertificatePdfData {
  return {
    certNo: cert.certNo,
    taxForm: cert.taxForm,
    incomeType: cert.incomeType,
    paymentDate: cert.paymentDate,
    baseAmount: Number(cert.baseAmount),
    rate: Number(cert.rate),
    whtAmount: Number(cert.whtAmount),
    // หนังสือรับรองเก่าไม่มีรายการแยก → บรรทัดเดียวจากหัวเอกสาร
    lines: (cert.lines?.length
      ? cert.lines
      : [{ incomeType: cert.incomeType, baseAmount: cert.baseAmount, rate: cert.rate, whtAmount: cert.whtAmount }]
    ).map((l) => ({
      incomeType: l.incomeType,
      baseAmount: Number(l.baseAmount),
      rate: Number(l.rate),
      whtAmount: Number(l.whtAmount),
    })),
    issuedAt: cert.issuedAt,
    issuedByName: cert.issuedByName,
    payer: cert.payer,
    payee: cert.payee,
    referenceText,
  };
}

/**
 * ตรวจสอบข้อมูลภาษีก่อนออกหนังสือรับรองหัก ณ ที่จ่าย (ในหน้ารายละเอียดเดิม)
 * ยอด/ฐาน/อัตราอ้างอิง PV และวันที่จ่ายจริง แก้ไม่ได้ — ผู้ใช้เลือกแบบ ภ.ง.ด. และประเภทเงินได้
 */
export default function WhtCertificateModal({
  open,
  detail,
  onClose,
  onIssued,
}: {
  open: boolean;
  detail: PaymentRecordDetail;
  onClose: () => void;
  onIssued: (cert: WhtCertificate) => void;
}) {
  const t = useT();
  const [form] = Form.useForm<FormValues>();
  const issue = useIssueWhtMutation();
  const v = detail.voucherDetail.voucher;
  // ฐาน WHT ต้องเป็นก่อน VAT — ห้าม fallback เป็นยอด PV รวม (เคยทำให้หนังสือรับรองเพี้ยน)
  const storedBase = Number(detail.voucherDetail.whtBaseAmount);
  const rate = Number(detail.voucherDetail.whtRate);
  const whtAmt = Number(v.whtAmount);
  const derivedBase = whtAmt > 0 && rate > 0 ? Math.round((whtAmt / rate) * 10000) / 100 : 0;
  const base = storedBase > 0 ? detail.voucherDetail.whtBaseAmount : derivedBase;

  const submit = async () => {
    const vals = await form.validateFields();
    try {
      const res = await issue.mutateAsync({
        paymentId: detail.id,
        body: { taxForm: vals.taxForm, incomeType: vals.incomeType.trim() },
      });
      onIssued(res.data);
    } catch {
      // error แสดงโดย mutation แล้ว
    }
  };

  return (
    <Modal
      open={open}
      title={t("ออกหนังสือรับรองหัก ณ ที่จ่าย")}
      okText={t("ยืนยันและสร้างเอกสาร")}
      cancelText={t("ปิด")}
      width={680}
      confirmLoading={issue.isPending}
      onOk={() => void submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Descriptions bordered size="small" column={{ xs: 1, md: 2 }} style={{ marginBottom: 16 }}>
        <Descriptions.Item label={t("เลขที่รายการจ่าย")}><CopyDocNo value={detail.paymentNo}>{detail.paymentNo ?? "—"}</CopyDocNo></Descriptions.Item>
        <Descriptions.Item label={t("เลขที่ PV")}><CopyDocNo value={v.voucherNo}>{v.voucherNo}</CopyDocNo></Descriptions.Item>
        <Descriptions.Item label={t("ผู้ถูกหักภาษี (ผู้ขาย)")} span="filled">
          {detail.voucherDetail.supplier.nameTh}
          {detail.voucherDetail.supplier.taxId ? ` · ${t("เลขผู้เสียภาษี")} ${detail.voucherDetail.supplier.taxId}` : ` · ${t("ยังไม่มีเลขผู้เสียภาษีในข้อมูลผู้ขาย")}`}
        </Descriptions.Item>
        <Descriptions.Item label={t("ผู้จ่าย / ผู้หักภาษี")} span="filled">
          {t("ข้อมูลบริษัทในระบบ (บันทึกเป็นข้อมูลถาวรในเอกสาร ณ วันที่ออก)")}
        </Descriptions.Item>
        <Descriptions.Item label={t("วันที่จ่ายเงิน")}>{formatErpDate(detail.paymentDate)}</Descriptions.Item>
        <Descriptions.Item label={t("ฐานภาษี")}>{fmtMoney(base)}</Descriptions.Item>
        <Descriptions.Item label={t("อัตราภาษี")}>
          {new Set((detail.voucherDetail.whtLines ?? []).map((l) => Number(l.rate))).size > 1
            ? t("หลายอัตรา")
            : `${Number(detail.voucherDetail.whtRate)}%`}
        </Descriptions.Item>
        <Descriptions.Item label={t("ภาษีที่หัก ณ ที่จ่าย")}>
          <Typography.Text strong>{fmtMoney(v.whtAmount)}</Typography.Text>
        </Descriptions.Item>
      </Descriptions>
      {(detail.voucherDetail.whtLines?.length ?? 0) > 1 ? (
        <WhtLinesTable lines={detail.voucherDetail.whtLines ?? []} total={v.whtAmount} />
      ) : null}
      <Form form={form} layout="vertical" initialValues={{ taxForm: "PND53" }}>
        <Form.Item name="taxForm" label={t("แบบยื่นภาษี")} rules={[{ required: true, message: t("เลือกแบบยื่น") }]}>
          <Select options={Object.entries(WHT_TAX_FORM_LABEL).map(([value, label]) => ({ value, label: t(label) }))} />
        </Form.Item>
        <Form.Item
          name="incomeType"
          label={t("ประเภทเงินได้ที่จ่าย")}
          extra={
            (detail.voucherDetail.whtLines?.length ?? 0) > 1
              ? t("ใช้เฉพาะรายการที่ต้นทางไม่ได้ระบุประเภทเงินได้ — รายการที่ระบุไว้แล้วใช้ตามต้นทาง")
              : undefined
          }
          rules={[{ required: true, min: 2, message: t("ระบุประเภทเงินได้") }]}>
          <AutoComplete
            options={WHT_INCOME_TYPE_OPTIONS.map((value) => ({ value }))}
            placeholder={t("เลือกหรือพิมพ์ประเภทเงินได้")}
            maxLength={255}
          />
        </Form.Item>
      </Form>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t("1 รายการจ่ายออกหนังสือรับรองได้ 1 ฉบับ — ออกแล้วไม่สามารถออกซ้ำ และยกเลิกรายการจ่ายไม่ได้")}
      </Typography.Text>
    </Modal>
  );
}
