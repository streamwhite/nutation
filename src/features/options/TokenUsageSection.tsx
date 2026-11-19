import { useIntl } from 'react-intl';
import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { getTokenUsage } from '@/shared/token-usage';
import { STORAGE_KEYS } from '@/shared/constants';

function asTokenCount(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function TokenUsageSection() {
  const intl = useIntl();
  const [tokenUsage, setTokenUsage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void getTokenUsage()
      .then((total) => {
        if (!cancelled) {
          setTokenUsage(total);
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to load token usage.', error);
      });

    const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
      changes,
      areaName,
    ) => {
      const change = changes[STORAGE_KEYS.TOKEN_USAGE];
      if (areaName === 'local' && change) {
        setTokenUsage(asTokenCount(change.newValue));
      }
    };

    browser.storage.onChanged.addListener(listener);
    return () => {
      cancelled = true;
      browser.storage.onChanged.removeListener(listener);
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{intl.formatMessage({ id: 'options.tokenUsage.title' })}</CardTitle>
        <CardDescription>
          {intl.formatMessage({ id: 'options.tokenUsage.description' })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">
          {tokenUsage.toLocaleString()}
        </p>
      </CardContent>
    </Card>
  );
}
