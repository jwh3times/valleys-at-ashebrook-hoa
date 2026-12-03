import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Alert from './Alert';

describe('Alert', () => {
  it('interrupts with role="alert" only when something went wrong', () => {
    render(
      <Alert tone="danger" title="That didn’t save">
        Someone else changed this record. Reload and try again.
      </Alert>,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('alert', 'alert--danger');
    expect(alert).toHaveTextContent('That didn’t save');
    expect(alert).toHaveTextContent('Someone else changed this record.');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it.each(['success', 'info', 'warning'] as const)(
    'announces politely with role="status" for %s',
    (tone) => {
      render(<Alert tone={tone}>The announcement is published.</Alert>);
      expect(screen.getByRole('status')).toHaveClass(`alert--${tone}`);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('gives every tone its own icon, so colour is never the only cue', () => {
    const { container } = render(
      <>
        {(['success', 'info', 'warning', 'danger'] as const).map((tone) => (
          <Alert key={tone} tone={tone}>
            {tone}
          </Alert>
        ))}
      </>,
    );
    const shapes = [...container.querySelectorAll('.alert__icon path')].map(
      (path) => path.getAttribute('d'),
    );
    expect(shapes).toHaveLength(4);
    expect(new Set(shapes).size).toBe(4);
  });

  it('leaves out the title or the body it was not given', () => {
    const { container } = render(
      <>
        <Alert tone="info">Body only.</Alert>
        <Alert tone="success" title="Title only" />
      </>,
    );
    const [bodyOnly, titleOnly] = container.querySelectorAll('.alert');
    expect(bodyOnly!.querySelector('.alert__body')).toHaveTextContent(
      'Body only.',
    );
    expect(bodyOnly!.querySelector('.alert__title')).toBeNull();
    expect(titleOnly!.querySelector('.alert__title')).toHaveTextContent(
      'Title only',
    );
    expect(titleOnly!.querySelector('.alert__body')).toBeNull();
  });

  it('carries a decorative icon that screen readers skip', () => {
    const { container } = render(<Alert tone="info">Heads up</Alert>);
    const icon = container.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveClass('alert__icon');
  });
});
