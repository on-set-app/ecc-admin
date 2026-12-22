'use client';

import { Card, Image, Space, Tag, Typography } from 'antd';

import type { MediaAssetView } from '@/shared';

// A neutral tile so a dead link reads as "missing", not a broken-image glyph.
const BROKEN_IMAGE_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="100%" height="100%" fill="#f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#6b7280">image not available</text></svg>',
  );

const PHOTO_WIDTH = 160;
const PHOTO_HEIGHT = 214;
const VIDEO_WIDTH = 220;

function formatDuration(ms: number | null): string | null {
  if (!ms) return null;
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function AssetBadges({ asset }: { asset: MediaAssetView }) {
  return (
    <Space size={4} wrap>
      {asset.shotType && <Tag>{asset.shotType}</Tag>}
      {asset.isPrimary && <Tag color="success">primary</Tag>}
      {asset.isShowreel && <Tag color="purple">showreel</Tag>}
      {asset.isIntro && <Tag color="blue">intro</Tag>}
      {formatDuration(asset.durationMs) && (
        <Typography.Text type="secondary" className="text-xs">
          {formatDuration(asset.durationMs)}
        </Typography.Text>
      )}
    </Space>
  );
}

interface MediaGalleryProps {
  assets: readonly MediaAssetView[];
}

/**
 * What the talent actually published, as the app shows it. Read-only: taking
 * a photo down is a moderation action and lives elsewhere. URLs come from the
 * detail payload, whose read is already audited server-side.
 */
export function MediaGallery({ assets }: MediaGalleryProps) {
  const photos = assets.filter((a) => a.kind === 'IMAGE');
  const videos = assets.filter((a) => a.kind === 'VIDEO');
  // UX phase B3b: the one voice sample, outside the gallery.
  const voice = assets.filter((a) => a.kind === 'AUDIO');

  if (assets.length === 0) {
    return (
      <Card title="Media" size="small" data-testid="media-gallery">
        <Typography.Text type="secondary">No photos or videos on this profile.</Typography.Text>
      </Card>
    );
  }

  return (
    <Card title="Media" size="small" data-testid="media-gallery">
      <Space orientation="vertical" size="middle" className="w-full">
        {photos.length > 0 && (
          <div>
            <Typography.Text strong>Photos ({photos.length})</Typography.Text>
            <Image.PreviewGroup>
              <div className="mt-2 flex flex-wrap gap-3">
                {photos.map((a) => (
                  <Space key={a.id} orientation="vertical" size={4}>
                    <Image
                      src={a.thumbUrl ?? a.url}
                      // Preview the full-size original, not the thumbnail.
                      preview={{ src: a.url }}
                      alt={a.shotType ?? 'photo'}
                      width={PHOTO_WIDTH}
                      height={PHOTO_HEIGHT}
                      style={{ objectFit: 'cover', borderRadius: 6 }}
                      fallback={BROKEN_IMAGE_FALLBACK}
                    />
                    <AssetBadges asset={a} />
                  </Space>
                ))}
              </div>
            </Image.PreviewGroup>
          </div>
        )}

        {videos.length > 0 && (
          <div>
            <Typography.Text strong>Videos ({videos.length})</Typography.Text>
            <div className="mt-2 flex flex-wrap gap-3">
              {videos.map((a) => (
                <Space key={a.id} orientation="vertical" size={4}>
                  {/* preload="none": nothing streams until a reviewer presses play. */}
                  <video
                    src={a.url}
                    poster={a.thumbUrl ?? undefined}
                    controls
                    preload="none"
                    width={VIDEO_WIDTH}
                    style={{ borderRadius: 6, background: '#000' }}
                  />
                  <AssetBadges asset={a} />
                </Space>
              ))}
            </div>
          </div>
        )}

        {voice.length > 0 && (
          <div data-testid="voice-sample">
            <Typography.Text strong>Voice sample</Typography.Text>
            <div className="mt-2 flex flex-wrap gap-3">
              {voice.map((a) => (
                <Space key={a.id} orientation="vertical" size={4}>
                  {/* preload="none": nothing streams until a reviewer presses play. */}
                  <audio src={a.url} controls preload="none" />
                  <AssetBadges asset={a} />
                </Space>
              ))}
            </div>
          </div>
        )}
      </Space>
    </Card>
  );
}
