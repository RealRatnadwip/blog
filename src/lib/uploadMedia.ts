import imageCompression from "browser-image-compression";

export interface UploadedMediaResult {
  id: string;
  url: string;
  mediaType: "image" | "video";
  width?: number;
  height?: number;
}

function isVideoFile(file: File): boolean {
  return (
    file.type.startsWith("video/") ||
    file.name.toLowerCase().endsWith(".mp4")
  );
}

/**
 * Upload an image or video file.
 * - Images are compressed client-side to WebP and re-encoded on the server.
 * - Videos upload directly to Supabase via a signed URL to bypass Vercel's 4.5MB limit.
 */
export async function uploadMediaFile(
  file: File,
): Promise<UploadedMediaResult> {
  if (isVideoFile(file)) {
    const prepRes = await fetch("/api/media/signed-upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || "video/mp4",
        sizeBytes: file.size,
      }),
    });
    const prepData = await prepRes.json();
    if (!prepRes.ok) {
      throw new Error(prepData.error ?? "Failed to prepare video upload");
    }

    const uploadRes = await fetch(prepData.signedUrl, {
      method: "PUT",
      headers: { "Content-Type": prepData.mimeType },
      body: file,
    });
    if (!uploadRes.ok) {
      throw new Error(`Storage upload failed (${uploadRes.status})`);
    }

    const completeRes = await fetch("/api/media/signed-upload", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: prepData.key,
        mimeType: prepData.mimeType,
        sizeBytes: file.size,
      }),
    });
    const completeData = await completeRes.json();
    if (!completeRes.ok) {
      throw new Error(completeData.error ?? "Failed to register video");
    }
    return completeData as UploadedMediaResult;
  }

  let payload: Blob = file;
  if (file.type.startsWith("image/")) {
    try {
      payload = await imageCompression(file, {
        maxSizeMB: 1.5,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
        fileType: "image/webp",
      });
    } catch (compressionErr) {
      console.error(
        "Compression failed, uploading original file",
        compressionErr,
      );
    }
  }

  const form = new FormData();
  form.append("file", payload, file.type.startsWith("image/") ? "upload.webp" : file.name);

  const res = await fetch("/api/media/upload", {
    method: "POST",
    body: form,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return data as UploadedMediaResult;
}
