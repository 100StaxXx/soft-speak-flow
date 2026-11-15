export const COSMIQ_PEP_TALK_CACHE_VERSION = "cosmiq-secular-v1";

export function isActiveCosmiqPepTalk(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return row.product_mode === "cosmiq" && row.content_status === "active";
}
