// Product photo upload from the admin: shrink in the browser (phone photos are several MB),
// then POST the bytes to /api/admin/images, which returns the photo's /media URL.
const MAX_SIDE = 1600;

/** Resizes to at most 1600px on the long side and re-encodes (WebP, or JPEG where WebP encoding isn't supported). */
export async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("הדפדפן לא תומך בעיבוד תמונות");
  ctx.fillStyle = "#fff"; // transparent PNGs get a white background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality));
  const webp = await encode("image/webp", 0.82);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg", 0.85);
  if (!jpeg) throw new Error("עיבוד התמונה נכשל");
  return jpeg;
}

export async function uploadImage(blob: Blob): Promise<string> {
  const res = await fetch("/api/admin/images", { method: "POST", credentials: "include", headers: { "content-type": blob.type }, body: blob });
  const body = (await res.json().catch(() => null)) as { url?: string; error?: string; message?: string } | null;
  if (!res.ok || !body?.url) throw new Error(body?.error ?? body?.message ?? "ההעלאה נכשלה");
  return body.url;
}
