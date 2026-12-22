export const DEFAULT_REDIRECT = "/dashboard";

const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

function hasControlChars(value) {
  for (const char of value) {
    const code = char.codePointAt(0);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}
const AUTH_PATHS = new Set(["/login", "/create-account", "/verify-email"]);

/**
 * Return `value` only when it is a safe same-origin relative path.
 * Anything else (absolute/protocol-relative URLs, schemes, backslashes,
 * whitespace or control characters) falls back to `fallback`.
 */
export function getSafeRedirect(value, fallback = DEFAULT_REDIRECT) {
  const safeFallback =
    fallback === ""
      ? ""
      : typeof fallback === "string" && isSafeRelativePath(fallback)
        ? fallback
        : DEFAULT_REDIRECT;

  if (typeof value !== "string") return safeFallback;
  const candidate = value.trim();
  if (!candidate || !isSafeRelativePath(candidate)) return safeFallback;
  return candidate;
}

function isSafeRelativePath(candidate) {
  if (!candidate.startsWith("/")) return false;
  if (candidate.startsWith("//") || candidate.startsWith("/\\")) return false;
  if (candidate.includes("\\")) return false;
  if (hasControlChars(candidate) || /\s/.test(candidate)) return false;
  if (SCHEME_PATTERN.test(candidate)) return false;

  // Reject encoded tricks such as "/%2fevil.com" or "/%5cevil.com".
  try {
    const decoded = decodeURIComponent(candidate);
    if (
      decoded.includes("\\") ||
      hasControlChars(decoded) ||
      decoded.startsWith("//") ||
      SCHEME_PATTERN.test(decoded)
    ) {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

/** Read a safe `?next=` value from a query string or URLSearchParams. */
export function getNextRedirect(searchInput, fallback = DEFAULT_REDIRECT) {
  let raw = null;
  if (typeof searchInput === "string") {
    const query = searchInput.startsWith("?") ? searchInput.slice(1) : searchInput;
    raw = new URLSearchParams(query).get("next");
  } else if (searchInput && typeof searchInput.get === "function") {
    raw = searchInput.get("next");
  }
  return getSafeRedirect(raw, fallback);
}

/** Preserve a path as `?next=` unless it is unsafe or an auth page itself. */
export function appendNextParam(path, nextPath) {
  if (typeof nextPath !== "string" || !nextPath) return path;
  const safeNext = getSafeRedirect(nextPath, "");
  if (!safeNext) return path;
  const pathname = safeNext.split(/[?#]/)[0];
  if (AUTH_PATHS.has(pathname)) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}next=${encodeURIComponent(safeNext)}`;
}

/** Build an auth link carrying the current location as `?next=` intent. */
export function buildAuthLink(path, currentLocation) {
  if (!currentLocation || typeof currentLocation !== "object") return path;
  const { pathname = "", search = "", hash = "" } = currentLocation;
  if (!pathname || pathname === "/" || AUTH_PATHS.has(pathname)) return path;
  return appendNextParam(path, `${pathname}${search}${hash}`);
}
