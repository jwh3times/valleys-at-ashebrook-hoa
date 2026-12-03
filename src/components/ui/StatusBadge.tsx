import type { ReactNode } from 'react';

// The canvas's status tones (#718): neutral (Draft), accent (Scheduled,
// Voting open), success (Published), ended (Closed) and danger (Overdue).
// The dot repeats the tone, and the words carry the state.
export type StatusTone = 'neutral' | 'accent' | 'success' | 'ended' | 'danger';

export default function StatusBadge({
  tone = 'neutral',
  children,
}: {
  tone?: StatusTone;
  children: ReactNode;
}) {
  return (
    <span className={`badge status-badge status-badge--${tone}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {children}
    </span>
  );
}
