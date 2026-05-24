import fs from "fs";
import path from "path";
import { logger } from "./logger";

const FONTS_DIR = path.join(import.meta.dirname, "../fonts");

const FONT_URLS: Record<string, string> = {
  "Garamond":
    "https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-400-normal.ttf",
  "Baskerville":
    "https://cdn.jsdelivr.net/fontsource/fonts/libre-baskerville@latest/latin-400-normal.ttf",
  "Georgia":
    "https://cdn.jsdelivr.net/fontsource/fonts/pt-serif@latest/latin-400-normal.ttf",
  "Tahoma":
    "https://cdn.jsdelivr.net/fontsource/fonts/noto-sans@latest/latin-400-normal.ttf",
  "Palatino Linotype":
    "https://cdn.jsdelivr.net/fontsource/fonts/cormorant-garamond@latest/latin-400-normal.ttf",
};

const BUILTIN_FONTS: Record<string, string> = {
  "Times New Roman": "Times-Roman",
};

const fontCache: Map<string, string> = new Map();

export function getFontPath(fontName: string): string | null {
  const cached = fontCache.get(fontName);
  if (cached) return cached;
  const filePath = path.join(FONTS_DIR, `${fontName}.ttf`);
  if (fs.existsSync(filePath)) {
    fontCache.set(fontName, filePath);
    return filePath;
  }
  return null;
}

export function getBuiltinFont(fontName: string): string | null {
  return BUILTIN_FONTS[fontName] ?? null;
}

export async function downloadFonts(): Promise<void> {
  if (!fs.existsSync(FONTS_DIR)) {
    fs.mkdirSync(FONTS_DIR, { recursive: true });
  }

  const downloads = Object.entries(FONT_URLS).map(async ([name, url]) => {
    const dest = path.join(FONTS_DIR, `${name}.ttf`);
    if (fs.existsSync(dest)) {
      fontCache.set(name, dest);
      return;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      fs.writeFileSync(dest, Buffer.from(buf));
      fontCache.set(name, dest);
      logger.info({ font: name }, "Downloaded font");
    } catch (err) {
      logger.warn({ font: name, err }, "Failed to download font — will use fallback");
    }
  });

  await Promise.all(downloads);
}

export function resolvePdfFont(
  fontName: string,
  customFontPath?: string
): { type: "builtin"; name: string } | { type: "file"; path: string } {
  if (fontName === "custom" && customFontPath) {
    return { type: "file", path: customFontPath };
  }

  const builtin = getBuiltinFont(fontName);
  if (builtin) return { type: "builtin", name: builtin };

  const filePath = getFontPath(fontName);
  if (filePath) return { type: "file", path: filePath };

  return { type: "builtin", name: "Times-Roman" };
}
