const DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com"]);

function driveFileId(parsed: URL) {
  const parts = parsed.pathname.split("/").filter(Boolean);
  const marker = parts.indexOf("d");
  const fromPath = marker >= 0 ? parts[marker + 1] ?? null : null;
  return fromPath || parsed.searchParams.get("id");
}

export function parseDocumentUrl(raw: string, anyLink: boolean) {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    if (!anyLink) return null;
    try {
      parsed = new URL(`https://${trimmed}`);
    } catch {
      return null;
    }
  }
  const https = parsed.protocol === "https:";
  if (!https && parsed.protocol !== "http:") return null;
  const drive = https && DRIVE_HOSTS.has(parsed.hostname);
  if (!anyLink && !drive) return null;
  return { url: parsed.toString(), fileId: drive ? driveFileId(parsed) : null };
}

export function parseDriveUrl(raw: string) {
  return parseDocumentUrl(raw, false);
}
