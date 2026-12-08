"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import CopyDocNo from "@/components/common/CopyDocNo";
import { useT } from "@/lib/i18n/useT";
import {
  resolveListFlowBadge,
  type ListFlowSource,
} from "./procurementFlow";
import styles from "./ProcurementFlow.module.css";

type Props = {
  source: ListFlowSource;
};

const TONE_CLASS = {
  active: styles.toneActive,
  done: styles.toneDone,
  error: styles.toneError,
  wait: styles.toneWait,
  rejected: styles.toneRejected,
} as const;

export default function ProcurementFlowBadge({ source }: Props) {
  const t = useT();
  const { label, tone, href } = resolveListFlowBadge(source);
  const className = `${styles.badge} ${TONE_CLASS[tone]}${
    href ? ` ${styles.badgeLink}` : ""
  }`;

  if (href) {
    return (
      <Link
        href={href}
        className={className}
        title={t("ไปสร้างใบสั่งซื้อ")}
        onClick={(e) => e.stopPropagation()}
      >
        <span className={styles.badgeDot} aria-hidden />
        {label}
      </Link>
    );
  }

  return (
    <span className={className}>
      <span className={styles.badgeDot} aria-hidden />
      {label}
    </span>
  );
}

export function DocNoWithFlowBadge({
  no,
  source,
  copyValue,
}: {
  no: ReactNode;
  source: ListFlowSource;
  /** เลขที่เอกสารสำหรับปุ่มคัดลอก */
  copyValue?: string | null;
}) {
  return (
    <div className={styles.cellWithBadge}>
      {copyValue ? <CopyDocNo value={copyValue}>{no}</CopyDocNo> : no}
      <ProcurementFlowBadge source={source} />
    </div>
  );
}
