import type { IntlShape } from 'react-intl';
import { formatCacheRate, statusMessage } from '@/features/popup/status';
import type { StatusMessage } from '@/features/popup/status';
import type { MultiTabSummary } from '@/features/popup/selected-tabs';
import type { TabStatus } from '@/features/translate/types';

export function resolveStatusMessage(
  status: TabStatus,
  tabCount: number,
): StatusMessage {
  const rate = formatCacheRate(status.cacheHits, status.cacheLookups);
  return statusMessage(status.active, tabCount, rate);
}

export function formatStatusMessage(
  intl: IntlShape,
  message: StatusMessage,
): string {
  return intl.formatMessage({ id: message.id }, message.values);
}

export function contentScriptUnavailableMessage(
  intl: IntlShape,
  detail: string,
): string {
  return intl.formatMessage({ id: 'popup.contentScriptUnavailable' }, { detail });
}

export function noTranslatableTabsMessage(
  intl: IntlShape,
  restrictedCount: number,
): string {
  return intl.formatMessage({
    id: restrictedCount > 0 ? 'popup.restrictedPage' : 'popup.noSelectedTabs',
  });
}

export function skippedRestrictedMessage(intl: IntlShape, count: number): string {
  return intl.formatMessage({ id: 'popup.skippedRestrictedTabs' }, { count });
}

export function startedTabsMessage(
  intl: IntlShape,
  summary: MultiTabSummary,
  total: number,
): string {
  return intl.formatMessage(
    { id: 'popup.startedTabs' },
    { started: summary.started, total },
  );
}

export function restoredTabsMessage(
  intl: IntlShape,
  summary: MultiTabSummary,
  total: number,
): string {
  return intl.formatMessage(
    { id: 'popup.restoredTabs' },
    { started: summary.started, total },
  );
}

type CompletedTabsMessageId = 'popup.summarizedTabs' | 'popup.copiedTabs';

export function completedTabsMessage(
  intl: IntlShape,
  summary: MultiTabSummary,
  total: number,
  id: CompletedTabsMessageId,
): string {
  return intl.formatMessage({ id }, { started: summary.started, total });
}

export function actionErrorText(
  intl: IntlShape,
  summary: MultiTabSummary,
  total: number,
  restrictedCount: number,
  completedId: CompletedTabsMessageId,
): string {
  const prefix = summary.started > 0
    ? `${completedTabsMessage(intl, summary, total, completedId)} `
    : '';
  const skipped = restrictedCount > 0
    ? ` ${skippedRestrictedMessage(intl, restrictedCount)}`
    : '';
  return `${prefix}${summary.firstError ?? ''}${skipped}`;
}
