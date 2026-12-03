import type { ReactNode } from 'react';

export interface TabSection {
  /** The section's fragment, `#<id>`, and its panel's element id. */
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Sections behind tabs, server-rendered as what works without JavaScript
 * (#715, #718): an in-page nav of `#section` links over every section,
 * stacked. `enhanceTabs` (./enhance-tabs) upgrades this markup to an APG
 * tablist in the browser; the attributes it reads are the contract.
 */
export default function Tabs({
  label,
  tabs,
}: {
  label: string;
  tabs: TabSection[];
}) {
  return (
    <div className="tabs" data-tabs>
      <nav className="tabs__list" aria-label={label}>
        {tabs.map((tab) => (
          <a
            key={tab.id}
            className="tabs__tab"
            id={`${tab.id}-tab`}
            href={`#${tab.id}`}
          >
            {tab.label}
          </a>
        ))}
      </nav>
      {tabs.map((tab) => (
        <section
          key={tab.id}
          className="tabs__panel"
          id={tab.id}
          aria-labelledby={`${tab.id}-tab`}
        >
          {tab.content}
        </section>
      ))}
    </div>
  );
}
