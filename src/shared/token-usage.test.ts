import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '@/shared/constants';

const storage = new Map<string, unknown>();

vi.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: {
        get: vi.fn(async (key: string) => ({ [key]: storage.get(key) })),
        set: vi.fn(async (value: Record<string, unknown>) => {
          for (const [key, entry] of Object.entries(value)) {
            storage.set(key, entry);
          }
        }),
      },
    },
  },
}));

describe('token usage', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('accumulates total tokens from concurrent requests', async () => {
    const { recordTokenUsage, getTokenUsage } = await import('@/shared/token-usage');

    await Promise.all([
      recordTokenUsage({ total_tokens: 12 }),
      recordTokenUsage({ total_tokens: 30 }),
    ]);

    expect(await getTokenUsage()).toBe(42);
    expect(storage.get(STORAGE_KEYS.TOKEN_USAGE)).toBe(42);
  });

  it('supports provider usage.token and ignores invalid counts', async () => {
    const { recordTokenUsage, getTokenUsage } = await import('@/shared/token-usage');

    await recordTokenUsage({ token: 7 });
    await recordTokenUsage({ total_tokens: -1 });

    expect(await getTokenUsage()).toBe(7);
  });
});
