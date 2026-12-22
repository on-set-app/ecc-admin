import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { MediaAssetView } from '@/shared';

import { MediaGallery } from './MediaGallery';

function asset(overrides: Partial<MediaAssetView> = {}): MediaAssetView {
  return {
    id: 'm1',
    kind: 'IMAGE',
    url: 'http://localhost:3000/dev-uploads/talent/t1/headshot.jpg',
    thumbUrl: null,
    durationMs: null,
    sizeBytes: 25_000,
    mimeType: 'image/jpeg',
    isPrimary: false,
    isShowreel: false,
    shotType: null,
    capturedAt: null,
    createdAt: '2026-08-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('<MediaGallery>', () => {
  it('says so when the person has no media', () => {
    render(<MediaGallery assets={[]} />);

    expect(screen.getByText('No photos or videos on this profile.')).toBeInTheDocument();
  });

  it('renders photos with their slot and the primary badge', () => {
    render(
      <MediaGallery
        assets={[
          asset({ id: 'm1', shotType: 'HEADSHOT', isPrimary: true }),
          asset({ id: 'm2', shotType: 'FULL_BODY' }),
        ]}
      />,
    );

    expect(screen.getByText('Photos (2)')).toBeInTheDocument();
    expect(screen.getByText('HEADSHOT')).toBeInTheDocument();
    expect(screen.getByText('FULL_BODY')).toBeInTheDocument();
    expect(screen.getByText('primary')).toBeInTheDocument();
    expect(screen.getAllByRole('img').length).toBeGreaterThanOrEqual(2);
  });

  it('renders a video player with the poster and marks the showreel', () => {
    const { container } = render(
      <MediaGallery
        assets={[
          asset({
            id: 'v1',
            kind: 'VIDEO',
            url: 'http://localhost:3000/dev-uploads/talent/t1/tape.mp4',
            thumbUrl: 'http://localhost:3000/dev-uploads/talent/t1/tape-thumb.jpg',
            mimeType: 'video/mp4',
            durationMs: 4000,
            isShowreel: true,
          }),
        ]}
      />,
    );

    const video = container.querySelector('video');
    expect(video).not.toBeNull();
    expect(video?.getAttribute('poster')).toContain('tape-thumb.jpg');
    expect(screen.getByText('showreel')).toBeInTheDocument();
    expect(screen.getByText('Videos (1)')).toBeInTheDocument();
    expect(screen.getByText('0:04')).toBeInTheDocument();
  });

  it('marks the intro video, and leaves it unmarked on older payloads', () => {
    render(
      <MediaGallery
        assets={[
          asset({ id: 'v1', kind: 'VIDEO', mimeType: 'video/mp4', isIntro: true }),
          asset({ id: 'v2', kind: 'VIDEO', mimeType: 'video/mp4', isShowreel: true }),
        ]}
      />,
    );

    expect(screen.getAllByText('intro')).toHaveLength(1);
    expect(screen.getByText('showreel')).toBeInTheDocument();
  });

  it('shows the new NATURAL slot like any other', () => {
    render(<MediaGallery assets={[asset({ shotType: 'NATURAL' })]} />);

    expect(screen.getByText('NATURAL')).toBeInTheDocument();
  });

  it('has no voice sample section (retired in production round 3)', () => {
    const { container } = render(<MediaGallery assets={[asset()]} />);

    expect(container.querySelector('audio')).toBeNull();
    expect(screen.queryByText(/Voice samples/)).toBeNull();
  });

  it('plays the voice sample, outside the photos and videos (UX phase B3b)', () => {
    const { container } = render(
      <MediaGallery
        assets={[
          asset({ id: 'm1' }),
          asset({
            id: 'a1',
            kind: 'AUDIO',
            url: 'http://localhost:3000/dev-uploads/talent/t1/audio/voice.m4a',
            mimeType: 'audio/mp4',
            durationMs: 42_000,
          }),
        ]}
      />,
    );

    expect(screen.getByText('Photos (1)')).toBeInTheDocument();
    expect(screen.getByTestId('voice-sample')).toHaveTextContent('Voice sample');
    const audio = container.querySelector('audio')!;
    expect(audio).toHaveAttribute(
      'src',
      'http://localhost:3000/dev-uploads/talent/t1/audio/voice.m4a',
    );
    expect(audio).toHaveAttribute('preload', 'none');
    expect(screen.getByText('0:42')).toBeInTheDocument();
  });
});
