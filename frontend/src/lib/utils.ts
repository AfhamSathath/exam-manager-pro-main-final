import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function makePaperPdfUrl(rawPath?: string) {
  if (!rawPath || typeof rawPath !== "string") return undefined;

  let normalized = rawPath.trim().replace(/\\/g, "/");

  // if already absolute URL, use directly
  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }

  // strip quotes
  normalized = normalized.replace(/^['"]|['"]$/g, "");

  let lower = normalized.toLowerCase();

  // Extract meaningful path portion from uploads marker
  let uploadsIndex = lower.indexOf("uploads/papers");
  if (uploadsIndex < 0) uploadsIndex = lower.indexOf("uploads/");

  if (uploadsIndex >= 0) {
    normalized = normalized.slice(uploadsIndex);
  } else {
    // windows absolute path fallback
    normalized = normalized.replace(/^[a-zA-Z]:\/+/, "");
    lower = normalized.toLowerCase();
    const uploadsIndex2 = lower.indexOf("uploads/papers");
    if (uploadsIndex2 >= 0) normalized = normalized.slice(uploadsIndex2);
    else if (lower.indexOf("uploads/") >= 0) normalized = normalized.slice(lower.indexOf("uploads/"));
  }

  normalized = normalized.replace(/^\/+/, "");

  // Final path should start under uploads/papers
  let finalPath = normalized;
  if (!finalPath.toLowerCase().startsWith("uploads/papers")) {
    const parts = finalPath.split("/").filter(Boolean);
    const filename = parts.length ? parts[parts.length - 1] : '';
    if (!filename) return undefined;
    finalPath = `uploads/papers/${filename}`;
  }

  const encoded = finalPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  const apiBase = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "");
  return `${apiBase}/${encoded}`;
}
