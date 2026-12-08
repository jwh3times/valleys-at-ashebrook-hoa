// Client-side read helpers — fetches public content from the D1-backed API endpoints.
import {
  type DocumentItem,
  type SiteSettings,
  normalizeSiteSettings,
} from './types';

export async function fetchDocuments(): Promise<DocumentItem[]> {
  const res = await fetch('/api/content/documents');
  if (!res.ok) throw new Error(`documents ${res.status}`);
  return (await res.json()) as DocumentItem[];
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const res = await fetch('/api/content/site');
  if (!res.ok) throw new Error(`site ${res.status}`);
  return normalizeSiteSettings(await res.json());
}
