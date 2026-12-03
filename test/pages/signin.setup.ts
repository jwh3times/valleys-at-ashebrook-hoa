// Signs the seeded homeowner and board admin in through the real Better Auth
// endpoint on each pass's server, and keeps their cookies for the scans.
import { expect, request, test as setup } from '@playwright/test';
import { PASSES, authFile, baseUrl } from './harness.ts';
import { SEED } from './seed-ids.ts';

for (const pass of PASSES) {
  for (const caller of ['homeowner', 'board'] as const) {
    setup(`sign in the ${caller} on the ${pass} server`, async () => {
      const base = baseUrl(pass);
      const api = await request.newContext({ baseURL: base });
      const response = await api.post('/api/auth/sign-in/email', {
        data: { email: SEED[caller].email, password: SEED.password },
        headers: { Origin: base },
      });
      expect(response.status(), await response.text()).toBe(200);
      await api.storageState({ path: authFile(pass, caller) });
      await api.dispose();
    });
  }
}
