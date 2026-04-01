import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import Tesseract from "tesseract.js";
import { sanitizeText } from "./sanitizer";
import { logger } from "./logger";

type MediaFetchResult = {
  ok: boolean;
  mediaUrl?: string;
  localPath?: string;
  mimeType?: string;
  ocrText?: string;
  usedFallback?: boolean;
  error?: string;
};

function uploadsDir() {
  const dir = path.join(process.cwd(), "uploads");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function isImageMime(mimeType: string) {
  return /^image\//i.test(mimeType);
}

async function runOcr(localPath: string) {
  try {
    const result = await Tesseract.recognize(localPath, "eng");
    const rawText = (result?.data?.text || "").trim();
    return sanitizeText(rawText);
  } catch (error) {
    logger.error("OCR failed", { localPath, error: error instanceof Error ? error.message : String(error) });
    return "";
  }
}

export async function downloadWhatsappMedia(mediaId: string): Promise<MediaFetchResult> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN || "";
  const apiVersion = process.env.WHATSAPP_API_VERSION || "v22.0";

  if (!accessToken || !mediaId) {
    return {
      ok: false,
      usedFallback: true,
      error: "Missing WhatsApp access token or media id",
    };
  }

  try {
    const metaResponse = await fetch(`https://graph.facebook.com/${apiVersion}/${mediaId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!metaResponse.ok) {
      return {
        ok: false,
        usedFallback: true,
        error: `Meta media lookup failed: ${metaResponse.status}`,
      };
    }

    const meta = (await metaResponse.json()) as { url?: string; mime_type?: string };
    const mediaUrl = meta.url || "";
    const mimeType = meta.mime_type || "application/octet-stream";

    if (!mediaUrl) {
      return {
        ok: false,
        usedFallback: true,
        error: "Media URL missing from Meta response",
      };
    }

    const binaryResponse = await fetch(mediaUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!binaryResponse.ok) {
      return {
        ok: false,
        usedFallback: true,
        error: `Media download failed: ${binaryResponse.status}`,
      };
    }

    const arrayBuffer = await binaryResponse.arrayBuffer();
    const ext = mimeType.includes("png")
      ? "png"
      : mimeType.includes("jpeg") || mimeType.includes("jpg")
      ? "jpg"
      : mimeType.includes("webp")
      ? "webp"
      : "bin";
    const localPath = path.join(uploadsDir(), `${Date.now()}-${mediaId}.${ext}`);
    writeFileSync(localPath, Buffer.from(arrayBuffer));

    const ocrText = isImageMime(mimeType) ? await runOcr(localPath) : "";

    return {
      ok: true,
      mediaUrl,
      localPath,
      mimeType,
      ocrText,
      usedFallback: !ocrText && isImageMime(mimeType),
    };
  } catch (error) {
    return {
      ok: false,
      usedFallback: true,
      error: error instanceof Error ? error.message : "Media pipeline failed",
    };
  }
}
