import { generateCsvReport } from "./csv";
import { generateDocxReport } from "./docx";
import { generateMarkdownReport } from "./markdown";
import { generatePdfReport } from "./pdf";
import type { ExportPayload, GeneratedExportFile } from "./types";

export * from "./types";
export { generateCsvReport, generateDocxReport, generateMarkdownReport, generatePdfReport };

export async function generateExportReport(
  format: "pdf" | "docx" | "csv" | "md",
  payload: ExportPayload,
): Promise<GeneratedExportFile> {
  switch (format) {
    case "pdf":
      return generatePdfReport(payload);
    case "docx":
      return generateDocxReport(payload);
    case "csv":
      return generateCsvReport(payload);
    case "md":
      return generateMarkdownReport(payload);
  }
}
