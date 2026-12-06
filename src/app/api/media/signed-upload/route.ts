import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { randomStorageKey, registerMediaAsset } from "@/lib/media";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const BUCKET = "blog-media";
const MAX_VIDEO = 48 * 1024 * 1024;

const ALLOWED_VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov", ".m4v"]);

function resolveVideoExtension(fileName: string, mimeType: string): string {
  const lower = fileName.toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot !== -1) {
    const ext = lower.slice(dot);
    if (ALLOWED_VIDEO_EXTENSIONS.has(ext)) return ext;
  }
  if (mimeType === "video/webm") return ".webm";
  if (mimeType === "video/quicktime") return ".mov";
  return ".mp4";
}

/** Issue a short-lived signed upload URL so large videos bypass Vercel's 4.5MB body limit. */
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = (await request.json()) as {
      fileName?: string;
      mimeType?: string;
      sizeBytes?: number;
    };

    const fileName = typeof body.fileName === "string" ? body.fileName : "";
    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.startsWith("video/")
        ? body.mimeType
        : "video/mp4";
    const sizeBytes = typeof body.sizeBytes === "number" ? body.sizeBytes : 0;

    if (!body.mimeType?.startsWith("video/") && !fileName.toLowerCase().endsWith(".mp4")) {
      return NextResponse.json({ error: "Unsupported video type" }, { status: 400 });
    }
    if (sizeBytes <= 0 || sizeBytes > MAX_VIDEO) {
      return NextResponse.json(
        { error: "Video too large (max 48MB)" },
        { status: 400 },
      );
    }

    const ext = resolveVideoExtension(fileName, mimeType);
    const key = randomStorageKey(ext);
    const supabase = createServiceClient();

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUploadUrl(key);

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create upload URL" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      key,
      signedUrl: data.signedUrl,
      mimeType,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to prepare upload";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** Register a video in media_assets after the browser finishes uploading to Supabase. */
export async function PUT(request: Request) {
  try {
    await requireAdmin();
    const body = (await request.json()) as {
      key?: string;
      mimeType?: string;
      sizeBytes?: number;
    };

    const key = typeof body.key === "string" ? body.key.trim() : "";
    if (!key || key.includes("/") || key.includes("..")) {
      return NextResponse.json({ error: "Invalid storage key" }, { status: 400 });
    }

    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.startsWith("video/")
        ? body.mimeType
        : "video/mp4";
    const sizeBytes = typeof body.sizeBytes === "number" ? body.sizeBytes : 0;

    const supabase = createServiceClient();
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(key);
    const publicUrl = data.publicUrl;

    const asset = await registerMediaAsset({
      storageKey: key,
      publicPath: publicUrl,
      mimeType,
      mediaType: "video",
      sizeBytes,
    });

    return NextResponse.json({
      id: asset.id,
      url: publicUrl,
      mediaType: "video",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to register video";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
