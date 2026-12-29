import type { WorkspaceState } from '../domain/types';
import { createInitialWorkspaceState } from '../domain/sampleCatalog';
import { createDefaultChannelPresets, DEFAULT_GUARDRAILS } from '../domain/marginEngine';
import { clearLicenseStorage } from '../checkout/checkout-kit';
import { STOCKISTSHEET_PRODUCT_SLUG } from '../checkout/config';
import { clearAllLocalMedia } from './localMediaStore';

export const WORKSPACE_STORAGE_KEY = 'stockistsheet.workspace.v1';
export const LEGACY_PRO_LICENSE_STORAGE_KEY = 'stockistsheet.proLicense.v1';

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

/**
 * Permanently wipes BOTH localStorage (workspace, checkout-kit license, legacy license)
 * and IndexedDB media for StockistSheet (C2-C9, RIG-35 §3.2).
 */
export async function clearAllLocalData(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'> | null
): Promise<void> {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
        ? window.localStorage
        : null;
  if (targetStorage) {
    targetStorage.removeItem(WORKSPACE_STORAGE_KEY);
    targetStorage.removeItem(LEGACY_PRO_LICENSE_STORAGE_KEY);
    clearLicenseStorage(STOCKISTSHEET_PRODUCT_SLUG, targetStorage);
  }
  await clearAllLocalMedia();
}
