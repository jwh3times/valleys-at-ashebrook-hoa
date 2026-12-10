// The "Calendar entry" picker behind the admin meeting and election forms
// (#739, spec #715): the cached Association Calendar entries on one Association
// Day, for the board to link a record to the entry it is. It reads the cached
// copy only, never Google, so opening a form costs nothing and works while
// Google is down. Board-gated here and in the middleware, like every admin
// route (ADR 0013).
//
// While the copy comes from the public feed (#738), an event imported into
// the calendar from elsewhere carries an id the Calendar API does not use, so
// a link chosen then may stop matching once the API answers again. The owner
// accepted that as a known limit: the record then shows from its own date,
// and the form's hint says a link may need choosing again.
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { requireBoard } from '../../../server/authz/api-guards';
import {
  calendarConfig,
  readCalendarCache,
} from '../../../server/calendar/cache';
import {
  associationItem,
  itemIsOn,
  itemPlace,
  itemTimeLabel,
  sortItems,
  type CalendarEntryOptions,
  type CommunityCalendarItem,
} from '../../../lib/calendar';
import { isoDateOrError } from '../../../lib/types';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
  const denied = await requireBoard(locals, request, env);
  if (denied) return denied;
  const date = isoDateOrError(
    new URL(request.url).searchParams.get('date') ?? '',
    'date',
  );
  if (!date.ok) return new Response(date.error, { status: 400 });

  if (calendarConfig(env).calendarId === null)
    return Response.json({
      configured: false,
      entries: [],
    } satisfies CalendarEntryOptions);

  const { entries } = await readCalendarCache(env);
  const onDay: CommunityCalendarItem[] = (entries ?? [])
    .map(associationItem)
    .filter((item) => itemIsOn(item, date.value));
  return Response.json({
    configured: true,
    entries: sortItems(onDay).map((item) => ({
      id: item.id,
      title: item.title,
      time: itemTimeLabel(item),
      place: itemPlace(item),
    })),
  } satisfies CalendarEntryOptions);
};
