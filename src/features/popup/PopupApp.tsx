import {
  AlertTriangle,
  Copy,
  Languages,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useIntl } from 'react-intl';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { usePopupController } from '@/features/popup/use-popup-controller';
import { useUiFontSize } from '@/shared/use-ui-font-size';

export function PopupApp() {
  const intl = useIntl();
  const controller = usePopupController();
  useUiFontSize();
  const disabled = controller.apiKeyMissing;

  return (
    <div className="w-[340px] bg-background p-4 font-sans text-foreground">
      <h1 className="mb-3 text-base font-semibold">
        {intl.formatMessage({ id: 'popup.title' })}
      </h1>

      <div className="grid gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {intl.formatMessage({ id: 'popup.allPagesHeading' })}
        </h2>
        <Button
          type="button"
          className="relative h-auto min-h-9 w-full whitespace-normal px-8 py-2"
          onClick={controller.translate}
          disabled={disabled}
        >
          <Languages className="absolute left-3 top-1/2 -translate-y-1/2" />
          <span className="text-center">
            {intl.formatMessage({ id: 'popup.translateLabel' }, { count: controller.tabCount })}
          </span>
        </Button>
        <Button
          type="button"
          className="relative h-auto min-h-9 w-full whitespace-normal px-8 py-2"
          variant="outline"
          onClick={controller.restore}
        >
          <RotateCcw className="absolute left-3 top-1/2 -translate-y-1/2" />
          <span className="text-center">
            {intl.formatMessage({ id: 'popup.restoreLabel' }, { count: controller.tabCount })}
          </span>
        </Button>
      </div>

      <div className="mt-4 grid gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {intl.formatMessage({ id: 'popup.articlePagesHeading' })}
        </h2>
        <Button
          type="button"
          className="relative h-auto min-h-9 w-full whitespace-normal px-8 py-2"
          variant="secondary"
          onClick={controller.summarize}
          disabled={disabled || controller.busy === 'summarize'}
        >
          {controller.busy === 'summarize'
            ? <Spinner className="absolute left-3 top-1/2 -translate-y-1/2" />
            : <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2" />}
          <span className="text-center">
            {intl.formatMessage({ id: 'popup.summarizeButton' }, { count: controller.tabCount })}
          </span>
        </Button>
        <Button
          type="button"
          className="relative h-auto min-h-9 w-full whitespace-normal px-8 py-2"
          variant="secondary"
          onClick={controller.copyInfo}
          disabled={disabled || controller.busy === 'copy'}
        >
          {controller.busy === 'copy'
            ? <Spinner className="absolute left-3 top-1/2 -translate-y-1/2" />
            : <Copy className="absolute left-3 top-1/2 -translate-y-1/2" />}
          <span className="text-center">
            {intl.formatMessage({ id: 'popup.copyButton' }, { count: controller.tabCount })}
          </span>
        </Button>
      </div>

      <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
        {controller.translating && <Spinner className="size-3" />}
        <span>{controller.statusText}</span>
      </div>

      {controller.error && (
        <Alert variant="destructive" className="mt-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{controller.error}</span>
        </Alert>
      )}

      {controller.reloadTabId !== null && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={controller.reload}
          disabled={controller.busy === 'reload'}
        >
          <RefreshCw />
          {intl.formatMessage({ id: 'popup.reloadAndTranslate' })}
        </Button>
      )}
    </div>
  );
}
