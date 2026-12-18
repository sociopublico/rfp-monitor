export const HTTP_URL_ERROR = "Enter a link starting with http:// or https://.";

const HTTP_URL_CONSTRAINTS = [
  "rms_institutions_website_http",
  "rms_contacts_linkedin_url_http",
  "rms_rfp_sources_url_http",
  "rms_rfp_findings_url_http",
];

export function httpUrlError(value: string) {
  const trimmed = value.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed)) return null;
  return HTTP_URL_ERROR;
}

export function messageForSaveError(error: { code?: string; message: string }) {
  if (error.code === "23514" && HTTP_URL_CONSTRAINTS.some((name) => error.message.includes(name))) {
    return HTTP_URL_ERROR;
  }
  return error.message;
}
