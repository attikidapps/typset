import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import os from "os";
import fs from "fs";
import { formatToPdf, suggestFormatSettings } from "../lib/pdf-formatter";

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const allowed = [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "application/octet-stream",
      "font/ttf",
      "font/otf",
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      file.fieldname === "manuscript" &&
      (ext === ".docx" || ext === ".doc")
    ) {
      cb(null, true);
    } else if (
      file.fieldname === "customFont" &&
      (ext === ".ttf" || ext === ".otf")
    ) {
      cb(null, true);
    } else if (file.fieldname === "manuscript" && ext !== ".docx" && ext !== ".doc") {
      cb(new Error("Only .docx or .doc files are accepted for manuscript"));
    } else {
      cb(null, true);
    }
  },
});

router.post(
  "/manuscript/suggest-settings",
  upload.single("manuscript"),
  async (req, res): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: "No manuscript file uploaded" });
      return;
    }

    const settings = await suggestFormatSettings(req.file.buffer);
    res.json(settings);
  }
);

router.post(
  "/manuscript/format",
  upload.fields([
    { name: "manuscript", maxCount: 1 },
    { name: "customFont", maxCount: 1 },
  ]),
  async (req, res): Promise<void> => {
    const files = req.files as
      | Record<string, Express.Multer.File[]>
      | undefined;

    const manuscriptFile = files?.["manuscript"]?.[0];
    const customFontFile = files?.["customFont"]?.[0];

    if (!manuscriptFile) {
      res.status(400).json({ error: "No manuscript file uploaded" });
      return;
    }

    const parseNum = (val: unknown, fallback: number): number => {
      const n = parseFloat(String(val));
      return isNaN(n) ? fallback : n;
    };

    const trimWidth = parseNum(req.body["trimWidth"], 6);
    const trimHeight = parseNum(req.body["trimHeight"], 9);
    const marginTop = parseNum(req.body["marginTop"], 1);
    const marginBottom = parseNum(req.body["marginBottom"], 1);
    const marginInside = parseNum(req.body["marginInside"], 1.125);
    const marginOutside = parseNum(req.body["marginOutside"], 0.875);
    const bleed = parseNum(req.body["bleed"], 0);
    const font = String(req.body["font"] ?? "Times New Roman");
    const fontSize = parseNum(req.body["fontSize"], 12);
    const lineSpacing = parseNum(req.body["lineSpacing"], 1.5);

    let customFontPath: string | undefined;

    if (customFontFile && font === "custom") {
      const tmpPath = path.join(
        os.tmpdir(),
        `font-${Date.now()}${path.extname(customFontFile.originalname)}`
      );
      fs.writeFileSync(tmpPath, customFontFile.buffer);
      customFontPath = tmpPath;
    }

    try {
      const pdfBuffer = await formatToPdf(manuscriptFile.buffer, {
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
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="formatted-manuscript.pdf"'
      );
      res.setHeader("Content-Length", pdfBuffer.length);
      res.end(pdfBuffer);
    } finally {
      if (customFontPath) {
        try {
          fs.unlinkSync(customFontPath);
        } catch {
        }
      }
    }
  }
);

export default router;
