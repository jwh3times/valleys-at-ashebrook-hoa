import { useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import {
  chosenDay,
  dayCellLabel,
  itemIsOn,
  itemsInMonth,
  longDayLabel,
  monthLabel,
  monthWeeks,
  type GridItem,
} from '../../lib/calendar';
import { currentHomeQuery, homeHref } from '../../lib/home-query';
import { isPlainClick } from '../ListFilters';

// Home's month calendar (#737, spec #715), from the Community Calendar. The
// server renders the month and day the URL names as a `<table>` of
// `/?month=YYYY-MM&day=YYYY-MM-DD#cal` links, bounded to the calendar's
// range, so it works without JavaScript. Loaded `client:visible`, the island
// holds the whole range as props: paging and picking a day need no request,
// and the URL is kept equal to what the server would render for them.

interface Props {
  /** Every month in the calendar's range, in order. */
  months: string[];
  /** Today's Association Day. */
  today: string;
  /** Every item in the range the caller may see, in calendar order. */
  items: GridItem[];
  /** The month and day the server rendered. */
  initialMonth: string;
  initialDay: string | null;
  /** An Association Calendar is configured, so it can be subscribed to. */
  subscribe?: boolean;
  /** The announcement tab the server rendered, which every link keeps. */
  category?: string;
}

const WEEKDAYS = [
  ['S', 'Sunday'],
  ['M', 'Monday'],
  ['T', 'Tuesday'],
  ['W', 'Wednesday'],
  ['T', 'Thursday'],
  ['F', 'Friday'],
  ['S', 'Saturday'],
] as const;

function Chevron({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const PREV = 'M10 3 5 8l5 5';
const NEXT = 'm6 3 5 5-5 5';

export default function HomeCalendar({
  months,
  today,
  items,
  initialMonth,
  initialDay,
  subscribe = false,
  category,
}: Props) {
  const [month, setMonth] = useState(initialMonth);
  const [selected, setSelected] = useState(initialDay);
  // Links keep the tab the server rendered; a URL written in place keeps
  // the one the address bar holds now, which the tabs may have changed.
  const monthHref = (to: string, tab: string | undefined) =>
    homeHref({ category: tab, month: to }, 'cal');
  const dayHref = (day: string, tab: string | undefined) =>
    homeHref({ category: tab, month, day }, 'cal');
  // Paging to either end removes the arrow just used; focus moves to the
  // other one rather than falling to the page.
  const prevRef = useRef<HTMLAnchorElement>(null);
  const nextRef = useRef<HTMLAnchorElement>(null);

  const index = months.indexOf(month);
  const prevMonth = index > 0 ? months[index - 1] : null;
  const nextMonth = index < months.length - 1 ? months[index + 1] : null;
  const inMonth = itemsInMonth(items, month);
  const selectedItems = selected
    ? inMonth.filter((item) => itemIsOn(item, selected))
    : [];

  function page(event: MouseEvent<HTMLAnchorElement>, to: string) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    const at = months.indexOf(to);
    // Rendered at once, so the arrow left standing can take focus.
    flushSync(() => {
      setMonth(to);
      setSelected(chosenDay(to, null, today, itemsInMonth(items, to)));
    });
    if (at === 0) nextRef.current?.focus();
    else if (at === months.length - 1) prevRef.current?.focus();
    window.history.replaceState(
      window.history.state,
      '',
      monthHref(to, currentHomeQuery().category),
    );
  }

  function pick(event: MouseEvent<HTMLAnchorElement>, day: string) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    setSelected(day);
    window.history.replaceState(
      window.history.state,
      '',
      dayHref(day, currentHomeQuery().category),
    );
  }

  return (
    <section id="cal" className="home-calendar" aria-labelledby="home-calendar">
      <div className="home-section__head">
        <div>
          <p className="home-section__eyebrow">On the calendar</p>
          <h2 id="home-calendar" className="home-section__title">
            Upcoming
          </h2>
        </div>
      </div>

      <div className="home-calendar__card calendar-month">
        <div className="calendar-month__head">
          {prevMonth ? (
            <a
              ref={prevRef}
              className="calendar-month__nav"
              href={monthHref(prevMonth, category)}
              aria-label="Previous month"
              onClick={(event) => page(event, prevMonth)}
            >
              <Chevron d={PREV} />
            </a>
          ) : (
            <span className="calendar-month__nav" aria-disabled="true">
              <Chevron d={PREV} />
              <span className="sr-only">Previous month</span>
            </span>
          )}
          <h3
            id="home-calendar-month"
            className="calendar-month__title"
            aria-live="polite"
          >
            {monthLabel(month)}
          </h3>
          {nextMonth ? (
            <a
              ref={nextRef}
              className="calendar-month__nav"
              href={monthHref(nextMonth, category)}
              aria-label="Next month"
              onClick={(event) => page(event, nextMonth)}
            >
              <Chevron d={NEXT} />
            </a>
          ) : (
            <span className="calendar-month__nav" aria-disabled="true">
              <Chevron d={NEXT} />
              <span className="sr-only">Next month</span>
            </span>
          )}
        </div>

        <table className="calendar-month__grid">
          <caption className="sr-only">
            {monthLabel(month)}. Days with a dot have something on the calendar.
          </caption>
          <thead>
            <tr>
              {WEEKDAYS.map(([letter, name]) => (
                <th key={name} scope="col" abbr={name}>
                  <span aria-hidden="true">{letter}</span>
                  <span className="sr-only">{name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthWeeks(month).map((week) => (
              <tr key={week.find(Boolean)}>
                {week.map((day, i) =>
                  day ? (
                    <td key={day}>
                      <a
                        className={[
                          'calendar-month__day',
                          inMonth.some((item) => itemIsOn(item, day)) &&
                            'calendar-month__day--busy',
                          day === today && 'calendar-month__day--today',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        href={dayHref(day, category)}
                        aria-label={dayCellLabel(day, inMonth, today)}
                        aria-current={day === selected ? 'true' : undefined}
                        onClick={(event) => pick(event, day)}
                      >
                        {Number(day.slice(8, 10))}
                      </a>
                    </td>
                  ) : (
                    <td key={`blank-${i}`} aria-hidden="true" />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="calendar-month__day-panel" aria-live="polite">
          <h4 className="calendar-month__day-title">
            {selected ? longDayLabel(selected) : 'Pick a day'}
          </h4>
          {selected && selectedItems.length === 0 && (
            <p className="calendar-month__none">
              Nothing scheduled that day. Days with a dot have something on the
              calendar.
            </p>
          )}
          {selectedItems.length > 0 && (
            <ul className="home-calendar__items">
              {selectedItems.map((item) => {
                const meta = [item.time, item.place]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <li key={item.key} className="home-calendar__item">
                    <span className="home-calendar__item-text">
                      <span className="home-calendar__item-title">
                        {item.title}
                      </span>
                      {meta && (
                        <span className="home-calendar__item-meta">{meta}</span>
                      )}
                    </span>
                    <a
                      className="home-calendar__details"
                      href={item.href}
                      aria-label={`Details: ${item.title}`}
                    >
                      Details
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <a
        className="home-calendar__more"
        href={subscribe ? '/calendar#subscribe' : '/calendar'}
      >
        {subscribe
          ? 'Subscribe in Google, Apple or Outlook'
          : 'Open the full calendar'}
      </a>
    </section>
  );
}
