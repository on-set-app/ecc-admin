'use client';

import { EyeOutlined } from '@ant-design/icons';
import { Alert, Button, Image, Space, Typography } from 'antd';
import { format } from 'date-fns';
import { useState } from 'react';

import { fetchVerificationDocument } from '@/api/verifications';
import { ApiError } from '@/lib/api';
import type { AdminVerificationView, VerificationDocumentSide } from '@/shared';
import { isVerificationLinkKind, isVerificationTwoSidedKind } from '@/shared';

const HTTP_GONE = 410;
// Neutral placeholder so a dead link is obvious instead of a broken-image glyph.
const BROKEN_IMAGE_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#6b7280">document not available</text></svg>',
  );

interface LoadedDocument {
  url: string;
  expiresAt: string;
}

interface DocumentViewerProps {
  verification: AdminVerificationView;
}

/**
 * A stored scan is only ever shown through a fresh, short-lived signed URL
 * minted on click — that click is what the backend audits as
 * `admin.verification_document_read`. Nothing is prefetched.
 */
export function DocumentViewer({ verification }: DocumentViewerProps) {
  const [docs, setDocs] = useState<Partial<Record<VerificationDocumentSide, LoadedDocument>>>({});
  const [loading, setLoading] = useState<VerificationDocumentSide | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (isVerificationLinkKind(verification.kind)) {
    return verification.documentUrl ? (
      <Typography.Link href={verification.documentUrl} target="_blank" rel="noopener noreferrer">
        {verification.documentUrl}
      </Typography.Link>
    ) : (
      <Typography.Text type="secondary">No link supplied.</Typography.Text>
    );
  }

  if (verification.documentDeletedAt) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Document destroyed by retention"
        description={`Deleted ${format(new Date(verification.documentDeletedAt), 'd MMM yyyy HH:mm')} — decided verifications keep no scans.`}
      />
    );
  }
  if (!verification.hasDocument && !verification.documentUrl) {
    return <Typography.Text type="secondary">No document stored.</Typography.Text>;
  }

  const sides: VerificationDocumentSide[] = isVerificationTwoSidedKind(verification.kind)
    ? ['front', 'back']
    : ['front'];

  const load = async (side: VerificationDocumentSide) => {
    setLoading(side);
    setError(null);
    try {
      const view = await fetchVerificationDocument(verification.id, side);
      setDocs((prev) => ({ ...prev, [side]: view }));
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === HTTP_GONE) {
        setError('The stored document no longer exists (retention sweep).');
      } else {
        setError(e instanceof ApiError ? e.message : 'Could not load the document.');
      }
    } finally {
      setLoading(null);
    }
  };

  return (
    <Space orientation="vertical" size="middle" className="w-full">
      {error && <Alert type="error" showIcon title={error} />}
      {sides.map((side) => {
        const doc = docs[side];
        return (
          <div key={side}>
            <Space className="mb-2">
              <Typography.Text strong className="capitalize">
                {side}
              </Typography.Text>
              <Button
                size="small"
                icon={<EyeOutlined />}
                loading={loading === side}
                onClick={() => void load(side)}
              >
                {doc ? 'Reload' : 'View document'}
              </Button>
              {doc && (
                <Typography.Text type="secondary" className="text-xs">
                  link expires {format(new Date(doc.expiresAt), 'HH:mm:ss')}
                </Typography.Text>
              )}
            </Space>
            {doc && (
              <Image
                src={doc.url}
                alt={`${verification.kind} ${side}`}
                width="100%"
                style={{ maxHeight: 480, objectFit: 'contain' }}
                fallback={BROKEN_IMAGE_FALLBACK}
                onError={() =>
                  setError(
                    'The signed link was issued but the file did not load. In local dev the ' +
                      'upload stub keeps files in /tmp and loses them on reboot.',
                  )
                }
              />
            )}
          </div>
        );
      })}
    </Space>
  );
}
