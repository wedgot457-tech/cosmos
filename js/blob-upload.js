// Keep the browser and server SDK versions aligned. A mismatch can break the
// client token / multipart protocol, especially for large device uploads.
import { upload } from "https://esm.sh/@vercel/blob@2.8.0/client?bundle";

const fallbackImageUpload = async (file, kind, onProgress) => {
  if (file.size > 2.8 * 1024 * 1024) throw new Error("Direct storage upload failed. Check your connection and Blob storage setup, then retry.");
  onProgress(5);
  const dataBase64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image from this device."));
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.readAsDataURL(file);
  });
  const deviceId = localStorage.getItem("cosmos_device_id") || "";
  const response = await fetch("/api/upload", {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Cosmos-Device": deviceId },
    body: JSON.stringify({ kind, filename: file.name || kind + "-upload", contentType: file.type, dataBase64 }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.url) throw new Error(result.error || "Image upload failed (HTTP " + response.status + ").");
  onProgress(100);
  return { url: result.url, pathname: decodeURIComponent(result.url.split("pathname=")[1] || "") };
};

window.cosmosBlobUpload = async (file, kind, userId, onProgress = () => {}, publicId = userId) => {
  const limit = kind === "hero-video" ? 2 * 1024 ** 3 : 100 * 1024 ** 2;
  if (file.size > limit) throw new Error(kind === "hero-video" ? "Choose a video under 2 GB." : "Choose an image under 100 MB.");
  if (kind === "hero-video") {
    const ext = String(file.name || "").match(/\.(mp4|webm)$/i)?.[1]?.toLowerCase();
    if (!ext) throw new Error("Choose an MP4 or WebM video file.");
    const mime = ext === "mp4" ? "video/mp4" : "video/webm";
    if (file.type && file.type !== mime && file.type !== "application/octet-stream") throw new Error("This video type is not supported. Choose MP4 or WebM.");
    if (file.type !== mime) file = new File([file], file.name, { type: mime, lastModified: file.lastModified });
  }
  if ((kind === "avatar" || kind === "banner") && (!userId || !publicId)) {
    throw new Error("Your profile is still loading. Refresh the page and try the upload again.");
  }
  const safe = String(file.name || `${kind}-upload`).replace(/[^a-zA-Z0-9._-]/g, "_").slice(-140) || "upload";
  let deviceId = "";
  try { deviceId = localStorage.getItem("cosmos_device_id") || ""; } catch {}
  const prefix = kind === "hero-video" ? "hero-video/admin-" : `${kind}s/${publicId}-`;
  try {
    const isProfileImage = kind === "avatar" || kind === "banner";
    const usePublicStore = isProfileImage || kind === "hero-video";
    const result = await upload(`${prefix}${Date.now()}-${safe}`, file, {
      access: usePublicStore ? "public" : "private",
      handleUploadUrl: isProfileImage ? "/api/image-upload-token" : kind === "hero-video" ? "/api/video-upload-token" : "/api/upload-token",
      clientPayload: JSON.stringify({ kind, userId, deviceId }),
      multipart: kind === "hero-video" && file.size >= 16 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
    });
    return { url: usePublicStore ? result.url : "/api/blob?pathname=" + encodeURIComponent(result.pathname), pathname: result.pathname };
  } catch (error) {
    if (kind === "avatar" || kind === "banner") {
      try { return await fallbackImageUpload(file, kind, onProgress); }
      catch (fallbackError) { throw new Error((error?.message || "Direct upload failed.") + " " + (fallbackError?.message || "Image upload failed.")); }
    }
    throw new Error(error?.message || "Video upload failed. Check that the public Blob store is connected to this Vercel project, then retry.");
  }
};
