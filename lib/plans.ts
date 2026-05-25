export type Addon = {
  id: string;
  name?: string;
  description?: string;
  price?: number;
};

export type Plan = {
  id: string;
  name?: string;
  code?: string;
  family?: string;
  description?: string;
  monthlyPrice?: number;
  annualPrice?: number;
  /** Admin list / strikethrough price per user (before promo). */
  launchPriceMonthly?: number;
  launchPriceAnnual?: number;
  /** Promo per-user price from plan limits (e.g. discountAmount). */
  promoUnitPriceMonthly?: number;
  promoUnitPriceAnnual?: number;
  /** GST / tax rate for checkout display (admin-controlled). */
  gstPercent?: number;
  currency?: string;
  price?: string;
  features?: string[];
  addons?: Addon[];
  mostPopular?: boolean;
  discountPercentage?: number;
  billingInterval?: string;
  userLimitMin?: number;
  userLimitMax?: number | null;
  clientsLimit?: number | null;
  portalSeatsLimit?: number | null;
  contactsLimit?: number | null;
  mailboxesLimit?: number | null;
  storageGbLimit?: number | null;
  aiCreditsLimit?: number | null;
  worksheetsLimit?: number | null;
  xeroFiles?: number | null;
  myobFiles?: number | null;
  quickbooksFiles?: number | null;
  signatureAllowance?: string;
  includedIntegrations?: string[];
  xpmAddonPriceMonthly?: number;
  trialDays?: number;
  recommendedUsersLabel?: string;
  /** Promo duration label from admin (e.g. `6_months`). */
  discountPeriod?: string;
  /** Full CMS feature rows for “show more” counts. */
  catalogFeatures?: Array<{
    name: string;
    displayName: string;
    category: string;
    value: string;
  }>;
};

type LooseRecord = Record<string, unknown>;

function asLooseRecord(value: unknown): LooseRecord | null {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as LooseRecord;
  }
  return null;
}

function toStringOrUndefined(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const s = String(value);
  return s.trim().length ? s : undefined;
}

function parseBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (!v) return undefined;
    return v === "true" || v === "1" || v === "yes";
  }
  if (typeof value === "number") {
    return value !== 0;
  }
  return undefined;
}

function parseNumberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || /unlimited/i.test(trimmed)) return null;
    const direct = Number(trimmed);
    if (Number.isFinite(direct)) return direct;
    const first = trimmed.match(/(\d+)/);
    if (first) {
      const parsed = Number(first[1]);
      return Number.isFinite(parsed) ? parsed : null;
    }
  }
  return null;
}

function parseStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const next = value
    .map((item) => toStringOrUndefined(item))
    .filter(Boolean) as string[];
  return next.length ? next : undefined;
}

function humanizeKey(key: string) {
  // Handles camelCase, PascalCase, and snake_case
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ");
  const words = spaced.trim().split(/\s+/);
  return words
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function normalizeFeaturesFromFeaturesJson(featuresJson: unknown): string[] {
  const obj = featuresJson as Record<string, unknown> | null;
  if (!obj || typeof obj !== "object") return [];

  return Object.entries(obj)
    .map(([k, v]) => {
      if (v === true) return humanizeKey(k);
      if (v === false || v === null || v === undefined) return null;
      if (typeof v === "string") {
        const s = v.trim();
        if (!s) return null;
        return `${humanizeKey(k)}: ${s}`;
      }
      return `${humanizeKey(k)}: ${String(v)}`;
    })
    .filter(Boolean) as string[];
}

function normalizeFeaturesFromLimits(limits: unknown): string[] {
  const obj = limits as Record<string, unknown> | null;
  if (!obj || typeof obj !== "object") return [];

  const preferredKeys = [
    "users",
    "clients",
    "workspaces",
    "storage",
    "contacts",
    "aiCredits",
  ] as const;

  const out: string[] = [];
  for (const key of preferredKeys) {
    const value = obj[key];
    if (value === null || value === undefined) continue;
    const s = String(value).trim();
    if (!s) continue;
    out.push(`${humanizeKey(String(key))}: ${s}`);
  }
  return out;
}

export function normalizeAddons(raw: unknown): Addon[] | undefined {
  // Swagger often wraps payload like: { success, message, data: [...] }
  const rawObj = raw && typeof raw === "object" ? (raw as LooseRecord) : null;
  const arr =
    Array.isArray(raw) ? raw : rawObj?.addons ?? rawObj?.data ?? rawObj?.result;
  if (!Array.isArray(arr)) return undefined;

  const next = arr
    .map((entry) => {
      const a = entry && typeof entry === "object" ? (entry as LooseRecord) : null;
      const id = toStringOrUndefined(a?.id ?? a?.addonId ?? a?.slug ?? a?.code);
      if (!id) return null;
      const priceNumber =
        typeof a?.price === "number"
          ? a.price
          : a?.price === null || a?.price === undefined
            ? undefined
            : Number(a?.price);
      return {
        id,
        name: toStringOrUndefined(a?.name ?? a?.title),
        description: toStringOrUndefined(a?.description ?? a?.shortDescription),
        price: typeof priceNumber === "number" && Number.isFinite(priceNumber) ? priceNumber : undefined,
      } satisfies Addon;
    })
    .filter(Boolean);

  return next as Addon[];
}

export function normalizePlans(payload: unknown): Plan[] {
  // Swagger sample for `GET /api/billing/plans`:
  // { success, message, data: [ { code, name, features: [{ key, limitValue }] } ] }
  const envelope = asLooseRecord(
    Array.isArray(payload) ? undefined : payload,
  );
  const raw = Array.isArray(payload)
    ? payload
    : (envelope?.plans ?? envelope?.data ?? envelope?.result ?? payload);
  const arr = Array.isArray(raw) ? raw : null;
  if (!arr) return [];

  return arr
    .map((entry) => {
      const p = entry && typeof entry === "object" ? (entry as LooseRecord) : null;
      const id = toStringOrUndefined(p?.id ?? p?.planId ?? p?.slug ?? p?.code);
      if (!id) return null;

      const mostPopular =
        parseBoolean(p?.mostPopular) ??
        parseBoolean(p?.popular) ??
        parseBoolean(p?.isMostPopular) ??
        parseBoolean(p?.isPopular) ??
        undefined;

      const featuresFromJson = normalizeFeaturesFromFeaturesJson(p?.featuresJson);
      const featuresFromLimits = normalizeFeaturesFromLimits(p?.limits);

      // Backward compatible fallback for older API shapes
      const featuresLegacyRaw =
        p?.features ?? p?.featureList ?? p?.limits ?? p?.bullets;
      const featuresLegacy: string[] = (() => {
        if (Array.isArray(featuresLegacyRaw)) {
          return featuresLegacyRaw
            .map((featureEntry) => {
              const f =
                featureEntry && typeof featureEntry === "object"
                  ? (featureEntry as LooseRecord)
                  : featureEntry;
              if (f && typeof f === "object") {
                const key =
                  toStringOrUndefined(
                    (f as LooseRecord).key ??
                      (f as LooseRecord).code ??
                      (f as LooseRecord).name ??
                      (f as LooseRecord).featureKey,
                  ) ??
                  undefined;
                const limitValue =
                  (f as LooseRecord).limitValue ??
                  (f as LooseRecord).limit_value ??
                  (f as LooseRecord).limit ??
                  (f as LooseRecord).value;
                const limitStr =
                  limitValue === undefined || limitValue === null
                    ? undefined
                    : String(limitValue);
                if (!key) return null;
                if (limitStr === undefined) return key;
                return `${key}: ${limitStr}`;
              }
              return toStringOrUndefined(f);
            })
            .filter(Boolean) as string[];
        }

        if (featuresLegacyRaw && typeof featuresLegacyRaw === "object") {
          return Object.entries(featuresLegacyRaw)
            .slice(0, 8)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .filter(Boolean);
        }

        return [];
      })();

      const features =
        featuresFromJson.length || featuresFromLimits.length
          ? [...featuresFromJson, ...featuresFromLimits]
          : featuresLegacy;

      const name = toStringOrUndefined(p?.name ?? p?.title);
      const description = toStringOrUndefined(
        p?.description ?? p?.shortDescription ?? p?.summary,
      );

      const billingInterval = toStringOrUndefined(p?.billingInterval);
      // Extract seat capacity from `limits.users` (e.g. "1-25", "Unlimited")
      const parseUsers = (raw: unknown): { min?: number; max?: number | null } => {
        if (raw === null || raw === undefined) return {};
        const s = String(raw).trim();
        if (!s) return {};
        if (/unlimited/i.test(s)) return { max: null, min: 0 };
        const range = s.match(/^(\d+)\s*-\s*(\d+)$/);
        if (range) {
          const min = Number(range[1]);
          const max = Number(range[2]);
          if (Number.isFinite(min) && Number.isFinite(max)) return { min, max };
        }
        const single = s.match(/^(\d+)$/);
        if (single) {
          const n = Number(single[1]);
          if (Number.isFinite(n)) return { min: n, max: n };
        }
        return {};
      };

      const limits = asLooseRecord(p?.limits);
      const featuresJsonRec = asLooseRecord(p?.featuresJson);

      const { min: userLimitMin, max: userLimitMax } = parseUsers(
        limits?.users ?? limits?.userLimit ?? limits?.userLimitMax,
      );
      const code = toStringOrUndefined(p?.code);
      const family = code?.replace(/_(monthly|yearly)$/i, "");
      const clientsLimit = parseNumberOrNull(limits?.clients ?? limits?.maxClients);
      const portalSeatsLimit = parseNumberOrNull(
        limits?.clientsWithPortalAccess ?? limits?.maxClientsWithPortalAccess,
      );
      const contactsLimit = parseNumberOrNull(limits?.contacts ?? limits?.maxContacts);
      const mailboxesLimit = parseNumberOrNull(limits?.mailboxes ?? limits?.maxMailboxes);
      const storageGbLimit = parseNumberOrNull(limits?.storageGB ?? limits?.maxStorageGB);
      const aiCreditsLimit = parseNumberOrNull(limits?.aiCredits);
      const worksheetsLimit = parseNumberOrNull(
        limits?.worksheets ?? limits?.maxWorksheets,
      );
      const xeroFiles = parseNumberOrNull(
        limits?.xeroFiles ?? limits?.xeroCompanyFiles,
      );
      const myobFiles = parseNumberOrNull(limits?.myobFiles);
      const quickbooksFiles = parseNumberOrNull(limits?.quickbooksFiles);
      const signatureAllowance =
        toStringOrUndefined(
          limits?.signatureAllowance ?? limits?.maxESignDocuments,
        ) ?? undefined;
      const includedIntegrations =
        parseStringArray(limits?.includedIntegrations) ??
        (toStringOrUndefined(featuresJsonRec?.Integrations)?.toLowerCase() === "all"
          ? ["Xero", "MYOB", "QuickBooks"]
          : undefined);
      const trialDays = parseNumberOrNull(limits?.trialDays) ?? undefined;
      const xpmAddonPriceMonthly =
        parseNumberOrNull(limits?.xpmAddonPriceMonthly) ?? undefined;
      const recommendedUsersLabel = toStringOrUndefined(
        limits?.recommendedUsersLabel,
      );

      const monthlyPrice =
        typeof p?.monthlyPrice === "number" ? p.monthlyPrice : Number(p?.monthlyPrice);
      const annualPrice =
        typeof p?.annualPrice === "number" ? p.annualPrice : Number(p?.annualPrice);
      const launchPriceMonthly =
        typeof p?.launchPriceMonthly === "number"
          ? p.launchPriceMonthly
          : Number(p?.launchPriceMonthly);
      const launchPriceAnnual =
        typeof p?.launchPriceAnnual === "number"
          ? p.launchPriceAnnual
          : Number(p?.launchPriceAnnual);
      const stripeLimits = asLooseRecord(limits?.stripe);
      const promoUnitPriceMonthly = parseNumberOrNull(
        limits?.discountAmount ?? stripeLimits?.discountAmount,
      );
      const promoUnitPriceAnnual =
        billingInterval?.toLowerCase() === "annual" && promoUnitPriceMonthly !== null
          ? promoUnitPriceMonthly
          : promoUnitPriceMonthly !== null
            ? promoUnitPriceMonthly * 12
            : null;
      const discountPeriod = toStringOrUndefined(limits?.discountPeriod);
      const catalogFeaturesRaw = limits?.catalogFeatures;
      const catalogFeatures = Array.isArray(catalogFeaturesRaw)
        ? catalogFeaturesRaw
            .map((row) => {
              const rec = asLooseRecord(row);
              const name = toStringOrUndefined(rec?.name);
              const displayName = toStringOrUndefined(rec?.displayName);
              const category = toStringOrUndefined(rec?.category);
              const value = toStringOrUndefined(rec?.value);
              if (!name || !displayName || !value) return null;
              return {
                name,
                displayName,
                category: category ?? "features",
                value,
              };
            })
            .filter(
              (
                row,
              ): row is {
                name: string;
                displayName: string;
                category: string;
                value: string;
              } => row !== null,
            )
        : undefined;
      const gstPercent =
        parseNumberOrNull(limits?.gstPercent ?? limits?.gstRatePercent) ??
        parseNumberOrNull(asLooseRecord(p?.limits)?.gstPercent);
      const currency =
        toStringOrUndefined(stripeLimits?.currency ?? limits?.currency)?.toUpperCase() ??
        "AUD";

      const price = (() => {
        if (billingInterval?.toLowerCase() === "annual") {
          if (Number.isFinite(annualPrice)) {
            return `$${String(annualPrice)}/yr`;
          }
        }
        if (Number.isFinite(monthlyPrice)) {
          return `$${String(monthlyPrice)}/mo`;
        }
        if (Number.isFinite(annualPrice)) {
          return `$${String(annualPrice)}/yr`;
        }
        const fallback =
          toStringOrUndefined(p?.price ?? p?.cost ?? p?.priceCents) ??
          undefined;
        return fallback ? `$${fallback}` : undefined;
      })();

      return {
        id,
        code,
        family,
        name,
        description,
        price,
        features,
        addons: normalizeAddons(p?.addons ?? p?.addOns ?? p?.addonOptions),
        mostPopular,
        monthlyPrice: Number.isFinite(monthlyPrice) ? monthlyPrice : undefined,
        annualPrice: Number.isFinite(annualPrice) ? annualPrice : undefined,
        launchPriceMonthly: Number.isFinite(launchPriceMonthly) ? launchPriceMonthly : undefined,
        launchPriceAnnual: Number.isFinite(launchPriceAnnual) ? launchPriceAnnual : undefined,
        promoUnitPriceMonthly:
          promoUnitPriceMonthly !== null && promoUnitPriceMonthly > 0
            ? promoUnitPriceMonthly
            : undefined,
        promoUnitPriceAnnual:
          promoUnitPriceAnnual !== null && promoUnitPriceAnnual > 0
            ? promoUnitPriceAnnual
            : undefined,
        gstPercent: gstPercent !== null ? gstPercent : undefined,
        currency,
        discountPercentage:
          typeof p?.discountPercentage === "number"
            ? p.discountPercentage
            : p?.discountPercentage !== undefined
              ? Number(p.discountPercentage)
              : undefined,
        billingInterval,
        userLimitMin: userLimitMin !== undefined ? userLimitMin : undefined,
        userLimitMax: userLimitMax !== undefined ? userLimitMax : undefined,
        clientsLimit,
        portalSeatsLimit,
        contactsLimit,
        mailboxesLimit,
        storageGbLimit,
        aiCreditsLimit,
        worksheetsLimit,
        xeroFiles,
        myobFiles,
        quickbooksFiles,
        signatureAllowance,
        includedIntegrations,
        xpmAddonPriceMonthly,
        trialDays,
        recommendedUsersLabel,
        discountPeriod,
        catalogFeatures: catalogFeatures?.length ? catalogFeatures : undefined,
      } satisfies Plan;
    })
    .filter(Boolean) as Plan[];
}

/** Pick monthly/yearly variant for a plan family (onboarding + upgrades). */
export function resolvePlanIdForBillingCycle(
  plans: Plan[],
  planId: string,
  billingCycle: "monthly" | "annual",
): string {
  const picked = plans.find((p) => p.id === planId);
  if (!picked?.family || picked.family === "discovery") return planId;
  const exactCode =
    billingCycle === "annual" ? `${picked.family}_yearly` : `${picked.family}_monthly`;
  return (
    plans.find((p) => p.code === exactCode)?.id ??
    plans.find(
      (p) => p.family === picked.family && p.billingInterval === billingCycle,
    )?.id ??
    planId
  );
}

export function planSupportsUserCount(plan: Plan, requestedUsers: number): boolean {
  if (plan.userLimitMax === null) return true;
  if (typeof plan.userLimitMax !== "number") return false;
  return requestedUsers <= plan.userLimitMax;
}

export function pickRecommendedPlan(plans: Plan[], requestedUsers: number): Plan | null {
  const supported = plans
    .filter((p) => planSupportsUserCount(p, requestedUsers))
    .sort((a, b) => {
      const aMax = a.userLimitMax ?? Number.MAX_SAFE_INTEGER;
      const bMax = b.userLimitMax ?? Number.MAX_SAFE_INTEGER;
      return aMax - bMax;
    });
  if (!supported.length) return plans[plans.length - 1] ?? null;
  return supported[0] ?? null;
}
