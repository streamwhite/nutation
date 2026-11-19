import { browser } from 'wxt/browser';
import { MESSAGE_TYPES, STORAGE_KEYS } from '@/shared/constants';

const TOKEN_COUNT_FIELDS = ['total_tokens', 'totalTokens', 'totalTokenCount', 'tokens', 'token'];
let writeQueue = Promise.resolve();

function resolveTokenCount(usage: unknown): number {
  if (!usage || typeof usage !== 'object') {
    return 0;
  }

  const value = usage as Record<string, unknown>;
  const count = TOKEN_COUNT_FIELDS
    .map((field) => value[field])
    .find((candidate) => (
      typeof candidate === 'number'
      && Number.isSafeInteger(candidate)
      && candidate >= 0
    ));
  return typeof count === 'number' ? count : 0;
}

async function addTokenCount(count: number): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    const result = await browser.storage.local.get(STORAGE_KEYS.TOKEN_USAGE);
    const current = result[STORAGE_KEYS.TOKEN_USAGE];
    const total = typeof current === 'number' && Number.isSafeInteger(current) && current >= 0
      ? current
      : 0;
    await browser.storage.local.set({ [STORAGE_KEYS.TOKEN_USAGE]: total + count });
  }).catch((error: unknown) => {
    console.error('Failed to record token usage.', error);
  });
  await writeQueue;
}

export async function recordTokenUsage(usage: unknown): Promise<void> {
  const count = resolveTokenCount(usage);
  if (count > 0) {
    await addTokenCount(count);
  }
}

export async function reportTokenUsage(usage: unknown): Promise<void> {
  const count = resolveTokenCount(usage);
  if (count === 0) {
    return;
  }

  try {
    const response = await browser.runtime.sendMessage({
      type: MESSAGE_TYPES.ADD_TOKEN_USAGE,
      tokenCount: count,
    });
    if (response?.ok) {
      return;
    }
  } catch {
    // Background may be unavailable in tests or standalone extension contexts.
  }
  await addTokenCount(count);
}

export async function getTokenUsage(): Promise<number> {
  await writeQueue;
  const result = await browser.storage.local.get(STORAGE_KEYS.TOKEN_USAGE);
  const total = result[STORAGE_KEYS.TOKEN_USAGE];
  return typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : 0;
}
