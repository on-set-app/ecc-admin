import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api';

import { HIDE_EFFECT_COPY, VisibilityControls } from './VisibilityControls';

const hide = vi.fn();
const unhide = vi.fn();
vi.mock('@/api/moderation', () => ({
  useHideContentMutation: () => ({ mutateAsync: hide, isPending: false }),
  useUnhideContentMutation: () => ({ mutateAsync: unhide, isPending: false }),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const VISIBLE = { hiddenAt: null, hiddenReason: null, hiddenBy: null };

describe('<VisibilityControls>', () => {
  beforeEach(() => {
    hide.mockReset().mockResolvedValue({});
    unhide.mockReset().mockResolvedValue({});
  });

  it('states the effect and refuses a whitespace-only reason', async () => {
    const user = userEvent.setup();
    render(
      <VisibilityControls
        subjectType="PROJECT"
        subjectId="p1"
        subjectLabel="this project"
        hidden={VISIBLE}
      />,
    );

    await user.click(screen.getByRole('button', { name: /hide/i }));
    expect(await screen.findByText(HIDE_EFFECT_COPY)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/reason/i), '    ');
    await user.click(screen.getAllByRole('button', { name: /hide/i }).at(-1)!);
    expect(await screen.findByText('A reason is required')).toBeInTheDocument();
    expect(hide).not.toHaveBeenCalled();
  });

  it('sends the trimmed reason', async () => {
    const user = userEvent.setup();
    render(
      <VisibilityControls
        subjectType="TALENT_PROFILE"
        subjectId="t1"
        subjectLabel="this profile"
        hidden={VISIBLE}
      />,
    );
    await user.click(screen.getByRole('button', { name: /hide/i }));
    await user.type(await screen.findByLabelText(/reason/i), '  Impersonation  ');
    await user.click(screen.getAllByRole('button', { name: /hide/i }).at(-1)!);
    await waitFor(() =>
      expect(hide).toHaveBeenCalledWith({
        subjectType: 'TALENT_PROFILE',
        subjectId: 't1',
        reason: 'Impersonation',
      }),
    );
  });

  it('closes the dialog on a 409 instead of leaving it stuck', async () => {
    hide.mockRejectedValue(new ApiError(409, 'CONTENT_ALREADY_HIDDEN', 'Already hidden'));
    const user = userEvent.setup();
    render(
      <VisibilityControls subjectType="PROJECT" subjectId="p1" subjectLabel="x" hidden={VISIBLE} />,
    );
    await user.click(screen.getByRole('button', { name: /hide/i }));
    await user.type(await screen.findByLabelText(/reason/i), 'Fee request');
    await user.click(screen.getAllByRole('button', { name: /hide/i }).at(-1)!);
    await waitFor(() => expect(screen.queryByText(HIDE_EFFECT_COPY)).not.toBeInTheDocument());
  });

  it('offers Unhide for hidden content', () => {
    render(
      <VisibilityControls
        subjectType="PROJECT"
        subjectId="p1"
        subjectLabel="this project"
        hidden={{ hiddenAt: '2026-11-01T10:00:00.000Z', hiddenReason: 'Fee', hiddenBy: 'a1' }}
      />,
    );
    expect(screen.getByTestId('hidden-alert')).toHaveTextContent('Fee');
    expect(screen.getByRole('button', { name: /unhide/i })).toBeInTheDocument();
  });
});
