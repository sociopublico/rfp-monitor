const HOSTS = new Set(["drive.google.com", "docs.google.com"]);

export function parseDriveUrl(raw: string) {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || !HOSTS.has(parsed.hostname)) return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  const marker = parts.indexOf("d");
  let fileId: string | null = marker >= 0 ? parts[marker + 1] ?? null : null;
  if (!fileId) fileId = parsed.searchParams.get("id");
  return { url: parsed.toString(), fileId };
}
