import type { ProLicenseRecord, WorkspaceState } from '../domain/types';
import { createInitialWorkspaceState } from '../domain/sampleCatalog';
import { createDefaultChannelPresets, DEFAULT_GUARDRAILS } from '../domain/marginEngine';
import { validateProLicenseKey } from '../domain/licenseKey';
import { clearAllLocalMedia } from './localMediaStore';

export const WORKSPACE_STORAGE_KEY = 'stockistsheet.workspace.v1';
export const PRO_LICENSE_STORAGE_KEY = 'stockistsheet.proLicense.v1';

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return createInitialWorkspaceState();
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createInitialWorkspaceState();
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    const defaults = createInitialWorkspaceState();
    return {
      version: 1,
      brand: { ...defaults.brand, ...(parsed.brand ?? {}) },
      skus: Array.isArray(parsed.skus) ? parsed.skus : defaults.skus,
      channelPresets: {
        ...createDefaultChannelPresets(),
        ...(parsed.channelPresets ?? {}),
      },
      activeChannelId: parsed.activeChannelId ?? defaults.activeChannelId,
      guardrails: { ...DEFAULT_GUARDRAILS, ...(parsed.guardrails ?? {}) },
      selectedTheme: parsed.selectedTheme ?? defaults.selectedTheme,
      paperSize: parsed.paperSize ?? defaults.paperSize,
    };
  } catch {
    return createInitialWorkspaceState();
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded — handled gracefully
  }
}

export function loadProLicense(): ProLicenseRecord | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PRO_LICENSE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProLicenseRecord>;
    if (typeof parsed.key === 'string' && validateProLicenseKey(parsed.key).valid) {
      return {
        key: parsed.key,
        activatedAtIso: parsed.activatedAtIso ?? new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveProLicense(record: ProLicenseRecord | null): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    if (record) {
      window.localStorage.setItem(PRO_LICENSE_STORAGE_KEY, JSON.stringify(record));
    } else {
      window.localStorage.removeItem(PRO_LICENSE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

/**
 * Permanently wipes BOTH localStorage and IndexedDB for StockistSheet (C2-C9).
 */
export async function clearAllLocalData(): Promise<void> {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    window.localStorage.removeItem(PRO_LICENSE_STORAGE_KEY);
  }
  await clearAllLocalMedia();
}
