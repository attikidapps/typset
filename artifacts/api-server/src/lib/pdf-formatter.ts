import PDFDocument from "pdfkit";
import mammoth from "mammoth";
import { resolvePdfFont } from "./fonts";

const INCH = 72;

export interface FormatOptions {
  trimWidth: number;
  trimHeight: number;
  marginTop: number;
  marginBottom: number;
  marginInside: number;
  marginOutside: number;
  bleed: number;
  font: string;
  fontSize: number;
  lineSpacing: number;
  customFontPath?: string;
}

interface Paragraph {
  text: string;
  style: "body" | "heading1" | "heading2" | "heading3";
}

function styleName(styleName: string | undefined): Paragraph["style"] {
  if (!styleName) return "body";
  const lower = styleName.toLowerCase();
  if (lower.includes("heading 1") || lower === "h1") return "heading1";
  if (lower.includes("heading 2") || lower === "h2") return "heading2";
  if (lower.includes("heading 3") || lower === "h3") return "heading3";
  return "body";
}

export async function extractParagraphs(fileBuffer: Buffer): Promise<Paragraph[]> {
  const result = await mammoth.convertToHtml({ buffer: fileBuffer });
  const html = result.value;

  const paragraphs: Paragraph[] = [];

  const tagPattern = /<(h[1-3]|p)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagPattern.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = match[2].replace(/<[^>]+>/g, "").trim();

    if (!inner) continue;

    const decoded = inner
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ");

    let style: Paragraph["style"] = "body";
    if (tag === "h1") style = "heading1";
    else if (tag === "h2") style = "heading2";
    else if (tag === "h3") style = "heading3";

    paragraphs.push({ text: decoded, style });
  }

  return paragraphs;
}

export async function formatToPdf(
  fileBuffer: Buffer,
  options: FormatOptions
): Promise<Buffer> {
  const {
    trimWidth,
    trimHeight,
    marginTop,
    marginBottom,
    marginInside,
    marginOutside,
    bleed,
    font,
    fontSize,
    lineSpacing,
    customFontPath,
  } = options;

  const pageWidth = (trimWidth + 2 * bleed) * INCH;
  const pageHeight = (trimHeight + 2 * bleed) * INCH;
  const bleedPts = bleed * INCH;

  const paragraphs = await extractParagraphs(fileBuffer);

  const resolvedFont = resolvePdfFont(font, customFontPath);

  const doc = new PDFDocument({
    size: [pageWidth, pageHeight],
    margins: {
      top: marginTop * INCH + bleedPts,
      bottom: marginBottom * INCH + bleedPts,
      left: marginInside * INCH + bleedPts,
      right: marginOutside * INCH + bleedPts,
    },
    autoFirstPage: true,
    bufferPages: true,
    info: {
      Title: "Formatted Manuscript",
      Creator: "Manuscript Formatter",
    },
  });

  function applyFont(style: Paragraph["style"]): void {
    if (resolvedFont.type === "file") {
      try {
        if (style === "body") {
          doc.font(resolvedFont.path);
        } else {
          doc.font(resolvedFont.path);
        }
      } catch {
        doc.font("Times-Roman");
      }
    } else {
      const base = resolvedFont.name;
      if (style !== "body") {
        const boldVariant = base.replace("Roman", "Bold").replace("Regular", "Bold");
        try {
          doc.font(boldVariant);
        } catch {
          doc.font(base);
        }
      } else {
        doc.font(base);
      }
    }
  }

  const leading = fontSize * (lineSpacing - 1);

  let pageNumber = 0;

  function isEvenPage(): boolean {
    return pageNumber % 2 === 0;
  }

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  pageNumber = 1;

  for (let i = 0; i < paragraphs.length; i++) {
    const para = paragraphs[i];

    if (para.style === "heading1") {
      if (i > 0) {
        doc.addPage();
        pageNumber++;
        const leftMargin = isEvenPage()
          ? marginOutside * INCH + bleedPts
          : marginInside * INCH + bleedPts;
        const rightMargin = isEvenPage()
          ? marginInside * INCH + bleedPts
          : marginOutside * INCH + bleedPts;
        doc.x = leftMargin;
        doc.page.margins.left = leftMargin;
        doc.page.margins.right = rightMargin;
      }

      applyFont("heading1");
      doc.fontSize(fontSize * 1.8).moveDown(2);
      doc.text(para.text, { align: "center", lineGap: leading });
      doc.moveDown(1);
    } else if (para.style === "heading2") {
      applyFont("heading2");
      doc.fontSize(fontSize * 1.3).moveDown(1);
      doc.text(para.text, { align: "left", lineGap: leading });
      doc.moveDown(0.5);
    } else if (para.style === "heading3") {
      applyFont("heading3");
      doc.fontSize(fontSize * 1.1).moveDown(0.5);
      doc.text(para.text, { align: "left", lineGap: leading });
      doc.moveDown(0.3);
    } else {
      applyFont("body");
      doc.fontSize(fontSize);
      doc.text(para.text, {
        align: "justify",
        lineGap: leading,
        indent: i > 0 && paragraphs[i - 1].style === "body" ? fontSize * 1.5 : 0,
      });
      doc.moveDown(0.3);
    }
  }

  doc.end();

  return new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}

export interface SuggestedSettings {
  trimWidth: number;
  trimHeight: number;
  marginTop: number;
  marginBottom: number;
  marginInside: number;
  marginOutside: number;
  bleed: number;
  fontSize: number;
  lineSpacing: number;
  suggestedTrimLabel: string;
}

export async function suggestFormatSettings(
  fileBuffer: Buffer
): Promise<SuggestedSettings> {
  const result = await mammoth.extractRawText({ buffer: fileBuffer });
  const text = result.value;
  const wordCount = text.split(/\s+/).filter((w) => w.length > 0).length;

  if (wordCount < 20000) {
    return {
      trimWidth: 5,
      trimHeight: 8,
      marginTop: 0.75,
      marginBottom: 0.75,
      marginInside: 0.875,
      marginOutside: 0.625,
      bleed: 0,
      fontSize: 11,
      lineSpacing: 1.4,
      suggestedTrimLabel: '5" x 8" (Short read / novella)',
    };
  } else if (wordCount < 60000) {
    return {
      trimWidth: 5.5,
      trimHeight: 8.5,
      marginTop: 0.875,
      marginBottom: 0.875,
      marginInside: 1,
      marginOutside: 0.75,
      bleed: 0,
      fontSize: 11.5,
      lineSpacing: 1.5,
      suggestedTrimLabel: '5.5" x 8.5" (Standard novel)',
    };
  } else if (wordCount < 120000) {
    return {
      trimWidth: 6,
      trimHeight: 9,
      marginTop: 1,
      marginBottom: 1,
      marginInside: 1.125,
      marginOutside: 0.875,
      bleed: 0,
      fontSize: 12,
      lineSpacing: 1.5,
      suggestedTrimLabel: '6" x 9" (Trade paperback)',
    };
  } else {
    return {
      trimWidth: 6,
      trimHeight: 9,
      marginTop: 1,
      marginBottom: 1,
      marginInside: 1.25,
      marginOutside: 1,
      bleed: 0.125,
      fontSize: 11,
      lineSpacing: 1.45,
      suggestedTrimLabel: '6" x 9" (Large manuscript)',
    };
  }
}
