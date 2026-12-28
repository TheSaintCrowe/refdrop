import { invoke } from "@tauri-apps/api/core";
import { fileUrl, type Added } from "./api";

const PREVIEW_SIZE = 1024;
export async function measure(board: string, { file, kind }: Added): Promise<{ w: number; h: number; small?: string }> {
  const src = fileUrl(board, file);
  const cannot = "Windows can't show that one. Try it as PNG, JPG or MP4";
  if (kind === "video") {
    const video = document.createElement("video");
    return new Promise((done, fail) => {
      const stop = () => {
        video.removeAttribute("src");
        video.load();
      };
      video.onloadedmetadata = () => {
        const size = { w: video.videoWidth, h: video.videoHeight };
        stop();
        size.w ? done(size) : fail(cannot);
      };
      video.onerror = () => fail(cannot);
      video.preload = "metadata";
      video.muted = true;
      video.src = src;
    });
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode().catch(() => Promise.reject(cannot));
  const size = { w: img.naturalWidth, h: img.naturalHeight };
  const scale = PREVIEW_SIZE / Math.max(size.w, size.h);
  if (kind === "gif" || scale > 0.65) return size;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(size.w * scale));
  canvas.height = Math.max(1, Math.round(size.h * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
  if (!blob) return size;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const small = await invoke<string>("add_small", bytes, { headers: { "x-board": board, "x-file": file } }).catch(() => undefined);
  return { ...size, small };
}
