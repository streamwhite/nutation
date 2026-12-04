import { isRestrictedUrl } from '@/features/content-script/recover';
import { PAGE_INFO_TABS_SEPARATOR } from '@/shared/constants';

export type PopupTab = {
  id: number;
  url: string;
};

export type TabOutcome<T> =
  | { ok: true; tabId: number; value: T }
  | { ok: false; tabId: number; error: string };

export type MultiTabResult =
  | { ok: true; tabId: number }
  | { ok: false; tabId: number; error: string };

export type MultiTabSummary = {
  started: number;
  failed: number;
  firstError: string | null;
  firstFailedTabId: number | null;
};

export function normalizePopupTabs(
  tabs: Array<{ id?: number; url?: string | null }>,
): PopupTab[] {
  return tabs
    .filter((tab): tab is { id: number; url?: string | null } => typeof tab.id === 'number')
    .map((tab) => ({ id: tab.id, url: tab.url ?? '' }));
}

export function partitionTranslatableTabs(tabs: PopupTab[]): {
  translatable: PopupTab[];
  restricted: PopupTab[];
} {
  const translatable: PopupTab[] = [];
  const restricted: PopupTab[] = [];
  for (const tab of tabs) {
    if (isRestrictedUrl(tab.url)) {
      restricted.push(tab);
    } else {
      translatable.push(tab);
    }
  }
  return { translatable, restricted };
}

export function summarizeMultiTabResults(results: MultiTabResult[]): MultiTabSummary {
  let started = 0;
  let failed = 0;
  let firstError: string | null = null;
  let firstFailedTabId: number | null = null;

  for (const result of results) {
    if (result.ok) {
      started += 1;
      continue;
    }
    failed += 1;
    if (!firstError) {
      firstError = result.error;
      firstFailedTabId = result.tabId;
    }
  }

  return { started, failed, firstError, firstFailedTabId };
}

export function toMultiTabResult<T extends { ok: boolean; error?: string }>(
  outcome: TabOutcome<T>,
): MultiTabResult {
  if (!outcome.ok) {
    return { ok: false, tabId: outcome.tabId, error: outcome.error };
  }
  if (!outcome.value.ok) {
    return { ok: false, tabId: outcome.tabId, error: outcome.value.error ?? '' };
  }
  return { ok: true, tabId: outcome.tabId };
}

export function joinPageInfoTexts(texts: string[]): string {
  return texts
    .map((text) => text.trim())
    .filter(Boolean)
    .join(PAGE_INFO_TABS_SEPARATOR);
}
