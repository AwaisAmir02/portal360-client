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
  description?: string;
  monthlyPrice?: number;
  annualPrice?: number;
  price?: string;
  features?: string[];
  addons?: Addon[];
  mostPopular?: boolean;
  discountPercentage?: number;
  billingInterval?: string;
  userLimitMin?: number;
  userLimitMax?: number | null;
};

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
  const arr =
    Array.isArray(raw) ? raw : (raw as any)?.addons ?? (raw as any)?.data ?? (raw as any)?.result;
  if (!Array.isArray(arr)) return undefined;

  const next = arr
    .map((a: any) => {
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
        price: Number.isFinite(priceNumber as any) ? (priceNumber as number) : undefined,
      } satisfies Addon;
    })
    .filter(Boolean);

  return next as Addon[];
}

export function normalizePlans(payload: any): Plan[] {
  // Swagger sample for `GET /api/billing/plans`:
  // { success, message, data: [ { code, name, features: [{ key, limitValue }] } ] }
  const raw =
    Array.isArray(payload)
      ? payload
      : payload?.plans ??
        payload?.data ??
        payload?.result ??
        payload;
  const arr = Array.isArray(raw) ? raw : null;
  if (!arr) return [];

  return arr
    .map((p: any) => {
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
            .map((f: any) => {
              if (f && typeof f === "object") {
                const key =
                  toStringOrUndefined(f.key ?? f.code ?? f.name ?? f.featureKey) ??
                  undefined;
                const limitValue =
                  f.limitValue ?? f.limit_value ?? f.limit ?? f.value;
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

      const { min: userLimitMin, max: userLimitMax } = parseUsers(
        p?.limits?.users ?? p?.limits?.userLimit ?? p?.limits?.userLimitMax,
      );

      const monthlyPrice =
        typeof p?.monthlyPrice === "number" ? p.monthlyPrice : Number(p?.monthlyPrice);
      const annualPrice =
        typeof p?.annualPrice === "number" ? p.annualPrice : Number(p?.annualPrice);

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
        code: toStringOrUndefined(p?.code),
        name,
        description,
        price,
        features,
        addons: normalizeAddons(p?.addons ?? p?.addOns ?? p?.addonOptions),
        mostPopular,
        monthlyPrice: Number.isFinite(monthlyPrice) ? monthlyPrice : undefined,
        annualPrice: Number.isFinite(annualPrice) ? annualPrice : undefined,
        discountPercentage:
          typeof p?.discountPercentage === "number"
            ? p.discountPercentage
            : p?.discountPercentage !== undefined
              ? Number(p.discountPercentage)
              : undefined,
        billingInterval,
        userLimitMin: userLimitMin !== undefined ? userLimitMin : undefined,
        userLimitMax: userLimitMax !== undefined ? userLimitMax : undefined,
      } satisfies Plan;
    })
    .filter(Boolean) as Plan[];
}

