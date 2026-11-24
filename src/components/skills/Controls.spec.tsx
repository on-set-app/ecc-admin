import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ReorderButtons } from './Controls';

describe('<ReorderButtons>', () => {
  it('marks an edge arrow aria-disabled, keeps it focusable and ignores presses', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<ReorderButtons label="Swimming" index={0} count={3} onMove={onMove} />);

    const up = screen.getByRole('button', { name: 'Move Swimming up' });
    expect(up).toHaveAttribute('aria-disabled', 'true');
    expect(up).toBeEnabled();
    await user.click(up);
    expect(up).toHaveFocus();
    expect(onMove).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Move Swimming down' }));
    expect(onMove).toHaveBeenCalledWith(1);
  });

  it('ignores presses while a write is in flight', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<ReorderButtons label="Swimming" index={1} count={3} busy onMove={onMove} />);

    for (const name of ['Move Swimming up', 'Move Swimming down']) {
      const arrow = screen.getByRole('button', { name });
      expect(arrow).toHaveAttribute('aria-disabled', 'true');
      await user.click(arrow);
    }
    expect(onMove).not.toHaveBeenCalled();
  });

  it('puts focus back on the pressed arrow when the move dropped it', async () => {
    const user = userEvent.setup();
    // Stands in for React moving the row's DOM node: focus falls to <body>.
    const onMove = vi.fn(async () => (document.activeElement as HTMLElement | null)?.blur());
    render(<ReorderButtons label="Swimming" index={1} count={3} onMove={onMove} />);

    const down = screen.getByRole('button', { name: 'Move Swimming down' });
    await user.click(down);

    expect(onMove).toHaveBeenCalledWith(1);
    expect(down).toHaveFocus();
  });

  it('leaves focus alone when the admin moved on during the write', async () => {
    const user = userEvent.setup();
    let release: () => void = () => undefined;
    const onMove = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    render(
      <>
        <ReorderButtons label="Swimming" index={1} count={3} onMove={onMove} />
        <input aria-label="Elsewhere" />
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'Move Swimming down' }));
    const elsewhere = screen.getByLabelText('Elsewhere');
    await user.click(elsewhere);
    // Let the press handler resume after the write settles.
    await act(async () => release());

    expect(elsewhere).toHaveFocus();
  });
});
