"use client";

import { CopyOutlined } from "@ant-design/icons";
import { App, Tooltip } from "antd";
import type { CSSProperties, MouseEvent, ReactNode } from "react";

import { useT } from "@/lib/i18n/useT";

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

type Props = {
  /** เลขที่เอกสารที่จะคัดลอก — ว่าง/null = แสดง children เฉยๆ ไม่มีปุ่ม */
  value?: string | null;
  /** สิ่งที่แสดง (เช่น <Link>) — ไม่ส่ง = แสดง value */
  children?: ReactNode;
  style?: CSSProperties;
};

/** เลขที่เอกสาร + ปุ่มคัดลอก (ซ่อนตอนพิมพ์) */
export default function CopyDocNo({ value, children, style }: Props) {
  const t = useT();
  const { message } = App.useApp();
  const text = typeof value === "string" ? value.trim() : "";
  const shown = children ?? value;

  if (!text || text === "—") return <>{shown}</>;

  const onCopy = async (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (await writeClipboard(text)) {
      message.success(t("คัดลอกเลข {no} แล้ว", { no: text }));
    } else {
      message.error(t("คัดลอกไม่สำเร็จ"));
    }
  };

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, ...style }}>
      {shown}
      <Tooltip title={t("คัดลอกเลขที่เอกสาร")}>
        <button
          type="button"
          className="no-print"
          aria-label={t("คัดลอกเลขที่เอกสาร")}
          onClick={onCopy}
          style={{
            border: 0,
            background: "transparent",
            padding: 2,
            cursor: "pointer",
            color: "inherit",
            opacity: 0.55,
            fontSize: "0.75em",
            lineHeight: 1,
          }}
        >
          <CopyOutlined />
        </button>
      </Tooltip>
    </span>
  );
}
