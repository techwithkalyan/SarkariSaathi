/* Where a check gets answered: the API, or the bundled dataset on this device.

   `useCheck` is a thin dispatcher over `resolveCheck`, so these cases cover the
   offline fallback itself — the offline shortcut, a request that throws, an API
   that answers with an error — plus the two paths that must not change: a
   successful answer is used as it arrives, and a follow-up online is still
   written out from the structured reply. */
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveCheck } from './checkRunner';

const dataset = JSON.parse(
  readFileSync(new URL('../../../backend/src/database/schemes.json', import.meta.url), 'utf-8'),
);

// The profile the parity fixture uses: six schemes match, and the one condition
// worth naming is the ₹25,000 income ceiling, which would add four more.
const PROFILE = {
  age: '18-25',
  monthly_income: '60000',
  state: 'Telangana',
  occupation: 'farmer',
  gender: 'Female',
  family_size: 4,
  has_land: true,
  land_size_acres: 2,
};

let i18n;

beforeAll(async () => {
  // The dictionaries are initialised from the saved language, which in the
  // browser is localStorage; there is none in this test process.
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  i18n = (await import('../i18n')).default;
});

beforeEach(() => {
  // `loadSchemes` reads the dataset over HTTP, which is exactly what the
  // service worker caches; serving it from disk keeps this about the branch.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => dataset })),
  );
});

const run = (overrides = {}) =>
  resolveCheck({
    profile: PROFILE,
    language: 'en',
    t: i18n.t.bind(i18n),
    send: async () => ({ status: 'success', data: {} }),
    log: { error: () => {} },
    ...overrides,
  });

describe('resolveCheck', () => {
  it('matches on the device without calling the API when the browser is offline', async () => {
    const send = vi.fn();

    const outcome = await run({ isOnline: false, send });

    expect(send).not.toHaveBeenCalled();
    expect(outcome.kind).toBe('results');
    expect(outcome.offline).toBe(true);
    expect(outcome.schemes).toHaveLength(6);
    expect(outcome.unlock).toEqual({ rule: 'income', count: 4, cap: 25000 });
    expect(outcome.almostEligible.length).toBeGreaterThan(0);
    expect(outcome.botText).toContain('6 schemes match your answers in Telangana');
  });

  it('falls back to the dataset when the request throws with no response', async () => {
    const log = { error: vi.fn() };
    const outcome = await run({
      log,
      send: async () => {
        const error = new Error('private chat message');
        error.code = 'ECONNABORTED';
        error.config = { data: 'private profile answers' };
        throw error;
      },
    });

    expect(outcome.kind).toBe('results');
    expect(outcome.offline).toBe(true);
    expect(outcome.schemes.map((scheme) => scheme.scheme_id)).toContain('rythu-bandhu-009');
    expect(outcome.unlock).toEqual({ rule: 'income', count: 4, cap: 25000 });
    expect(log.error).toHaveBeenCalledWith('API Error:', {
      name: 'Error',
      code: 'ECONNABORTED',
    });
    expect(JSON.stringify(log.error.mock.calls)).not.toContain('private chat message');
    expect(JSON.stringify(log.error.mock.calls)).not.toContain('private profile answers');
  });

  it('falls back to the dataset when the API answers with an error status', async () => {
    const log = { error: vi.fn() };
    const outcome = await run({
      log,
      send: async () => ({
        status: 'error',
        error_message: 'private chat message',
      }),
    });

    expect(outcome.kind).toBe('results');
    expect(outcome.offline).toBe(true);
    expect(outcome.schemes).toHaveLength(6);
    expect(log.error).toHaveBeenCalledWith('Chat error:', { status: 'error' });
    expect(JSON.stringify(log.error.mock.calls)).not.toContain('private chat message');
  });

  it('keeps the server answer, and its summary, when the API succeeds', async () => {
    const outcome = await run({
      send: async () => ({
        status: 'success',
        data: {
          schemes: [{ scheme_id: 'stub-1', name_en: 'Stub scheme' }],
          summary_local: 'One scheme matches your answers in Telangana.',
          unlock: null,
          almost_eligible: [{
            scheme_id: 'sample-2',
            name: 'Almost scheme',
            reason: { rule: 'land' },
          }],
        },
      }),
    });

    expect(outcome.kind).toBe('results');
    expect(outcome.offline).toBe(false);
    expect(outcome.schemes).toHaveLength(1);
    expect(outcome.almostEligible).toEqual([{
      scheme_id: 'sample-2',
      name: 'Almost scheme',
      reason: { rule: 'land' },
    }]);
    expect(outcome.botText).toBe('One scheme matches your answers in Telangana.');
  });

  it('writes an online follow-up out from the structured reply', async () => {
    const outcome = await run({
      messageText: 'What documents are required?',
      send: async () => ({
        status: 'success',
        data: { reply: { kind: 'eligibility', count: 6 }, summary_en: 'ignored' },
      }),
    });

    expect(outcome.kind).toBe('message');
    expect(outcome.botText).toContain('6 passed');
  });

  it('shows a checked model-written answer as it arrived', async () => {
    const outcome = await run({
      messageText: 'can my mother get help for her treatment',
      send: async () => ({
        status: 'success',
        data: { reply: { kind: 'text', text: 'These schemes cover hospital costs.' } },
      }),
    });

    expect(outcome.kind).toBe('message');
    expect(outcome.botText).toBe('These schemes cover hospital costs.');
  });

  it('defers a follow-up while offline instead of pretending to answer', async () => {
    const send = vi.fn();

    const outcome = await run({ messageText: 'What documents are required?', isOnline: false, send });

    expect(send).not.toHaveBeenCalled();
    expect(outcome.kind).toBe('message');
    expect(outcome.botText).toBe(i18n.t('offline.followUp'));
  });
});
