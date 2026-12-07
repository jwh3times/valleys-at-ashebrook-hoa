import { describe, it, expect } from 'vitest';
import {
  INPUT_LIMITS,
  normalizeAnnouncementInput,
  normalizePropertyInput,
} from '../../src/lib/types';

describe('normalizeAnnouncementInput', () => {
  it('trims strings and drops unknown keys on create', () => {
    const r = normalizeAnnouncementInput(
      {
        title: '  Notice  ',
        body: '  Hello  ',
        date: '2026-02-02',
        pinned: true,
        visibility: 'homeowner',
        category: 'forms',
        evil: 'x',
        id: 'should-be-ignored',
      },
      'create',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toEqual({
      title: 'Notice',
      body: 'Hello',
      pinned: true,
      visibility: 'homeowner',
      category: 'forms',
    });
    expect('evil' in r.value).toBe(false);
    expect('date' in r.value).toBe(false);
    expect('id' in r.value).toBe(false);
  });

  it('rejects a missing required field on create', () => {
    const r = normalizeAnnouncementInput({ body: 'x' }, 'create');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/title/i);
  });

  it('rejects a whitespace-only required field on create', () => {
    const r = normalizeAnnouncementInput({ title: '   ', body: 'x' }, 'create');
    expect(r.ok).toBe(false);
  });

  it('rejects an over-length body', () => {
    const r = normalizeAnnouncementInput(
      {
        title: 'T',
        body: 'x'.repeat(INPUT_LIMITS.body + 1),
      },
      'create',
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/body/i);
  });

  it('rejects an invalid visibility enum', () => {
    const r = normalizeAnnouncementInput(
      { title: 'T', body: 'B', visibility: 'admin' },
      'create',
    );
    expect(r.ok).toBe(false);
  });

  it("keeps a draft's blank body, tier and category blank, never a default", () => {
    const r = normalizeAnnouncementInput(
      { title: 'T', body: '  ', visibility: '', category: null },
      'create',
    );
    expect(r).toEqual({
      ok: true,
      value: { title: 'T', body: null, visibility: null, category: null },
    });
  });

  it('needs only a title on create', () => {
    expect(normalizeAnnouncementInput({ title: 'T' }, 'create')).toEqual({
      ok: true,
      value: { title: 'T' },
    });
  });

  it('allows a partial patch with only present fields', () => {
    const r = normalizeAnnouncementInput({ title: 'New title' }, 'patch');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toEqual({ title: 'New title' });
  });

  it('rejects a present-but-empty required field even in patch mode', () => {
    const r = normalizeAnnouncementInput({ title: '  ' }, 'patch');
    expect(r.ok).toBe(false);
  });
});

describe('normalizePropertyInput', () => {
  it('requires address on create and maps empty nullable fields to null', () => {
    const r = normalizePropertyInput(
      { address: ' 12 Oak St ', unit: '', notes: '  ' },
      'create',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.address).toBe('12 Oak St');
    expect(r.value.unit).toBeNull();
    expect(r.value.notes).toBeNull();
  });

  it('rejects a missing address on create', () => {
    const r = normalizePropertyInput({ unit: 'A' }, 'create');
    expect(r.ok).toBe(false);
  });

  it('rejects an invalid status', () => {
    const r = normalizePropertyInput({ id: 'x', status: 'archived' }, 'patch');
    expect(r.ok).toBe(false);
  });

  it('rejects an over-length address', () => {
    const r = normalizePropertyInput(
      { address: 'x'.repeat(INPUT_LIMITS.address + 1) },
      'create',
    );
    expect(r.ok).toBe(false);
  });
});
