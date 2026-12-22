import SparkTransaction from "../models/SparkTransaction.js";
import User from "../models/User.js";
import {
  ACCENT_THEME_IDS,
  BACKGROUND_IDS,
  CERTIFICATE_THEME_IDS,
  DEFAULT_ACCENT_THEME,
  DEFAULT_BACKGROUND,
  DEFAULT_CERTIFICATE_THEME,
  DEFAULT_FRAME,
  EQUIPPABLE_ACCENT_THEMES,
  EQUIPPABLE_BACKGROUNDS,
  EQUIPPABLE_CERTIFICATE_THEMES,
  EQUIPPABLE_FRAMES,
  FRAME_IDS,
  MAX_HINT_TOKENS,
  MAX_STREAK_FREEZES,
  PRACTICE_PACK_IDS,
  REWARDS_ITEMS,
  getPracticePack,
  getRewardsItem,
} from "../config/rewardsCatalog.js";
import { sanitizeProfile } from "../services/profileSanitizers.js";
import { buildPaginatedResponse, parsePagination } from "../utils/pagination.js";

function cosmeticsOf(user) {
  const profile = user?.profile && typeof user.profile === "object" ? user.profile : {};
  const owned = Array.isArray(profile.ownedCosmetics)
    ? profile.ownedCosmetics.filter((id) => REWARDS_ITEMS.some((entry) => entry.id === id))
    : [];
  return {
    equippedFrame: EQUIPPABLE_FRAMES.includes(profile.equippedFrame)
      ? profile.equippedFrame
      : DEFAULT_FRAME,
    equippedBackground: EQUIPPABLE_BACKGROUNDS.includes(profile.equippedBackground)
      ? profile.equippedBackground
      : DEFAULT_BACKGROUND,
    equippedAccentTheme: EQUIPPABLE_ACCENT_THEMES.includes(profile.equippedAccentTheme)
      ? profile.equippedAccentTheme
      : DEFAULT_ACCENT_THEME,
    equippedCertificateTheme: EQUIPPABLE_CERTIFICATE_THEMES.includes(profile.equippedCertificateTheme)
      ? profile.equippedCertificateTheme
      : DEFAULT_CERTIFICATE_THEME,
    ownedCosmetics: [...new Set(owned)],
  };
}

function perksOf(user) {
  const perks = user?.perks && typeof user.perks === "object" ? user.perks : {};
  return {
    hintTokens: Number(perks.hintTokens) || 0,
    streakFreezes: Number(perks.streakFreezes) || 0,
    unlockedPracticePacks: Array.isArray(perks.unlockedPracticePacks)
      ? perks.unlockedPracticePacks.filter((id) => PRACTICE_PACK_IDS.includes(id))
      : [],
  };
}

export function buildWalletPayload(user) {
  const cosmetics = cosmeticsOf(user);
  const perks = perksOf(user);
  const badges = Array.isArray(user?.unlockedBadges)
    ? user.unlockedBadges.map((badge) => (
      typeof badge === "string"
        ? badge
        : { key: badge?.key, unlockedAt: badge?.unlockedAt }
    )).filter((badge) => badge && (typeof badge === "string" || badge.key))
    : [];
  return {
    sparksBalance: Number(user?.sparksBalance) || 0,
    sparksEarnedTotal: Number(user?.sparksEarnedTotal) || 0,
    region: typeof user?.region === "string" ? user.region : "",
    streakCurrent: Number(user?.streakCurrent) || 0,
    streakBest: Number(user?.streakBest) || 0,
    lastActivityDate: user?.lastActivityDate || null,
    dailyGoalLessons: Number(user?.dailyGoalLessons) || 1,
    unlockedBadges: badges,
    hintTokens: perks.hintTokens,
    streakFreezes: perks.streakFreezes,
    unlockedPracticePacks: perks.unlockedPracticePacks,
    perks,
    ownedCosmetics: cosmetics.ownedCosmetics,
    equippedFrame: cosmetics.equippedFrame,
    equippedBackground: cosmetics.equippedBackground,
    equippedAccentTheme: cosmetics.equippedAccentTheme,
    equippedCertificateTheme: cosmetics.equippedCertificateTheme,
    profile: sanitizeProfile(user?.profile),
  };
}

function serializeTransaction(transaction) {
  return {
    id: String(transaction?._id || transaction?.id || ""),
    type: transaction.type,
    amount: transaction.amount,
    balanceAfter: transaction.balanceAfter,
    sourceType: transaction.sourceType || "",
    sourceId: transaction.sourceId || "",
    metadata: transaction.metadata || {},
    createdAt: transaction.createdAt,
  };
}

// GET /api/rewards/summary
export async function getRewardsSummary(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    const transactions = await SparkTransaction.find({ user: user._id || req.user.id })
      .sort({ createdAt: -1 })
      .limit(10);
    return res.json({
      ...buildWalletPayload(user),
      transactions: transactions.map(serializeTransaction),
    });
  } catch (error) {
    return next(error);
  }
}

function enrichItems(wallet) {
  const owned = new Set(wallet?.ownedCosmetics || []);
  const packOwned = new Set(wallet?.unlockedPracticePacks || []);
  const equippedByKind = {
    frame: wallet?.equippedFrame || DEFAULT_FRAME,
    background: wallet?.equippedBackground || DEFAULT_BACKGROUND,
    accent_theme: wallet?.equippedAccentTheme || DEFAULT_ACCENT_THEME,
    certificate_theme: wallet?.equippedCertificateTheme || DEFAULT_CERTIFICATE_THEME,
  };
  return REWARDS_ITEMS.map((item) => {
    const isOwned = item.kind === "practice_pack"
      ? packOwned.has(item.id)
      : item.kind === "perk"
        ? false
        : item.priceSparks === 0 || owned.has(item.id);
    const atCap = item.id === "hint_token"
      ? (wallet?.hintTokens || 0) >= MAX_HINT_TOKENS
      : item.id === "streak_freeze"
        ? (wallet?.streakFreezes || 0) >= MAX_STREAK_FREEZES
        : false;
    return {
      ...item,
      owned: isOwned,
      equipped: equippedByKind[item.kind] === item.id && item.kind !== "perk" && item.kind !== "practice_pack",
      canAfford: wallet ? wallet.sparksBalance >= item.priceSparks : false,
      atCap,
    };
  });
}

// GET /api/store/items (also served at /api/shop/items for compatibility)
export async function listStoreItems(req, res, next) {
  try {
    let wallet = null;
    if (req.user) {
      const user = await User.findById(req.user.id);
      if (user) wallet = buildWalletPayload(user);
    }
    const items = enrichItems(wallet);
    const grouped = {};
    for (const item of items) {
      if (!grouped[item.kind]) grouped[item.kind] = [];
      grouped[item.kind].push(item);
    }
    return res.json({
      items,
      grouped,
      frames: grouped.frame || [],
      backgrounds: grouped.background || [],
      accentThemes: grouped.accent_theme || [],
      certificateThemes: grouped.certificate_theme || [],
      perks: grouped.perk || [],
      practicePacks: grouped.practice_pack || [],
      sparksBalance: wallet?.sparksBalance ?? null,
      sparksEarnedTotal: wallet?.sparksEarnedTotal ?? null,
      region: wallet?.region ?? "",
      hintTokens: wallet?.hintTokens ?? null,
      streakFreezes: wallet?.streakFreezes ?? null,
      ownedCosmetics: wallet?.ownedCosmetics || [],
      unlockedPracticePacks: wallet?.unlockedPracticePacks || [],
      equippedFrame: wallet?.equippedFrame || DEFAULT_FRAME,
      equippedBackground: wallet?.equippedBackground || DEFAULT_BACKGROUND,
      equippedAccentTheme: wallet?.equippedAccentTheme || DEFAULT_ACCENT_THEME,
      equippedCertificateTheme: wallet?.equippedCertificateTheme || DEFAULT_CERTIFICATE_THEME,
    });
  } catch (error) {
    return next(error);
  }
}

async function handleStorePurchase(req, res, next) {
  try {
    const itemId = req.body?.itemId;
    const kind = req.body?.kind;
    const item = kind ? getRewardsItem(kind, itemId) : getRewardsItem(null, itemId);
    if (!item) {
      return res.status(404).json({ message: "Mahsulot topilmadi.", code: "STORE_ITEM_NOT_FOUND" });
    }

    if (item.kind === "perk") {
      return purchasePerk(req, res, item);
    }

    const isPack = item.kind === "practice_pack";
    const atCapFilter = {};
    const updated = await User.findOneAndUpdate(
      {
        _id: req.user.id,
        sparksBalance: { $gte: item.priceSparks },
        ...(isPack
          ? { "perks.unlockedPracticePacks": { $ne: item.id } }
          : { "profile.ownedCosmetics": { $ne: item.id } }),
        ...atCapFilter,
      },
      {
        $inc: { sparksBalance: -item.priceSparks },
        ...(isPack
          ? { $push: { "perks.unlockedPracticePacks": item.id } }
          : { $push: { "profile.ownedCosmetics": item.id } }),
      },
      { new: true, runValidators: true },
    );

    if (!updated) {
      const user = await User.findById(req.user.id);
      if (!user) return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
      const wallet = buildWalletPayload(user);
      const alreadyOwned = isPack
        ? wallet.unlockedPracticePacks.includes(item.id)
        : wallet.ownedCosmetics.includes(item.id);
      if (alreadyOwned) {
        return res.status(409).json({ message: "Bu mahsulot allaqachon sotib olingan.", code: "STORE_ITEM_ALREADY_OWNED" });
      }
      return res.status(400).json({ message: "Uchqunlar yetarli emas.", code: "INSUFFICIENT_SPARKS" });
    }

    const wallet = buildWalletPayload(updated);
    const transaction = await SparkTransaction.create({
      user: updated._id || req.user.id,
      type: "store_purchase",
      amount: -item.priceSparks,
      balanceAfter: wallet.sparksBalance,
      sourceType: "store_item",
      sourceId: item.id,
      metadata: { kind: item.kind, itemId: item.id },
    });

    return res.status(201).json({
      item,
      ...wallet,
      transaction: serializeTransaction(transaction),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "Bu mahsulot allaqachon sotib olingan.", code: "STORE_ITEM_ALREADY_OWNED" });
    }
    return next(error);
  }
}

async function purchasePerk(req, res, item) {
  const isHint = item.id === "hint_token";
  const capField = isHint ? "perks.hintTokens" : "perks.streakFreezes";
  const cap = isHint ? MAX_HINT_TOKENS : MAX_STREAK_FREEZES;

  const updated = await User.findOneAndUpdate(
    {
      _id: req.user.id,
      sparksBalance: { $gte: item.priceSparks },
      [capField]: { $lt: cap },
    },
    {
      $inc: {
        sparksBalance: -item.priceSparks,
        [capField]: 1,
      },
    },
    { new: true, runValidators: true },
  );

  if (!updated) {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    const wallet = buildWalletPayload(user);
    const current = isHint ? wallet.hintTokens : wallet.streakFreezes;
    if (current >= cap) {
      return res.status(400).json({ message: "Maksimal chegaraga yetildi.", code: "PERK_CAP_REACHED" });
    }
    return res.status(400).json({ message: "Uchqunlar yetarli emas.", code: "INSUFFICIENT_SPARKS" });
  }

  const wallet = buildWalletPayload(updated);
  const transaction = await SparkTransaction.create({
    user: updated._id || req.user.id,
    type: "store_purchase",
    amount: -item.priceSparks,
    balanceAfter: wallet.sparksBalance,
    sourceType: "store_item",
    sourceId: item.id,
    metadata: { kind: item.kind, itemId: item.id },
  });
  return res.status(201).json({
    item,
    ...wallet,
    transaction: serializeTransaction(transaction),
  });
}

// POST /api/store/purchase
export async function purchaseItem(req, res, next) {
  return handleStorePurchase(req, res, next);
}

const EQUIP_RESETS = {
  frame: DEFAULT_FRAME,
  background: DEFAULT_BACKGROUND,
  accent_theme: DEFAULT_ACCENT_THEME,
  certificate_theme: DEFAULT_CERTIFICATE_THEME,
};
const EQUIP_FIELDS = {
  frame: "profile.equippedFrame",
  background: "profile.equippedBackground",
  accent_theme: "profile.equippedAccentTheme",
  certificate_theme: "profile.equippedCertificateTheme",
};

// PATCH /api/store/equip
export async function equipItem(req, res, next) {
  try {
    const { kind, itemId } = req.body || {};
    if (!Object.keys(EQUIP_FIELDS).includes(kind) || typeof itemId !== "string" || !itemId) {
      return res.status(400).json({ message: "kind va itemId majburiy." });
    }

    const field = EQUIP_FIELDS[kind];
    const isReset = itemId === EQUIP_RESETS[kind];
    const item = getRewardsItem(kind, itemId);

    if (!isReset) {
      if (!item) {
        return res.status(404).json({ message: "Mahsulot topilmadi.", code: "STORE_ITEM_NOT_FOUND" });
      }
      if (item.priceSparks > 0) {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
        if (!cosmeticsOf(user).ownedCosmetics.includes(item.id)) {
          return res.status(403).json({ message: "Mahsulot avval sotib olinishi kerak.", code: "STORE_ITEM_NOT_OWNED" });
        }
      }
    } else if (itemId !== EQUIP_RESETS[kind]) {
      return res.status(404).json({ message: "Mahsulot topilmadi.", code: "STORE_ITEM_NOT_FOUND" });
    }

    const updated = await User.findOneAndUpdate(
      { _id: req.user.id },
      { $set: { [field]: itemId } },
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(404).json({ message: "Foydalanuvchi topilmadi." });

    return res.json({
      item: item || null,
      kind,
      ...buildWalletPayload(updated),
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/store/practice-packs/:packId
export async function getPracticePackContent(req, res, next) {
  try {
    const packId = req.params?.packId;
    const lang = typeof req.query?.lang === "string" ? req.query.lang.trim().toLowerCase() : "en";
    const pack = getPracticePack(packId, lang);
    if (!pack) {
      return res.status(404).json({ message: "Praktika to‘plami topilmadi.", code: "STORE_ITEM_NOT_FOUND" });
    }
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    if (!perksOf(user).unlockedPracticePacks.includes(packId)) {
      return res.status(403).json({ message: "Bu praktika to‘plami hali ochilmagan.", code: "PRACTICE_PACK_LOCKED" });
    }
    return res.json({ pack });
  } catch (error) {
    return next(error);
  }
}

export function toPublicLeaderEntry(user, rank, currentUserId) {
  const profile = sanitizeProfile(user?.profile);
  const cosmetics = cosmeticsOf(user);
  const entry = {
    rank,
    name: user.name,
    region: typeof user.region === "string" ? user.region : "",
    sparksEarnedTotal: Number(user.sparksEarnedTotal) || 0,
    equippedFrame: cosmetics.equippedFrame,
    equippedBackground: cosmetics.equippedBackground,
    equippedAccentTheme: cosmetics.equippedAccentTheme,
    equippedCertificateTheme: cosmetics.equippedCertificateTheme,
    avatarColor: profile.avatarColor,
    avatarIcon: profile.avatarIcon,
  };
  if (currentUserId) {
    entry.isCurrentUser = String(user._id || user.id || "") === String(currentUserId);
  }
  return entry;
}

// GET /api/leaderboard?region=&page=&limit=
export async function listLeaderboard(req, res, next) {
  try {
    const pagination = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
    const region = typeof req.query?.region === "string" ? req.query.region.trim().slice(0, 60) : "";
    const filter = { role: "student" };
    if (region) filter.region = region;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("name region sparksEarnedTotal profile")
        .sort({ sparksEarnedTotal: -1, createdAt: 1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      User.countDocuments(filter),
    ]);

    const currentUserId = req.user?.id || null;
    const leaders = users.map((user, index) =>
      toPublicLeaderEntry(user, pagination.skip + index + 1, currentUserId),
    );

    let currentUser = null;
    let currentUserRank = null;
    if (currentUserId) {
      const me = await User.findById(currentUserId);
      if (me) {
        const earnedTotal = Number(me.sparksEarnedTotal) || 0;
        const above = await User.countDocuments({
          ...filter,
          sparksEarnedTotal: { $gt: earnedTotal },
        });
        currentUserRank = above + 1;
        currentUser = {
          ...toPublicLeaderEntry(me, currentUserRank, currentUserId),
          isCurrentUser: true,
        };
      }
    }

    let regions = [];
    try {
      if (typeof User.distinct === "function") {
        const values = await User.distinct("region", {
          role: "student",
          region: { $nin: ["", null] },
        });
        regions = [...new Set((values || []).filter((value) => typeof value === "string" && value))].sort();
      }
    } catch {
      regions = [];
    }

    return res.json({
      leaders,
      ...buildPaginatedResponse(leaders, total, pagination),
      regions,
      frameIds: FRAME_IDS,
      backgroundIds: BACKGROUND_IDS,
      accentThemeIds: ACCENT_THEME_IDS,
      certificateThemeIds: CERTIFICATE_THEME_IDS,
      currentUser,
      currentUserRank,
    });
  } catch (error) {
    return next(error);
  }
}

// Backwards-compatible alias for the earlier handler name.
export const listShopItems = listStoreItems;
