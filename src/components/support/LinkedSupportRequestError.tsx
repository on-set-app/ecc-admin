'use client';

import { Alert, Button } from 'antd';

import { errorText, isNotFound } from '@/lib/errors';

interface LinkedSupportRequestErrorProps {
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}

/**
 * Why a link to one support request (/support-requests?request=<id>) shows
 * nothing: no request has that id (a deleted account's requests go with it),
 * or the read failed and can be tried again.
 */
export function LinkedSupportRequestError({
  error,
  retrying,
  onRetry,
  onDismiss,
}: LinkedSupportRequestErrorProps) {
  const dismiss = { closable: { 'aria-label': 'Dismiss' }, onClose: onDismiss } as const;
  if (isNotFound(error)) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Could not find the linked support request"
        description="No request has this id. The account that sent it may have been deleted."
        {...dismiss}
      />
    );
  }
  return (
    <Alert
      type="error"
      showIcon
      title="Could not load the linked support request"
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
