import { createIntl, createIntlCache } from 'react-intl';
import { describe, expect, it } from 'vitest';
import {
  actionErrorText,
  completedTabsMessage,
  formatStatusMessage,
} from '@/features/popup/popup-messages';
import { getMessages } from '@/i18n';

const intl = createIntl({ locale: 'en', messages: getMessages('en') }, createIntlCache());

describe('formatStatusMessage', () => {
  it('formats the same status message using the current UI locale', () => {
    const message = { id: 'popup.status.idle' } as const;
    const english = createIntl({ locale: 'en', messages: getMessages('en') }, createIntlCache());
    const chinese = createIntl({ locale: 'zh-CN', messages: getMessages('zh-CN') }, createIntlCache());

    expect(formatStatusMessage(english, message)).toBe('Idle');
    expect(formatStatusMessage(chinese, message)).toBe('空闲');
  });
});

describe('completedTabsMessage', () => {
  it('reports how many tabs completed out of the selected total', () => {
    expect(completedTabsMessage(
      intl,
      { started: 2, failed: 1, firstError: null, firstFailedTabId: null },
      3,
      'popup.summarizedTabs',
    )).toBe('Summarized 2/3 tabs.');
  });
});

describe('actionErrorText', () => {
  it('combines partial completion, the first error, and skipped tabs', () => {
    expect(actionErrorText(
      intl,
      { started: 1, failed: 1, firstError: 'No frames', firstFailedTabId: 2 },
      2,
      1,
      'popup.copiedTabs',
    )).toBe('Copied 1/2 tabs. No frames Skipped 1 restricted tab.');
  });
});
