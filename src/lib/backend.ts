// Legacy cooldown key from older builds. It blocked database reads for 90 seconds
// after a single failed request, so a new device could show stale or empty data.
const LEGACY_BACKEND_COOLDOWN_KEY = "target_backend_cooldown_until";

const CONNECTIVITY_ERROR_SNIPPETS = [
  "failed to fetch",
  "networkerror",
  "network request failed",
  "load failed",
  "connection timeout",
  "connection terminated due to connection timeout",
  "fetch failed",
  "status 544",
  "failed to run sql query",
];

export const BACKEND_CACHE_KEYS = {
  legacyExams: "target_backend_cache_exams",
  notices: "target_backend_cache_notices",
  sections: "target_backend_cache_sections",
  subjects: "target_backend_cache_subjects",
  categories: "target_backend_cache_categories",
  reminders: "target_backend_cache_reminders",
  eventBanners: "target_backend_cache_event_banners",
} as const;

function canUseStorage() {
  return typeof window !== "undefined"&& typeof window.localStorage !== "undefined";
}

export function clearLegacyBackendCooldown() {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(LEGACY_BACKEND_COOLDOWN_KEY);
  } catch { /* storage may be unavailable */ }
}

export function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;

  if (error && typeof error === "object"&& "message"in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }

  return "Unknown error";
}

export function isBackendConnectivityError(error: unknown) {
  const message = getErrorMessage(error).toLowerCase();
  return CONNECTIVITY_ERROR_SNIPPETS.some((snippet) => message.includes(snippet));
}

export function toUserFacingError(error: unknown, action = "এই কাজ") {
  if (error instanceof Error && "__targetFriendly"in error) {
    return error;
  }

  if (!isBackendConnectivityError(error)) {
    return error instanceof Error ? error : new Error(getErrorMessage(error));
  }

  const friendlyError = new Error(
    `Backend সাময়িকভাবে unavailable, তাই ${action} সম্পন্ন করা যাচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।`
  ) as Error & { __targetFriendly?: boolean };
  friendlyError.__targetFriendly = true;
  return friendlyError;
}

export function readCachedData<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeCachedData<T>(key: string, data: T) {
  if (!canUseStorage()) return;

  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}

/**
 * Always reads fresh data from the database first. Browser cache is used only
 * when the database is unreachable. A failed request never blocks later reads.
 */
export async function withBackendReadFallback<T>(
  fetcher: () => Promise<T>,
  fallback: () => T,
  onSuccess?: (data: T) => void,
): Promise<T> {
  try {
    const data = await fetcher();
    onSuccess?.(data);
    return data;
  } catch (error) {
    if (!isBackendConnectivityError(error)) {
      throw error;
    }

    return fallback();
  }
}

export async function withBackendWrite<T>(
  operation: () => Promise<T>,
  options?: {
    action?: string;
    suppressConnectivityError?: boolean;
  },
): Promise<T | null> {
  try {
    return await operation();
  } catch (error) {
    if (!isBackendConnectivityError(error)) {
      throw error instanceof Error ? error : new Error(getErrorMessage(error));
    }

    if (options?.suppressConnectivityError) {
      return null;
    }

    throw toUserFacingError(error, options?.action);
  }
}
