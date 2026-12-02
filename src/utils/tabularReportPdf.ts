import dayjs from "dayjs";

import type { TabularPdfColumn, TabularReport } from "./downloadTabularReport";
import {
  companyBrandName,
  companyHeaderHtml,
  ensureCompanyInfo,
  escapeHtml,
  openMultiPagePdfFromHtml,
  PDF_PAGE_HEIGHT_PX,
} from "./pdf-common";

const PAGE_ID = "tabular-report-pdf";
const PORTRAIT_WIDTH = 794;
const PORTRAIT_HEIGHT = PDF_PAGE_HEIGHT_PX;
const PAD_TOP = 20;
const PAD_X = 24;
const PAD_BOTTOM = 14;
/** เผื่อหน้าละนิด กันฟอนต์ไทยตอนแคปภาพสูงกว่าตอนวัด — หน้าซ่อน overflow แถวที่เกินจะหายเงียบ */
const SAFETY_PX = 6;
/** ค่าลบจริงเท่านั้น — "–" (en dash) ที่ใช้แทนค่าว่างไม่นับ */
const NEGATIVE = /^-\d/;

function pageDimensions(orientation: "portrait" | "landscape" = "portrait") {
  const pageWidth = orientation === "landscape" ? PORTRAIT_HEIGHT : PORTRAIT_WIDTH;
  const pageHeight = orientation === "landscape" ? PORTRAIT_WIDTH : PORTRAIT_HEIGHT;
  return {
    pageWidth,
    pageHeight,
    tableWidth: pageWidth - PAD_X * 2,
  };
}

/**
 * จัดแถวลงหน้า: แถวไม่ถูกตัดข้ามหน้า และไม่ทิ้งแถวหัวกลุ่มไว้ท้ายหน้าโดยแยกจากแถวในกลุ่มของมัน
 * (หัวกลุ่มซ้อนกัน เช่น ลูกค้า → SO ยกไปหน้าใหม่ด้วยกัน)
 * คืน [start, end) ต่อหน้า — ไม่มีแถวเลยได้ 1 หน้าว่าง
 */
export function paginateRows(
  rowHeights: number[],
  groupRows: Set<number>,
  firstBudget: number,
  nextBudget: number,
  subGroupRows: Set<number> = new Set(),
): Array<[number, number]> {
  // ชั้นของแถว: สรุป 1 → กลุ่มย่อย 2 → รายละเอียด 3 · แถวที่ชั้นน้อยกว่าแถวถัดไปคือหัวของแถวนั้น
  const level = (index: number) =>
    groupRows.has(index) ? 1 : subGroupRows.has(index) ? 2 : 3;
  const pages: Array<[number, number]> = [];
  let start = 0;
  while (start < rowHeights.length) {
    const budget = pages.length === 0 ? firstBudget : nextBudget;
    let end = start;
    let used = 0;
    // หน้าละอย่างน้อย 1 แถว แม้แถวเดียวจะสูงเกินงบ ไม่งั้นวนไม่จบ
    while (
      end < rowHeights.length &&
      (end === start || used + rowHeights[end] <= budget)
    ) {
      used += rowHeights[end];
      end += 1;
    }
    while (
      end < rowHeights.length &&
      end - start > 1 &&
      level(end - 1) < level(end)
    ) {
      end -= 1;
    }
    pages.push([start, end]);
    start = end;
  }
  return pages.length ? pages : [[0, 0]];
}

function resolveColumns(
  report: TabularReport,
  tableWidth: number,
): TabularPdfColumn[] {
  if (report.pdfColumns?.length) return report.pdfColumns;
  const width = Math.floor(tableWidth / Math.max(report.headers.length, 1));
  return report.headers.map((header, index) => ({
    header,
    cells: [index],
    width,
  }));
}

/** คอลัมน์ข้อความแรก (ไม่ใช่ลำดับ/ตัวเลข) — แถวรายละเอียดเยื้องที่คอลัมน์นี้ */
function leadColumnIndex(columns: TabularPdfColumn[]) {
  return columns.findIndex((col) => !col.numeric && col.align !== "center");
}

function cellHtml(
  row: string[],
  column: TabularPdfColumn,
  isLead: boolean,
  isFirst: boolean,
): string {
  const parts = column.cells
    .map((index) => row[index] ?? "")
    .filter((value) => value.trim() !== "");
  const classes: string[] = [];
  // แถบสีของหัวกลุ่มต้องเกาะขอบซ้ายจริงของแถว ไม่ใช่คอลัมน์ข้อความแรก
  // (รายงานที่มีคอลัมน์ "ลำดับ" นำหน้า แถบจะไปโผล่กลางแถว)
  if (isFirst) classes.push("first");
  if (isLead) classes.push("lead");
  if (column.align === "center") classes.push("c");
  if (column.align === "right") classes.push("r");

  let content: string;
  if (column.numeric) {
    const value = parts.join(" ");
    classes.push("num");
    if (NEGATIVE.test(value.trim())) classes.push("neg");
    content = escapeHtml(value);
  } else if (parts.length > 1) {
    const [code, ...rest] = parts;
    content = `<span class="code">${escapeHtml(code)}</span> ${escapeHtml(rest.join(" "))}`;
  } else {
    content = escapeHtml(parts[0] ?? "");
  }
  return `<td${classes.length ? ` class="${classes.join(" ")}"` : ""}>${content}</td>`;
}

function styles(pageWidth: number, pageHeight: number, tableWidth: number) {
  return `
    <style>
      .tr-page, .tr-page * { box-sizing: border-box; }
      .tr-page {
        width: ${pageWidth}px;
        height: ${pageHeight}px;
        padding: ${PAD_TOP}px ${PAD_X}px ${PAD_BOTTOM}px;
        background: #fff;
        color: #1f2430;
        font-family: "Sarabun", "Tahoma", "Segoe UI", sans-serif;
        font-size: 9.5px;
        line-height: 1.35;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .tr-page.tr-measure { height: auto; overflow: visible; }

      /* ───── หัวจดหมายบริษัท (หน้าแรก) ─────
         ใช้ companyHeaderHtml() ร่วมกับเอกสารใบอื่น แต่สไตล์เขียนเองเพราะ
         รายงานชุดนี้ไม่ได้โหลด basePdfStyles() (includeBaseStyles: false) */
      .tr-head { padding-bottom: 10px; }
      .header {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .logo-box {
        flex: 0 0 auto;
        height: 46px;
        display: flex;
        align-items: center;
      }
      .logo { height: 56px; width: auto; max-width: 96px; object-fit: contain; display: block; }
      .company { min-width: 0; }
      .company-name {
        font-size: 12.5px;
        font-weight: 600;
        color: #1f2430;
        line-height: 1.25;
      }
      .company-address {
        margin-top: 1px;
        font-size: 8.5px;
        color: #6b7280;
        line-height: 1.35;
      }
      .header-rule {
        margin-top: 8px;
        height: 2px;
        background: linear-gradient(90deg, #8ab933 0%, #d7e4bd 55%, #eef2e6 100%);
        border-radius: 2px;
      }

      /* ───── ชื่อรายงาน ───── */
      .tr-titlewrap { margin-top: 9px; }
      .tr-title {
        font-size: 15.5px;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: #1f2430;
      }
      /* ชื่อรายงานภาษาอังกฤษใต้ชื่อไทย (ใส่เฉพาะรายงานที่ส่ง subtitle) */
      .tr-subtitle {
        margin-top: 1px;
        font-size: 10px;
        font-weight: 500;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #6b7280;
      }
      .tr-metaline { margin-top: 3px; font-size: 12px; line-height: 1.5; }
      .tr-metagrid { margin-top: 6px; display: flex; align-items: stretch; }
      .tr-metagrid .tr-metacol { flex: 0 0 auto; min-width: 0; }
      .tr-metagrid .tr-metacol + .tr-metacol {
        flex: 1 1 0;
        margin-left: 28px;
        padding-left: 28px;
        border-left: 1.5px solid #c9ced6;
      }
      .tr-metagrid .tr-metaline { margin-top: 0; }
      .tr-metaline b { font-weight: 700; margin-right: 4px; }
      .tr-notes {
        flex: 0 0 auto;
        margin-top: 8px;
        padding-top: 6px;
        border-top: 1px solid #c9ced6;
        font-size: 9px;
        line-height: 1.5;
        color: #374151;
        display: block;
      }
      .tr-notes b { font-weight: 700; white-space: nowrap; }
      .tr-note { display: flex; gap: 6px; padding-left: 4px; }
      .tr-note span:first-child { flex: 0 0 auto; }
      .tr-meta {
        margin-top: 3px;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      /* เงื่อนไขรายงานเป็นป้ายแยกชิ้น อ่านง่ายกว่าประโยคยาวคั่นด้วยจุด */
      .tr-chip {
        /*
          ⚠️ padding บน/ล่าง **ไม่เท่ากันโดยตั้งใจ** (2px / 5px) — อย่า "แก้" ให้เท่ากัน

          PDF ชุดนี้เรนเดอร์ผ่าน html2canvas ซึ่งไม่ได้ใช้ layout ของเบราว์เซอร์วาด
          ข้อความ แต่คำนวณ baseline เองจาก font metrics · กับฟอนต์ไทยมันวางตัวอักษร
          ต่ำกว่าที่เบราว์เซอร์วาง และ align-items:center ของ flex ไม่ช่วยเลย
          เพราะ html2canvas ไม่ได้อ่านค่านั้น

          **ต้องจัดกลางที่ "ตัวอักษรหลัก" ไม่ใช่ขอบหมึกทั้งก้อน** — สระบน/วรรณยุกต์
          โด่งขึ้นไปสูงกว่าตัวหลักมาก ถ้าจัดกลางทั้งก้อนรวมสระ ตัวหลักจะดูต่ำทันที
          ซึ่งเป็นสิ่งที่ตาคนจับได้

          วัดจากภาพที่ html2canvas เรนเดอร์จริง ด้วยข้อความจริงของรายงาน 3 แบบ
          (scale 3 · ค่าเบี่ยง = ช่องว่างบน − ล่าง ของ "ตัวหลัก" เป็นพิกเซล
           แยกตัวหลักจากสระด้วยความหนาแน่นหมึกต่อแถว):
            padding 3/3 (เท่ากัน) → +9.67  ชิดล่างชัด ← ของเดิมที่ถูกร้องเรียน
            padding 2/4           → +3.67  ยังต่ำอยู่  ← รอบที่แล้วหยุดตรงนี้
            padding 1.5/4.5       → +1.67
            padding 2/5           →  0.67  ← ใช้ค่านี้ (≈0.2px จริง)
            padding 1/5           →  -2.33 เลยไปทางสูง
          ถ้าเปลี่ยนขนาดฟอนต์หรือ line-height ของป้ายนี้ ต้องวัดใหม่
        */
        display: inline-block;
        padding: 2px 8px 5px;
        border: 1px solid #e3e8da;
        border-radius: 999px;
        background: #f7faf1;
        color: #55606f;
        font-size: 8.5px;
        line-height: 1.1;
      }

      /* หน้าต่อ ๆ ไป — แถบบางพอให้รู้ว่าเอกสารอะไร ไม่กินที่ตาราง */
      .tr-head-next {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
        padding-bottom: 7px;
        border-bottom: 1.5px solid #8ab933;
        font-size: 10px;
        font-weight: 600;
        color: #39414f;
      }
      .tr-head-next .tr-cont { font-weight: 400; color: #8a9199; font-size: 9px; }

      .tr-body { flex: 1 1 auto; min-height: 0; }
      .tr-table {
        width: ${tableWidth}px;
        border-collapse: collapse;
        table-layout: fixed;
      }
      /* เส้นแนวนอนอย่างเดียว ไม่ตีกรอบทุกช่อง — ตารางเลขอ่านลื่นกว่าแบบตาราง grid */
      .tr-table th,
      .tr-table td {
        border: 0;
        border-bottom: 1px solid #edf0e8;
        padding: 4px 6px;
        text-align: left;
        vertical-align: top;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      .tr-table th {
        background: #f2f6e9;
        color: #44506a;
        font-weight: 600;
        font-size: 8.5px;
        letter-spacing: -0.01em;
        vertical-align: bottom;
        border-bottom: 1.5px solid #8ab933;
        /*
          หัวตารางต้องอยู่บรรทัดเดียวเสมอ — หัวที่ตัดสองบรรทัดดันแถวแรกให้สูงขึ้น
          และทำให้ความสูงหัวตารางไม่เท่ากันระหว่างหน้า
          padding แคบกว่าช่องข้อมูลเพื่อเผื่อที่ให้ตัวอักษร · ellipsis เป็นตาข่ายกันพลาด
          ถ้าวันหลังมีใครตั้งหัวยาวเกินความกว้างคอลัมน์ จะได้ไม่ล้นไปทับช่องข้างๆ
        */
        padding: 3px 4px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        overflow-wrap: normal;
        word-break: normal;
      }
      .tr-table th:first-child { border-top-left-radius: 5px; }
      .tr-table th:last-child { border-top-right-radius: 5px; }
      .tr-table .c { text-align: center; }
      .tr-table .r { text-align: right; }
      .tr-table td.num {
        text-align: right;
        white-space: nowrap;
        overflow-wrap: normal;
        word-break: normal;
        padding: 4px 6px;
        font-size: 9px;
        font-variant-numeric: tabular-nums;
      }

      /* แถวสลับสีอ่อนมาก — ช่วยกวาดสายตาตามแถวยาว ๆ โดยไม่ทำให้หน้าเลอะ */
      .tr-table tr.detail:nth-child(even) td { background: #fafbf7; }
      .tr-table tr.detail td { color: #55606f; }
      .tr-table tr.detail td.lead { padding-left: 18px; }
      .tr-table.nested tr.detail td.lead { padding-left: 26px; }
      .tr-table.nowrap th { padding: 5px 8px; }
      .tr-table.nowrap td {
        padding: 5px 8px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        overflow-wrap: normal;
        word-break: normal;
      }
      .tr-table.nowrap tr.detail td.lead { padding-left: 18px; }

      /* หัวกลุ่ม — ใช้แถบสีซ้ายแทนการถมพื้นทั้งแถว ดูเบากว่าและยังแยกกลุ่มชัด */
      .tr-table tr.group td {
        background: #eef4e4;
        color: #1f2430;
        font-weight: 600;
        border-top: 1px solid #c3d49b;
        border-bottom: 1px solid #c3d49b;
      }
      .tr-table tr.group td.first { box-shadow: inset 3px 0 0 #8ab933; }
      .tr-table tr.sub td {
        background: #f6f9f0;
        color: #39414f;
        font-weight: 600;
      }
      .tr-table tr.sub td.first { box-shadow: inset 2px 0 0 #c3d49b; }
      .tr-table tr.sub td.lead { padding-left: 13px; }

      /* หัวกลุ่มแบบแถบสี (pdfGroup) — ป้ายใหญ่ ตัวเลขหนา เว้นระยะด้านบนด้วยเส้นขาวหนา */
      .tr-table tr.card td {
        background: #eef4e4;
        border: 0;
        border-top: 8px solid #fff;
        font-size: 12px;
        font-weight: 700;
        padding: 6px 6px;
        vertical-align: middle;
        color: #1f2430;
      }
      .tr-table tr.card td.first { box-shadow: none; text-align: center; }
      .tr-table tr.card td.num { font-size: 10.5px; font-weight: 700; padding: 6px 4px; }
      .tr-table tr.card td.glabel { font-size: 12.5px; }
      .tr-chev {
        display: inline-block;
        width: 6px;
        height: 6px;
        border-right: 1.6px solid #1f2430;
        border-bottom: 1.6px solid #1f2430;
        transform: rotate(45deg);
        margin-top: -3px;
      }
      .tr-chev.right { transform: rotate(-45deg); margin-top: 0; }

      .tr-table td.neg,
      .tr-table tr.detail td.neg { color: #d4380d; }
      .tr-table .code { font-weight: 600; color: #1f2430; }
      .tr-table td.tr-empty {
        text-align: center;
        color: #9ca3af;
        padding: 26px 0;
      }

      .tr-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-top: 7px;
        padding-top: 6px;
        border-top: 1px solid #edf0e8;
        font-size: 8px;
        color: #8a9199;
      }
      .tr-foot .tr-foot-brand { font-weight: 600; color: #6b7280; }
      .tr-foot .tr-foot-page {
        color: #55606f;
        font-variant-numeric: tabular-nums;
      }
    </style>`;
}

type PageParts = {
  notesHtml: string;
  firstHead: string;
  nextHead: string;
  table: (bodyRows: string) => string;
  foot: (pageNo: number, total: number) => string;
  rows: string[];
};

function buildParts(report: TabularReport, tableWidth: number): PageParts {
  const columns = resolveColumns(report, tableWidth);
  const lead = leadColumnIndex(columns);
  const groupRows = new Set(report.groupRows ?? []);
  const subGroupRows = new Set(report.subGroupRows ?? []);
  const rowClass = (index: number) =>
    groupRows.has(index) ? "group" : subGroupRows.has(index) ? "sub" : "detail";
  const tableClasses = ["tr-table"];
  if (subGroupRows.size) tableClasses.push("nested");
  if (report.pdfNoWrap) tableClasses.push("nowrap");
  const tableClass = tableClasses.join(" ");
  const printedAt = dayjs().format("DD/MM/BBBB HH:mm");

  const colgroup = `<colgroup>${columns
    .map((col) => `<col style="width:${col.width}px">`)
    .join("")}</colgroup>`;
  const head = columns
    .map((col) => {
      const align = col.numeric ? "r" : col.align === "center" ? "c" : "";
      return `<th${align ? ` class="${align}"` : ""}>${escapeHtml(col.header)}</th>`;
    })
    .join("");
  const pg = report.pdfGroup;
  const firstNumeric = columns.findIndex((c) => c.numeric);
  const expandable = new Set(pg?.expandable ?? []);
  const collapsedRows = new Set(pg?.collapsed ?? []);
  const cardRow = (row: string[], index: number) => {
    const label = (pg?.labelCells ?? [])
      .map((i) => row[i] ?? "")
      .filter((v) => v.trim() !== "")
      .join(" ");
    const chev = expandable.has(index)
      ? `<span class="tr-chev${collapsedRows.has(index) ? " right" : ""}"></span>`
      : "";
    const span = Math.max(firstNumeric - 1, 1);
    const rest = columns
      .slice(firstNumeric)
      .map((col) => cellHtml(row, col, false, false))
      .join("");
    return `<tr class="group card"><td class="first">${chev}</td><td class="glabel" colspan="${span}">${escapeHtml(label)}</td>${rest}</tr>`;
  };
  const rows = report.rows.map((row, index) =>
    pg && groupRows.has(index) && firstNumeric > 1
      ? cardRow(row, index)
      : `<tr class="${rowClass(index)}">${columns
          .map((col, colIndex) =>
            cellHtml(row, col, colIndex === lead, colIndex === 0),
          )
          .join("")}</tr>`,
  );
  /* เงื่อนไขรายงานเป็นป้ายแยกชิ้น — เดิมต่อกันเป็นประโยคยาวคั่นด้วย " · " */
  const metaChips = (report.meta ?? [])
    .map((item) => `<span class="tr-chip">${escapeHtml(item)}</span>`)
    .join("");
  const brand = escapeHtml(companyBrandName() ?? "");
  const metaLine = (item: string) => {
      const at = item.indexOf(":");
      return at > 0
        ? `<div class="tr-metaline"><b>${escapeHtml(item.slice(0, at).trim())} :</b>${escapeHtml(item.slice(at + 1).trim())}</div>`
        : `<div class="tr-metaline">${escapeHtml(item)}</div>`;
  };
  const plainMeta = report.metaRight?.length
    ? `<div class="tr-metagrid"><div class="tr-metacol">${(report.meta ?? [])
        .map(metaLine)
        .join("")}</div><div class="tr-metacol">${report.metaRight
        .map(metaLine)
        .join("")}</div></div>`
    : (report.meta ?? []).map(metaLine).join("");
  const notesHtml = report.notes?.length
    ? `<div class="tr-notes"><b>หมายเหตุ :</b>${report.notes
        .map(
          (note, i) =>
            `<div class="tr-note"><span>${i + 1}.</span><span>${escapeHtml(note)}</span></div>`,
        )
        .join("")}</div>`
    : "";

  return {
    notesHtml,
    firstHead: `<div class="tr-head">${companyHeaderHtml()}<div class="tr-titlewrap"><div class="tr-title">${escapeHtml(
      report.title,
    )}</div>${
      report.subtitle ? `<div class="tr-subtitle">${escapeHtml(report.subtitle)}</div>` : ""
    }${
      report.plainMeta ? plainMeta : metaChips ? `<div class="tr-meta">${metaChips}</div>` : ""
    }</div></div>`,
    /*
      หน้าต่อไปไม่ซ้ำหัวจดหมายเต็ม ๆ — รายงานยาวหลายสิบหน้าจะเสียพื้นที่ตาราง
      ไปกับโลโก้ทุกหน้า เอาแค่ชื่อบริษัทกับชื่อรายงานพอให้รู้ว่าแผ่นนี้ของเอกสารไหน
    */
    nextHead: `<div class="tr-head tr-head-next"><span>${
      brand ? `${brand} · ` : ""
    }${escapeHtml(report.title)}</span><span class="tr-cont">(ต่อ)</span></div>`,
    table: (bodyRows) =>
      `<div class="tr-body"><table class="${tableClass}">${colgroup}<thead><tr>${head}</tr></thead><tbody>${
        bodyRows ||
        `<tr><td class="tr-empty" colspan="${columns.length}">ไม่มีข้อมูล</td></tr>`
      }</tbody></table></div>`,
    foot: (pageNo, total) =>
      `<div class="tr-foot"><span class="tr-foot-brand">${brand}</span><span>พิมพ์ ${escapeHtml(
        printedAt,
      )}</span><span class="tr-foot-page">หน้า ${pageNo} / ${total}</span></div>`,
    rows,
  };
}

/** วาดทุกแถวในหน้าซ่อนที่ไม่จำกัดความสูง แล้ววัดของจริงด้วยสไตล์เดียวกัน */
async function measure(
  parts: PageParts,
  pageWidth: number,
  pageHeight: number,
  tableWidth: number,
) {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = `${pageWidth}px`;
  host.innerHTML = `${styles(pageWidth, pageHeight, tableWidth)}<div class="tr-page tr-measure">${parts.firstHead}${parts.nextHead}${parts.table(
    parts.rows.join(""),
  )}${parts.notesHtml}${parts.foot(1, 1)}</div>`;
  document.body.appendChild(host);
  try {
    await document.fonts?.ready;
    const height = (selector: string) =>
      host.querySelector(selector)?.getBoundingClientRect().height ?? 0;
    const rowHeights = Array.from(
      host.querySelectorAll(".tr-table tbody tr"),
    ).map((tr) => tr.getBoundingClientRect().height);
    const content = pageHeight - PAD_TOP - PAD_BOTTOM - SAFETY_PX;
    const common = height(".tr-table thead") + height(".tr-foot");
    return {
      notesHeight: height(".tr-notes"),
      rowHeights: parts.rows.length ? rowHeights : [],
      firstBudget: content - common - height(".tr-head:not(.tr-head-next)"),
      nextBudget: content - common - height(".tr-head-next"),
    };
  } finally {
    document.body.removeChild(host);
  }
}

const TEXT_FONT_NAME = "Kanit";
let fontBase64Promise: Promise<string> | null = null;

function loadTextFontBase64(): Promise<string> {
  fontBase64Promise ??= fetch("/fonts/Kanit-Regular.ttf")
    .then((res) => {
      if (!res.ok) throw new Error("font load failed");
      return res.arrayBuffer();
    })
    .then((buf) => {
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(binary);
    })
    .catch((error) => {
      fontBase64Promise = null;
      throw error;
    });
  return fontBase64Promise;
}

/**
 * ชั้นข้อความล่องหน (render mode 3) วางทับภาพของแต่ละหน้า — หน้าตาไม่เปลี่ยน
 * แต่ค้นหา/คัดลอกข้อความได้ ตำแหน่งอ่านจากข้อความจริงใน DOM ที่เพิ่งวาดเป็นภาพ
 */
async function addInvisibleTextLayer(ctx: {
  pdf: import("jspdf").jsPDF;
  target: HTMLElement;
  pageWidthMm: number;
}) {
  const { pdf, target, pageWidthMm } = ctx;
  const base64 = await loadTextFontBase64();
  if (!pdf.getFontList()[TEXT_FONT_NAME]) {
    pdf.addFileToVFS("Kanit-Regular.ttf", base64);
    pdf.addFont("Kanit-Regular.ttf", TEXT_FONT_NAME, "normal");
  }
  pdf.setFont(TEXT_FONT_NAME, "normal");

  const box = target.getBoundingClientRect();
  const mmPerPx = pageWidthMm / box.width;
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    range.selectNodeContents(node);
    const rect = range.getClientRects()[0];
    if (!rect || rect.width === 0) continue;
    pdf.setFontSize(rect.height * mmPerPx * 2.83465 * 0.8);
    pdf.text(text, (rect.left - box.left) * mmPerPx, (rect.top - box.top) * mmPerPx, {
      baseline: "top",
      renderingMode: "invisible",
    });
  }
}

/** ตัดแถวรายละเอียดของกลุ่มที่ยุบอยู่ออก แล้วเลื่อน index ของแถวกลุ่มให้ตรง */
function applyCollapsedGroups(report: TabularReport): TabularReport {
  const collapsed = new Set(report.pdfGroup?.collapsed ?? []);
  if (!report.pdfGroup || collapsed.size === 0) return report;
  const groupSet = new Set(report.groupRows ?? []);
  const rows: string[][] = [];
  const map = new Map<number, number>();
  let skipping = false;
  report.rows.forEach((row, index) => {
    if (groupSet.has(index)) skipping = collapsed.has(index);
    else if (skipping) return;
    map.set(index, rows.length);
    rows.push(row);
  });
  const remap = (list?: number[]) =>
    (list ?? []).filter((i) => map.has(i)).map((i) => map.get(i)!);
  return {
    ...report,
    rows,
    groupRows: remap(report.groupRows),
    subGroupRows: remap(report.subGroupRows),
    pdfGroup: {
      ...report.pdfGroup,
      expandable: remap(report.pdfGroup.expandable),
      collapsed: remap(report.pdfGroup.collapsed),
    },
  };
}

export async function openTabularReportPdf(rawReport: TabularReport) {
  const report = applyCollapsedGroups(rawReport);
  /*
    ต้องโหลดก่อนสร้าง HTML — companyHeaderHtml() อ่านจาก snapshot ที่ตัวนี้เติมให้
    ถ้าไม่เรียก หัวจดหมายจะว่างเปล่าแบบไม่มี error (เหมือน PDF ใบอื่นในระบบ)
  */
  await ensureCompanyInfo();

  const orientation = report.pdfOrientation ?? "portrait";
  const { pageWidth, pageHeight, tableWidth } = pageDimensions(orientation);
  const parts = buildParts(report, tableWidth);
  const { rowHeights, firstBudget, nextBudget, notesHeight } = await measure(
    parts,
    pageWidth,
    pageHeight,
    tableWidth,
  );
  const pages = paginateRows(
    rowHeights,
    new Set(report.groupRows ?? []),
    firstBudget,
    nextBudget,
    new Set(report.subGroupRows ?? []),
  );

  /*
    หมายเหตุอยู่ล่างสุดของแผ่นสุดท้าย — ถ้าแถวของแผ่นสุดท้ายเต็มจนไม่เหลือที่ ให้เปิดแผ่นใหม่
    ที่มีแต่หมายเหตุ (ไม่ปล่อยให้ถูกตัดทิ้งเงียบ ๆ)
  */
  const lastPage = pages[pages.length - 1];
  const lastUsed = rowHeights
    .slice(lastPage[0], lastPage[1])
    .reduce((sum, h) => sum + h, 0);
  const lastBudget = pages.length === 1 ? firstBudget : nextBudget;
  const notesOwnPage =
    !!parts.notesHtml && lastUsed + notesHeight > lastBudget;
  const pageCount = pages.length + (notesOwnPage ? 1 : 0);

  const pageCss = styles(pageWidth, pageHeight, tableWidth);
  const pagesHtml = pages.map(([start, end], index) => {
    const isLast = index === pages.length - 1;
    const html = `<div id="${PAGE_ID}-${index}" class="tr-page">${
      index === 0 ? parts.firstHead : parts.nextHead
    }${parts.table(parts.rows.slice(start, end).join(""))}${
      isLast && !notesOwnPage ? parts.notesHtml : ""
    }${parts.foot(index + 1, pageCount)}</div>`;
    // สไตล์แนบกับหน้าแรก ทุกหน้าอยู่ใน wrapper เดียวกันจึงใช้ร่วมกันได้
    return index === 0 ? `${pageCss}${html}` : html;
  });

  if (notesOwnPage) {
    pagesHtml.push(
      `<div id="${PAGE_ID}-${pages.length}" class="tr-page">${parts.nextHead}<div class="tr-body"></div>${parts.notesHtml}${parts.foot(pageCount, pageCount)}</div>`,
    );
  }

  await openMultiPagePdfFromHtml(PAGE_ID, pagesHtml, {
    wrapperWidth: `${pageWidth}px`,
    includeBaseStyles: false,
    orientation,
    afterPage: addInvisibleTextLayer,
  });
}
