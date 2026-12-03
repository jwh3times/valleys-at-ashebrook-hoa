import type { ReactNode } from 'react';

/**
 * What a list shows when it has nothing in it: say what is missing and offer
 * the one next step (#718, the canvas component sheet).
 */
export default function EmptyState({
  title,
  children,
  action,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <svg
        className="empty-state__art"
        width="56"
        height="56"
        viewBox="0 0 56 56"
        aria-hidden="true"
      >
        <circle cx="28" cy="28" r="28" className="empty-state__well" />
        <circle cx="24" cy="26" r="10" className="empty-state__leaf" />
        <circle cx="33" cy="23" r="8" className="empty-state__leaf" />
        <rect
          x="27"
          y="32"
          width="3"
          height="10"
          rx="1.5"
          className="empty-state__trunk"
        />
      </svg>
      <p className="empty-state__title">{title}</p>
      {children && <p className="empty-state__body">{children}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
