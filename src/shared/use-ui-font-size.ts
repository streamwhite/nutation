import { useEffect } from 'react';
import { browser } from 'wxt/browser';
import { STORAGE_KEYS } from '@/shared/constants';
import { loadSettings, parseSettings } from '@/shared/settings';
import { applyUiFontSize } from '@/shared/ui-font-size';

/** Applies the configured interface font size and follows storage changes. */
export function useUiFontSize(): void {
  useEffect(() => {
    let cancelled = false;

    void loadSettings()
      .then((settings) => {
        if (!cancelled) {
          applyUiFontSize(settings.uiFontSizePx);
        }
      })
      .catch(() => undefined);

    const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
      changes,
      areaName,
    ) => {
      const change = changes[STORAGE_KEYS.SETTINGS];
      if (areaName !== 'local' || !change?.newValue) {
        return;
      }
      applyUiFontSize(parseSettings(change.newValue).uiFontSizePx);
    };

    browser.storage.onChanged.addListener(listener);
    return () => {
      cancelled = true;
      browser.storage.onChanged.removeListener(listener);
      document.documentElement.style.fontSize = '';
    };
  }, []);
}
