'use client';

import { Alert, Button } from 'antd';

import { errorText, isNotFound } from '@/lib/errors';

interface LinkedReportErrorProps {
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}

/**
 * Why a link to one report (/reports?report=<id>) shows nothing: no report
 * has that id, or the read failed and can be tried again.
 */
export function LinkedReportError({ error, retrying, onRetry, onDismiss }: LinkedReportErrorProps) {
  const dismiss = { closable: { 'aria-label': 'Dismiss' }, onClose: onDismiss } as const;
  if (isNotFound(error)) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Could not find the linked report"
        description="No report has this id. It may have been deleted."
        {...dismiss}
      />
    );
  }
  return (
    <Alert
      type="error"
      showIcon
      title="Could not load the linked report"
      description={errorText(error)}
      action={
        <Button size="small" onClick={onRetry} loading={retrying}>
          Try again
        </Button>
      }
      {...dismiss}
    />
  );
}
