import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { handleColorSchemePost } from '../../../server/preferences/color-scheme';

export const prerender = false;

// The day/dusk choice (#720). Open to anonymous callers, outside every gated
// namespace: the handler's own checks (the freeze, an exact Origin, the value)
// are its only layer. Only POST is exported.
export const POST: APIRoute = ({ request }) =>
  handleColorSchemePost(env, request);
