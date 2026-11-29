"use client";

import { useState } from "react";
import Image from "next/image";
import { App, Button, Input } from "antd";
import {
  ArrowRightOutlined,
  AuditOutlined,
  BookOutlined,
  CustomerServiceOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  ShoppingCartOutlined,
  UserOutlined,
  WalletOutlined,
} from "@ant-design/icons";

import LanguageFlag from "@/components/common/LanguageFlag";
import { useLoginMutation } from "@/hooks/auth/useLoginMutation";
import { setLanguage, useLanguage, type Language } from "@/lib/i18n/language";
import { useT } from "@/lib/i18n/useT";
import styles from "./LoginPage.module.css";

/** โมดูลหลักที่แสดงฝั่งแบรนด์ — เป็นคำอธิบายระบบ ไม่ใช่ตัวเลขจริง */
const MODULES = [
  { icon: <ShoppingCartOutlined />, label: "จัดซื้อและรับซื้อยาง" },
  { icon: <DatabaseOutlined />, label: "คลังสินค้าและ Lot" },
  { icon: <ExperimentOutlined />, label: "การผลิต Pyrolysis" },
  { icon: <WalletOutlined />, label: "การเงินและบัญชี" },
];

/** สิ่งที่ระบบมีจริง: Permission Matrix, E-Signature, Audit log */
const TRUST = ["สิทธิ์ตามบทบาท", "ลายเซ็นอิเล็กทรอนิกส์", "บันทึกการใช้งานทุกครั้ง"];

export default function LoginPage() {
  const { message } = App.useApp();
  const t = useT();
  const language = useLanguage();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const loginMutation = useLoginMutation();

  const handleLogin = (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault();

    if (!username.trim()) {
      message.warning(t("กรุณากรอกชื่อผู้ใช้งาน"));
      return;
    }

    if (!password.trim()) {
      message.warning(t("กรุณากรอกรหัสผ่าน"));
      return;
    }

    loginMutation.mutate({
      username: username.trim(),
      password,
    });
  };

  return (
    <main className={styles.page}>
      {/* ---------- ฝั่งแบรนด์ (พื้นเข้ม) ---------- */}
      <aside className={styles.brandPanel}>
        <div className={styles.aurora} aria-hidden="true" />
        <div className={styles.grain} aria-hidden="true" />
        {/* ตราสัญลักษณ์ขนาดใหญ่จาง ๆ เป็นลายน้ำ */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.png" alt="" aria-hidden="true" className={styles.watermark} />

        <div className={styles.brandTop}>
          <Brand />
        </div>

        <div className={styles.brandBody}>
          <span className={styles.kicker}>
            <span className={styles.kickerLine} />
            Enterprise Resource Planning
          </span>

          <h1 className={styles.headline}>
            {t("ระบบจัดการคลังสินค้า สำหรับ Pyro Carbon Technology")}
          </h1>
          <p className={styles.lead}>
            {t("เข้าสู่ระบบเพื่อจัดการใบขอซื้อ ตรวจสอบเอกสารอนุมัติ และติดตามข้อมูลสินค้าคงคลังได้จากศูนย์กลางเดียว")}
          </p>

          <ul className={styles.moduleList}>
            {MODULES.map((item) => (
              <li key={item.label} className={styles.moduleItem}>
                <span className={styles.moduleIcon}>{item.icon}</span>
                <span>{t(item.label)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.brandFoot}>
          <SafetyCertificateOutlined className={styles.trustIcon} />
          {TRUST.map((item, index) => (
            <span key={item} className={styles.trustItem}>
              {index > 0 ? <i className={styles.trustDot} aria-hidden="true" /> : null}
              {t(item)}
            </span>
          ))}
        </div>
      </aside>

      {/* ---------- ฝั่งฟอร์ม ---------- */}
      <section className={styles.formPanel}>
        <div className={styles.langSwitch} role="group" aria-label={t("ภาษา")}>
          {(["th", "en"] as Language[]).map((code) => (
            <button
              key={code}
              type="button"
              className={`${styles.langOption} ${language === code ? styles.langOptionActive : ""}`}
              aria-pressed={language === code}
              onClick={() => setLanguage(code)}
            >
              <LanguageFlag language={code} size={16} ring={false} />
              <span>{code === "th" ? "ไทย" : "EN"}</span>
            </button>
          ))}
        </div>

        <div className={styles.formWrap}>
          <div className={styles.mobileBrand}>
            <Brand isMobile />
          </div>

          <span className={styles.secureTag}>
            <LockOutlined />
            Secure Login
          </span>

          <h2 className={styles.title}>{t("ยินดีต้อนรับกลับ")}</h2>
          <p className={styles.subtitle}>
            {t("กรุณากรอกบัญชีผู้ใช้งานเพื่อเข้าสู่ระบบ Inventory Management")}
          </p>

          <form onSubmit={handleLogin} className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="login-username">
                {t("ชื่อผู้ใช้งาน")}
              </label>
              <Input
                id="login-username"
                size="large"
                prefix={<UserOutlined />}
                placeholder={t("กรอกชื่อผู้ใช้งาน")}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loginMutation.isPending}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="login-password">
                {t("รหัสผ่าน")}
              </label>
              <Input.Password
                id="login-password"
                size="large"
                prefix={<LockOutlined />}
                placeholder={t("กรอกรหัสผ่าน")}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loginMutation.isPending}
              />
            </div>

            <Button
              type="primary"
              size="large"
              htmlType="submit"
              className={styles.submit}
              block
              loading={loginMutation.isPending}
            >
              <span>{t("เข้าสู่ระบบ")}</span>
              {!loginMutation.isPending ? <ArrowRightOutlined className={styles.submitArrow} /> : null}
            </Button>
          </form>

          <div className={styles.helpRow}>
            <button type="button" className={styles.helpLink}>
              <CustomerServiceOutlined />
              {t("ติดต่อผู้ดูแลระบบ")}
            </button>
            <span className={styles.helpDivider} aria-hidden="true" />
            <button type="button" className={styles.helpLink}>
              <BookOutlined />
              {t("คู่มือการใช้งาน")}
            </button>
          </div>
        </div>

        <footer className={styles.footer}>
          <span>© 2026 Pyro Carbon Technology Co., Ltd.</span>
          <a href="#">
            <AuditOutlined /> Privacy & Terms
          </a>
        </footer>
      </section>
    </main>
  );
}

/** พื้นเข้มฝั่งแบรนด์ใช้เวอร์ชันตัวอักษรสีอ่อน · พื้นสว่าง (มือถือ) ใช้เวอร์ชันปกติ */
const COMPANY_LOGO_URL = "/pyrocarbon-logo-horizontal.png";
const COMPANY_LOGO_LIGHT_URL = "/pyrocarbon-logo-horizontal-light.png";

function Brand({ isMobile = false }: { isMobile?: boolean }) {
  return (
    <div className={styles.brand}>
      {/*
        width/height = ขนาดจริงของไฟล์ (700×147) ให้เบราว์เซอร์จองพื้นที่ตามอัตราส่วนก่อนรูปโหลด (กัน CLS)
        ขนาดที่แสดงจริงคุมด้วย CSS · priority เพราะโลโก้อยู่ครึ่งบนของจอ
      */}
      <Image
        src={isMobile ? COMPANY_LOGO_URL : COMPANY_LOGO_LIGHT_URL}
        alt="Pyro Carbon Technology Co., Ltd."
        className={isMobile ? styles.logoMobile : styles.logo}
        width={700}
        height={147}
        priority
      />
    </div>
  );
}
