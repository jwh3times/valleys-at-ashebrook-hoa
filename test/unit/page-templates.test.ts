// Each page imports exactly one template layout, so the canvas's
// page-to-template mapping (design/canvas.json's `mapping` note, #715) is
// visible in code. A slice that moves a page onto its template adds the page
// here; when the redesign ends (#755) every page file is listed.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const TEMPLATES: Record<string, string> = {
  // The Long text template (#721).
  'src/pages/privacy.astro': 'LongTextLayout',
  'src/pages/about.astro': 'LongTextLayout',
  'src/pages/404.astro': 'LongTextLayout',
  // The Form template (#722).
  'src/pages/login.astro': 'FormLayout',
  'src/pages/register.astro': 'FormLayout',
  'src/pages/reset-password.astro': 'FormLayout',
  'src/pages/verify-property.astro': 'FormLayout',
  'src/pages/tenant-invite.astro': 'FormLayout',
  'src/pages/contact.astro': 'FormLayout',
  // The List template (#723).
  'src/pages/announcements.astro': 'ListLayout',
  'src/pages/resolutions.astro': 'ListLayout',
  'src/pages/meetings.astro': 'ListLayout',
  // The Detail template (#724).
  'src/pages/meetings/[id].astro': 'DetailLayout',
  'src/pages/lot-records/payments/[id].astro': 'DetailLayout',
  // The Member dashboard template (#725).
  'src/pages/lot-records.astro': 'DashboardLayout',
  'src/pages/account.astro': 'DashboardLayout',
  'src/pages/dues.astro': 'DashboardLayout',
  'src/pages/proxies.astro': 'DashboardLayout',
  'src/pages/tenants.astro': 'DashboardLayout',
  // Elections and Vote have their own designs on BaseLayout (#726).
  'src/pages/elections.astro': 'BaseLayout',
  'src/pages/vote.astro': 'BaseLayout',
  // Home has its own design, the seasonal hero, on BaseLayout (#727).
  'src/pages/index.astro': 'BaseLayout',
  // The admin shell (#743).
  'src/pages/admin/index.astro': 'AdminLayout',
  'src/pages/admin/[section].astro': 'AdminLayout',
};

/** The layouts a page's frontmatter imports, by file name. */
function importedLayouts(source: string): string[] {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  return [
    ...frontmatter.matchAll(/from\s+['"][./]*layouts\/([A-Za-z]+)\.astro['"]/g),
  ].map((m) => m[1]);
}

describe('page templates', () => {
  it('reads the layouts a page imports', () => {
    const source = [
      '---',
      "import BaseLayout from '../layouts/BaseLayout.astro';",
      "import ListLayout, { type X } from '../../layouts/ListLayout.astro';",
      "import Alert from '../components/ui/Alert.tsx';",
      '---',
      "<p>from '../layouts/NotImported.astro'</p>",
    ].join('\n');
    expect(importedLayouts(source)).toEqual(['BaseLayout', 'ListLayout']);
  });

  it.each(Object.entries(TEMPLATES))(
    '%s imports %s and no other layout',
    (file, layout) => {
      expect(importedLayouts(readFileSync(file, 'utf8'))).toEqual([layout]);
    },
  );
});
