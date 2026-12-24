import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { buildMarkdownContent } from "./markdown";
import type { ExportPayload, GeneratedExportFile } from "./types";

/**
 * Strips non-WinAnsi characters safely when falling back to StandardFonts in serverless PDF generation.
 */
function sanitizePdfText(line: string): string {
  // Replace common markdown formatting & map characters outside WinAnsi cleanly
  return line
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapLine(text: string, maxChars = 88): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines;
}

/**
 * Generates a clean multi-page PDF document purely in TypeScript via pdf-lib
 * (zero native binary dependencies; runs seamlessly on Vercel Serverless & Node 22).
 */
export async function generatePdfReport(payload: ExportPayload): Promise<GeneratedExportFile> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Mizan AI - ${payload.workspaceName}`);
  pdfDoc.setAuthor("Mizan AI Financial & Strategy Co-pilot");
  pdfDoc.setCreationDate(new Date());

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const marginX = 48;
  const marginTop = 54;
  const marginBottom = 50;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - marginTop;

  const addNewPage = () => {
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - marginTop;
  };

  // Top Header Banner
  page.drawRectangle({
    x: 0,
    y: pageHeight - 78,
    width: pageWidth,
    height: 78,
    color: rgb(0.06, 0.14, 0.24),
  });

  page.drawText("MIZAN AI — FINANCIAL & STRATEGY REPORT", {
    x: marginX,
    y: pageHeight - 36,
    size: 14,
    font: boldFont,
    color: rgb(1, 1, 1),
  });

  page.drawText(
    sanitizePdfText(
      `${payload.workspaceName} | ${payload.reportType.replace(/_/g, " ")} | ${payload.currency} | ${new Date().toISOString().slice(0, 10)}`,
    ),
    {
      x: marginX,
      y: pageHeight - 58,
      size: 9.5,
      font: regularFont,
      color: rgb(0.8, 0.88, 0.96),
    },
  );

  y = pageHeight - 104;

  const mdLines = buildMarkdownContent(payload).split(/\r?\n/);

  for (const rawLine of mdLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y -= 8;
      continue;
    }

    const isH1 = trimmed.startsWith("# ");
    const isH2 = trimmed.startsWith("## ");
    const isTableSep = /^\|[-:| ]+\|$/.test(trimmed);
    if (isTableSep) continue;

    const clean = sanitizePdfText(trimmed.replace(/^#+\s*/, ""));
    if (!clean) continue;

    const fontSize = isH1 ? 14 : isH2 ? 12 : 9.5;
    const font = isH1 || isH2 ? boldFont : regularFont;
    const color = isH1 || isH2 ? rgb(0.06, 0.14, 0.24) : rgb(0.15, 0.19, 0.25);

    const wrapped = wrapLine(clean, isH1 || isH2 ? 68 : 92);
    for (const seg of wrapped) {
      if (y < marginBottom + 20) {
        addNewPage();
      }
      page.drawText(seg, {
        x: marginX,
        y,
        size: fontSize,
        font,
        color,
      });
      y -= fontSize + 5;
    }

    if (isH1 || isH2) {
      y -= 4;
    }
  }

  // Page numbers
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(`Mizan AI Confidential — Page ${idx + 1} of ${pages.length}`, {
      x: marginX,
      y: 22,
      size: 8,
      font: regularFont,
      color: rgb(0.45, 0.5, 0.58),
    });
  });

  const pdfBytes = await pdfDoc.save();
  return {
    buffer: Buffer.from(pdfBytes),
    mimeType: "application/pdf",
    filename: `mizan-${payload.reportType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`,
  };
}
