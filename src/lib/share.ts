/** Absolute URL for an in-app path; call only in event handlers or effects. */
export function absoluteUrl(path: string): string {
  return typeof window === "undefined" ? path : `${window.location.origin}${path}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Web Share API with a copy-to-clipboard fallback. Returns what happened. */
export async function shareOrCopy(data: { title: string; text?: string; url: string }): Promise<"shared" | "copied" | "failed"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share(data);
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "shared";
    }
  }
  return (await copyText(data.url)) ? "copied" : "failed";
}
