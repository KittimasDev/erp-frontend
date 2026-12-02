export type TabularPdfColumn = {
  header: string;
  /** index ของช่องใน rows — หลายช่องรวมเป็นช่องเดียว เช่น [รหัส, ชื่อ] → "RM-001 ยางรถยนต์" (รหัสตัวหนา) */
  cells: number[];
  /** px บนกระดาษกว้าง 794 (พื้นที่ตาราง 746) */
  width: number;
  align?: "left" | "center" | "right";
  /** ตัวเลข: ชิดขวา, ไม่ตัดบรรทัด, tabular-nums, ค่าลบสีแดง */
  numeric?: boolean;
};

/**
 * ชนิดคอลัมน์สำหรับ Excel — ไม่ส่ง = ข้อความทั้งหมดเหมือนเดิม
 * money/number: แปลงข้อความ "1,234.50" เป็นตัวเลขจริง + numFmt ชิดขวา (รวมยอดใน Excel ได้)
 * date: แปลงข้อความ DD/MM/YYYY (พ.ศ. หรือ ค.ศ.) เป็นค่าวันที่จริง แสดง dd/mm/yyyy จัดกลาง
 *   — เรียง/กรอง/คำนวณใน Excel ได้ · center: จัดกลาง
 */
export type TabularExcelColumn = {
  type: "text" | "date" | "money" | "number" | "center";
  /** ตัดบรรทัดเมื่อข้อความยาวเกินความกว้าง (ค่าเริ่มต้น: ตัดเฉพาะคอลัมน์ข้อความ) */
  wrap?: boolean;
};

export type TabularReport = {
  title: string;
  /** บรรทัดรองใต้ชื่อรายงาน เช่น ชื่อภาษาอังกฤษ — PDF/Excel */
  subtitle?: string;
  filename: string;
  /** บรรทัดหัวรายงานใต้ชื่อ เช่น วันที่รายงาน / วันที่ออกรายงาน */
  meta?: string[];
  headers: string[];
  rows: string[][];
  /** index ของแถวสรุปใน `rows` — Excel/PDF ทำตัวหนา */
  groupRows?: number[];
  /** แถวหัวกลุ่มย่อยใต้แถวสรุป (เช่น SO ใต้ลูกค้า) — ตัวหนา พื้นอ่อนกว่าแถวสรุป */
  subGroupRows?: number[];
  /** คอลัมน์เฉพาะ PDF — ไม่ส่ง = ใช้ headers กว้างเท่ากัน */
  pdfColumns?: TabularPdfColumn[];
  /** แนวกระดาษ PDF — ค่าเริ่มต้นแนวตั้ง (794×1123, ตาราง 746px) · แนวนอน 1123×794, ตาราง 1075px */
  pdfOrientation?: "portrait" | "landscape";
  /** true = บังคับไม่ตัดบรรทัดในตาราง PDF และเพิ่มระยะห่างช่อง */
  pdfNoWrap?: boolean;
  /** ชนิดคอลัมน์ Excel ตามลำดับ headers */
  excelColumns?: TabularExcelColumn[];
  /** true = PDF แสดง meta เป็นข้อความธรรมดา "ชื่อ : ค่า" (ไม่ใช้ป้าย/Badge) */
  plainMeta?: boolean;
  /** plainMeta: รายการฝั่งขวา (แยกเป็นสองคอลัมน์มีเส้นกั้นแนวตั้ง) — ไม่ส่ง = คอลัมน์เดียว */
  metaRight?: string[];
  /**
   * PDF: แถวหัวกลุ่มแบบแถบสี — ป้ายกลุ่ม (รวมจาก labelCells) กินหลายคอลัมน์ก่อนช่องตัวเลข
   * expandable = แถวหัวกลุ่มที่มีลูกศร (ยุบอยู่ → ">" และไม่พิมพ์แถวรายละเอียดของกลุ่มนั้น)
   * ใช้เฉพาะ PDF — Excel/CSV ยังได้ครบทุกแถว
   */
  pdfGroup?: {
    labelCells: number[];
    expandable?: number[];
    collapsed?: number[];
  };
  /** หมายเหตุท้ายรายงาน — PDF วางด้านล่างสุดของกระดาษ · Excel/CSV ต่อท้ายตาราง */
  notes?: string[];
};

function csvCell(value: string) {
  if (/[",\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadCsv(report: TabularReport) {
  const allMeta = [...(report.meta ?? []), ...(report.metaRight ?? [])];
  const metaLines = allMeta.length
    ? [
        csvCell(report.title),
        ...(report.subtitle ? [csvCell(report.subtitle)] : []),
        ...allMeta.map(csvCell),
        "",
      ]
    : [];
  const lines = [
    ...metaLines,
    report.headers.map(csvCell).join(","),
    ...report.rows.map((row) => row.map(csvCell).join(",")),
    ...(report.notes?.length
      ? ["", csvCell("หมายเหตุ"), ...report.notes.map(csvCell)]
      : []),
  ];
  downloadBlob(
    `${report.filename}.csv`,
    new Blob([`\uFEFF${lines.join("\n")}`], {
      type: "text/csv;charset=utf-8",
    }),
  );
}

/** สระบน/ล่าง วรรณยุกต์ไทย — ไม่กินความกว้างตัวอักษร */
const THAI_COMBINING = /[ัิ-ฺ็-๎]/g;
/** ความกว้างคอลัมน์ Excel (หน่วยตัวอักษร) — ต่ำสุด/เพดาน ก่อนตัดบรรทัด */
const EXCEL_MIN_WIDTH = 8;
const EXCEL_MAX_WIDTH = 48;
const HEADER_FILL = "FFE3EFCB";
const GROUP_FILL = "FFF3F7EA";
const BORDER_COLOR = "FFD9DEE5";

function displayLength(value: string) {
  // บรรทัดยาวสุดในเซลล์ · อักษรไทยกว้างกว่าละตินนิดหน่อยในฟอนต์ Excel ทั่วไป
  return Math.max(
    0,
    ...value.split("\n").map((line) => {
      const base = line.replace(THAI_COMBINING, "");
      const thai = (base.match(/[฀-๿]/g) ?? []).length;
      return base.length + thai * 0.15;
    }),
  );
}

/** "21/11/2569" หรือ "21/11/2026" → Date (UTC เที่ยงคืน ไม่ให้ timezone เลื่อนวัน) · ปี > 2400 ถือเป็น พ.ศ. */
function toExcelDate(value: string): Date | null {
  const m = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (year > 2400) year -= 543;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCDate() === day && date.getUTCMonth() === month - 1 ? date : null;
}

function toNumber(value: string): number | null {
  const cleaned = value.replace(/,/g, "").trim();
  if (cleaned === "" || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

/**
 * Excel ที่เปิดแล้วอ่านได้ทันที:
 * หัวตารางตัวหนา + พื้นสี + เส้นขอบ, ตรึงแถวหัว, ความกว้างคอลัมน์คิดจากหัว + ข้อมูลจริง
 * (เกินเพดาน → ตัดบรรทัด) · ชนิดคอลัมน์ (`excelColumns`) แปลงเงินเป็นตัวเลขจริง
 */
async function downloadExcel(report: TabularReport) {
  const exceljs = await import("exceljs");
  const workbook = new exceljs.Workbook();
  const sheet = workbook.addWorksheet(report.title.slice(0, 31));
  const columnCount = Math.max(report.headers.length, 1);
  const types = report.excelColumns;
  const thin = { style: "thin" as const, color: { argb: BORDER_COLOR } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };

  const addMergedLine = (text: string, font: Partial<import("exceljs").Font>) => {
    const row = sheet.addRow([text]);
    row.font = font;
    if (columnCount > 1) sheet.mergeCells(row.number, 1, row.number, columnCount);
    row.getCell(1).alignment = { vertical: "middle", wrapText: true };
    return row;
  };

  const allMeta = [...(report.meta ?? []), ...(report.metaRight ?? [])];
  if (allMeta.length || report.subtitle) {
    addMergedLine(report.title, { bold: true, size: 14 });
    if (report.subtitle) addMergedLine(report.subtitle, { bold: true, size: 10, color: { argb: "FF6B7280" } });
    for (const line of allMeta) {
      // บรรทัดยาว (เช่น สรุปยอดตามอายุหนี้) ให้สูงพอกับจำนวนบรรทัดที่ตัด
      const row = addMergedLine(line, { size: 10 });
      const widthHint = Math.max(columnCount * 14, 60);
      const lines = Math.ceil(displayLength(line) / widthHint);
      if (lines > 1) row.height = 15 * lines;
    }
    sheet.addRow([]);
  }

  const headerRow = sheet.addRow(report.headers);
  headerRow.height = 22;
  headerRow.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { bold: true, color: { argb: "FF1F2430" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = border;
  });
  sheet.views = [{ state: "frozen", ySplit: headerRow.number }];

  const groupRows = new Set(report.groupRows ?? []);
  const subGroupRows = new Set(report.subGroupRows ?? []);
  // พื้นสีแยกชั้นเฉพาะเมื่อมีกลุ่มย่อย หรือรายงานที่ระบุชนิดคอลัมน์ (แถวรวม)
  const groupFill = subGroupRows.size ? "FFEEF4E4" : types ? GROUP_FILL : null;
  report.rows.forEach((row, index) => {
    const values = row.map((value, col) => {
      const type = types?.[col]?.type;
      if (type === "money" || type === "number") return toNumber(value) ?? value;
      if (type === "date") return toExcelDate(value) ?? value;
      return value;
    });
    const added = sheet.addRow(values);
    const isGroup = groupRows.has(index) || subGroupRows.has(index);
    added.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const spec = types?.[colNumber - 1];
      if (isGroup) cell.font = { bold: true };
      if (groupFill && groupRows.has(index)) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: groupFill } };
      }
      if (spec) {
        cell.border = border;
        const wrap = spec.wrap ?? spec.type === "text";
        if (spec.type === "money") cell.numFmt = "#,##0.00";
        if (spec.type === "number") cell.numFmt = "#,##0";
        if (spec.type === "date") cell.numFmt = "dd/mm/yyyy";
        cell.alignment = {
          vertical: "top",
          wrapText: wrap,
          horizontal:
            spec.type === "money" || spec.type === "number"
              ? "right"
              : spec.type === "date" || spec.type === "center"
                ? "center"
                : "left",
        };
      } else {
        cell.alignment = { vertical: "top", wrapText: true };
      }
    });
  });

  if (report.notes?.length) {
    sheet.addRow([]);
    addMergedLine("หมายเหตุ", { bold: true, size: 10 });
    for (const note of report.notes) {
      const row = addMergedLine(note, { size: 10 });
      const lines = Math.ceil(displayLength(note) / Math.max(columnCount * 14, 60));
      if (lines > 1) row.height = 15 * lines;
    }
  }

  // ความกว้าง = ข้อความยาวสุดของหัว/ข้อมูลจริง (+ระยะขอบ) ไม่ต่ำ/ไม่เกินเพดาน — เกินเพดานตัดบรรทัด
  for (let col = 0; col < columnCount; col += 1) {
    const type = types?.[col]?.type;
    // หัวคอลัมน์ตัดบรรทัดได้ จึงนับคำยาวสุดของหัวแทนทั้งประโยค
    const headerWords = (report.headers[col] ?? "").split(/\s+/);
    let longest = Math.max(...headerWords.map(displayLength), displayLength(report.headers[col] ?? "") * 0.6);
    for (const row of report.rows) {
      const raw = row[col] ?? "";
      const text =
        type === "money"
          ? (toNumber(raw) ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })
          : type === "date" && raw
            ? "dd/mm/yyyy"
            : raw;
      longest = Math.max(longest, displayLength(text));
    }
    sheet.getColumn(col + 1).width = Math.min(
      EXCEL_MAX_WIDTH,
      Math.max(EXCEL_MIN_WIDTH, Math.ceil(longest + 3)),
    );
  }

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    `${report.filename}.xlsx`,
    new Blob([buffer as BlobPart], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
}

async function downloadPdf(report: TabularReport) {
  const { openTabularReportPdf } = await import("@/utils/tabularReportPdf");
  await openTabularReportPdf(report);
}

export async function downloadTabularReport(
  format: "csv" | "xlsx" | "pdf",
  report: TabularReport,
) {
  if (format === "csv") {
    downloadCsv(report);
    return;
  }
  if (format === "xlsx") {
    await downloadExcel(report);
    return;
  }
  await downloadPdf(report);
}
