/**
 * Maps an API or network error into a safe, actionable user-facing message.
 * Never exposes internal stack traces, URLs, or personal data.
 */
export function getFriendlyErrorMessage(error, t) {
  const status = error?.status ?? 0;

  if (status === 400 || status === 422) {
    return error?.message || t("errors.badRequest");
  }
  if (status === 401) {
    return t("errors.unauthorized");
  }
  if (status === 403) {
    return t("errors.forbidden");
  }
  if (status === 404) {
    return t("errors.notFound");
  }
  if (status === 408 || error?.code === "TIMEOUT") {
    return t("errors.timeout");
  }
  if (status === 429) {
    return t("errors.rateLimited");
  }
  if (status >= 500) {
    return t("errors.serverError");
  }
  if (status === 0) {
    return t("errors.networkError");
  }
  return t("errors.generic");
}
