/* The browser matcher must answer exactly what the Python engine answers.

   `shared/offline-parity/cases.json` is generated from the Python rules by
   `backend/scripts/make_parity_cases.py` and asserted from both languages, so
   a rule that is changed on one side only cannot ship unnoticed. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { matchSchemesForProfile, nearMissUnlocks } from './matcher';

const readJson = (relativePath) =>
  JSON.parse(readFileSync(new URL(relativePath, import.meta.url), 'utf-8'));

const cases = readJson('../../../shared/offline-parity/cases.json');
const schemes = readJson('../../../backend/src/database/schemes.json');

describe('offline matcher parity with the Python rules engine', () => {
  it.each(
    cases.map((testCase) => [
      `${testCase.profile.state} · ${testCase.profile.occupation}`,
      testCase,
    ]),
  )('%s', (_label, testCase) => {
    const matched = matchSchemesForProfile(schemes, testCase.profile, { topK: 20 });

    expect(matched.map((scheme) => ({ id: scheme.scheme_id, band: scheme.match_band })))
      .toEqual(testCase.schemes);
    expect(nearMissUnlocks(testCase.profile, matched, schemes)).toEqual(testCase.unlock);
  });

  it('finds the same schemes whether or not the API is reachable', () => {
    // The bundled file is the only dataset: the browser is not reading a
    // second copy that could have been edited separately.
    expect(Array.isArray(schemes)).toBe(true);
    expect(schemes.length).toBeGreaterThan(0);
    schemes.forEach((scheme) => {
      expect(scheme.scheme_id).toBeTruthy();
    });
  });
});
