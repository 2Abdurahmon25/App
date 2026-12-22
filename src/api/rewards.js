// Sparks rewards, Rewards Store, and leaderboard API client.
// Uses AuthContext's `request` helper so Bearer auth, credentials, CSRF,
// refresh-token rotation, VITE_API_URL, and ApiError handling behave
// identically to every other Academia API (see src/api/enrollments.js).

export function getRewardsSummary(request) {
  return request("/rewards/summary");
}

export function getStoreItems(request) {
  return request("/store/items");
}

export function purchaseStoreItem(request, itemId, kind) {
  return request("/store/purchase", {
    method: "POST",
    body: { itemId, ...(kind ? { kind } : {}) },
  });
}

export function equipStoreItem(request, kind, itemId) {
  return request("/store/equip", {
    method: "PATCH",
    body: { kind, itemId },
  });
}

export function getPracticePack(request, packId, lang = "en") {
  const query = new URLSearchParams({ lang: lang || "en" });
  return request(`/store/practice-packs/${encodeURIComponent(packId)}?${query.toString()}`);
}

export function getLeaderboard(request, { region = "", page = 1, limit = 20 } = {}) {
  const query = new URLSearchParams();
  if (region) query.set("region", region);
  query.set("page", String(page));
  query.set("limit", String(limit));
  return request(`/leaderboard?${query.toString()}`);
}