import { useState, type MouseEvent } from 'react';
import StatusBadge from '../ui/StatusBadge';
import TierBadge from '../ui/TierBadge';
import CategoryBadge from '../ui/CategoryBadge';
import { announcementAnchor } from '../../lib/anchors';
import { announcementsHref } from '../../lib/announcements';
import {
  currentHomeQuery,
  homeHref,
  type HomeQuery,
} from '../../lib/home-query';
import { dayOfMonth, shortMonth } from '../../lib/format';
import {
  ANNOUNCEMENT_CATEGORY_KEYS,
  announcementCategoryLabel,
  type Announcement,
  type AnnouncementCategory,
} from '../../lib/types';

// Home's announcements preview with its category tabs (#728). The server
// renders the tab the URL names, and every tab is a link to `/?category=<key>
// #news`, so it works without JavaScript. Once hydrated, the island holds the
// latest three per category as props and swaps them in place: no fetch, and
// the URL and "See all" follow the tab.

/** What a card shows of an announcement: the fields the island is sent. */
export type PreviewAnnouncement = Pick<
  Announcement,
  'id' | 'title' | 'body' | 'publishOn' | 'pinned' | 'visibility' | 'category'
>;

/** All, or one category. */
export type PreviewKey = 'all' | AnnouncementCategory;

interface Props {
  /** The latest three for All and for each category the caller can read. */
  lists: Partial<Record<PreviewKey, PreviewAnnouncement[]>>;
  /** The tab the server rendered. */
  initial: PreviewKey;
  /** The month calendar's month and day the server rendered, which every tab keeps (#737). */
  calendar?: Pick<HomeQuery, 'month' | 'day'>;
}

const tabHref = (key: PreviewKey, calendar: HomeQuery | undefined) =>
  homeHref(
    {
      category: key === 'all' ? undefined : key,
      month: calendar?.month,
      day: calendar?.day,
    },
    'news',
  );

const tabLabel = (key: PreviewKey) =>
  key === 'all' ? 'All' : announcementCategoryLabel(key);

export default function AnnouncementPreview({
  lists,
  initial,
  calendar,
}: Props) {
  const [key, setKey] = useState<PreviewKey>(initial);
  // A tab only for a category with something the caller can read in it.
  const keys: PreviewKey[] = lists.all?.length
    ? ['all', ...ANNOUNCEMENT_CATEGORY_KEYS.filter((k) => lists[k]?.length)]
    : [];
  const items = lists[key] ?? [];

  function choose(event: MouseEvent<HTMLAnchorElement>, next: PreviewKey) {
    // A new tab or window is the browser's to open.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    setKey(next);
    // The calendar's month and day as the address bar holds them now.
    const { month, day } = currentHomeQuery();
    window.history.replaceState(
      window.history.state,
      '',
      tabHref(next, { month, day }),
    );
  }

  return (
    <section
      id="news"
      className="home-section home-announcements"
      aria-labelledby="home-announcements"
    >
      <div className="home-section__head">
        <div>
          <p className="home-section__eyebrow">What’s new</p>
          <h2 id="home-announcements" className="home-section__title">
            Announcements
          </h2>
        </div>
        <a
          className="home-section__more"
          href={announcementsHref(key === 'all' ? undefined : key)}
        >
          See all
        </a>
      </div>
      {keys.length > 0 && (
        <nav className="home-tabs" aria-label="Announcement categories">
          <ul className="home-tabs__list">
            {keys.map((k) => (
              <li key={k}>
                <a
                  className="home-tabs__tab"
                  href={tabHref(k, calendar)}
                  aria-current={k === key ? 'page' : undefined}
                  onClick={(event) => choose(event, k)}
                >
                  {tabLabel(k)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {items.length === 0 ? (
        <p className="home-announcements__empty">
          No announcements yet. Check back soon.
        </p>
      ) : (
        <ul
          className="home-announcements__list"
          aria-label="Latest announcements"
        >
          {items.map((a) => (
            <li key={a.id}>
              {/* Named by its whole text, as SC 2.5.3 wants: the card's
                  visible text is its label. */}
              <a
                className="home-announcement"
                href={`/announcements#${announcementAnchor(a.id)}`}
              >
                <time
                  className="home-announcement__date"
                  dateTime={a.publishOn}
                >
                  <span className="home-announcement__day">
                    {dayOfMonth(a.publishOn)}
                  </span>
                  <span className="home-announcement__month">
                    {shortMonth(a.publishOn)}
                  </span>
                </time>
                <span className="home-announcement__text">
                  <span className="home-announcement__badges">
                    <CategoryBadge category={a.category} />
                    {a.pinned && (
                      <StatusBadge tone="accent">Pinned</StatusBadge>
                    )}
                    {a.visibility !== 'public' && (
                      <TierBadge tier={a.visibility} />
                    )}
                  </span>
                  <span className="home-announcement__title">{a.title}</span>
                  <span className="home-announcement__body">{a.body}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
