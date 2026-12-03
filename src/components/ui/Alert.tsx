import type { ReactNode } from 'react';

export type AlertTone = 'success' | 'info' | 'warning' | 'danger';

// Icon paths from the canvas component sheet (#718). The sheet draws three
// tones; warning takes the sheet's exclamation-in-a-circle from its file
// picker's error state, so each tone keeps a shape of its own.
const ICONS: Record<AlertTone, string> = {
  success: 'M5 12l4 4 10-10',
  info: 'M12 8h.01M11 12h1v5h1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  warning: 'M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  danger:
    'M12 8v5M12 16h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
};

/**
 * A message box. Only a failure interrupts (`role="alert"`); everything else
 * is announced politely (`role="status"`). The colour is never the only cue:
 * the icon and the words carry the tone too.
 */
export default function Alert({
  tone,
  title,
  children,
}: {
  tone: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={`alert alert--${tone}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <svg
        className="alert__icon"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={ICONS[tone]} />
      </svg>
      <div className="alert__content">
        {title && <strong className="alert__title">{title}</strong>}
        {children && <div className="alert__body">{children}</div>}
      </div>
    </div>
  );
}
