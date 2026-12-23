export const CONSENT_STORAGE_KEY = 'ask_studio_privacy_consent_v1';
export const CONSENT_POLICY_VERSION = '1.0';

export interface ConsentPreferences {
  necessary: true;
  externalMedia: boolean;
  analytics: boolean;
}

export interface StoredConsent {
  version: string;
  timestamp: string;
  preferences: ConsentPreferences;
}

export function loadStoredConsent(): StoredConsent | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredConsent;
    if (
      !parsed ||
      parsed.version !== CONSENT_POLICY_VERSION ||
      typeof parsed.timestamp !== 'string' ||
      !parsed.preferences
    ) {
      return null;
    }
    return {
      version: parsed.version,
      timestamp: parsed.timestamp,
      preferences: {
        necessary: true,
        externalMedia: Boolean(parsed.preferences.externalMedia),
        analytics: Boolean(parsed.preferences.analytics),
      },
    };
  } catch {
    return null;
  }
}

export async function saveConsentPreferences(preferences: Omit<ConsentPreferences, 'necessary'>): Promise<StoredConsent> {
  const record: StoredConsent = {
    version: CONSENT_POLICY_VERSION,
    timestamp: new Date().toISOString(),
    preferences: {
      necessary: true,
      externalMedia: Boolean(preferences.externalMedia),
      analytics: Boolean(preferences.analytics),
    },
  };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('ask:consent-updated', { detail: record }));

  // Best-effort audit receipt when Node CMS backend is running
  try {
    await fetch('/api/privacy/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        policyVersion: record.version,
        preferences: record.preferences,
      }),
    });
  } catch {
    // Static deployment mode — local preference still enforced
  }
  return record;
}

export function reopenConsentBanner() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('ask:consent-open'));
}
