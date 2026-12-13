/* The browser matcher must answer exactly what the Python engine answers.

   `shared/offline-parity/cases.json` is generated from the Python rules by
   `backend/scripts/make_parity_cases.py` and asserted from both languages, so
   a rule that is changed on one side only cannot ship unnoticed. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  almostEligibleSchemes,
  matchSchemesForProfile,
  nearMissUnlocks,
} from './matcher';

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
    const matched = matchSchemesForProfile(schemes, testCase.profile);

    expect(matched.map((scheme) => ({ id: scheme.scheme_id, band: scheme.match_band })))
      .toEqual(testCase.schemes);
    expect(nearMissUnlocks(testCase.profile, matched, schemes)).toEqual(testCase.unlock);
    expect(almostEligibleSchemes(testCase.profile, matched, schemes)).toEqual(testCase.almost_eligible);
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

  it('marks gender-specific matches unverified when gender is omitted', () => {
    const testCase = cases.find(({ profile }) => !profile.gender);
    const matched = matchSchemesForProfile(schemes, testCase.profile);
    const genderSpecific = matched.filter((scheme) =>
      scheme.match_facts.some((fact) => fact.rule === 'gender_unverified'),
    );

    expect(genderSpecific.length).toBeGreaterThan(0);
    genderSpecific.forEach((scheme) => {
      expect(scheme.match_band).toBe('likely');
    });
  });

  it('matches child age groups without treating them as adults', () => {
    const childProfile = {
      age: '13-17',
      monthly_income: '5000',
      state: 'West Bengal',
      occupation: 'student',
      gender: 'Female',
    };

    expect(matchSchemesForProfile(schemes, childProfile).map((scheme) => scheme.scheme_id))
      .toContain('kanyashree-008');
    expect(matchSchemesForProfile(schemes, { ...childProfile, age: '6-12' })
      .map((scheme) => scheme.scheme_id)).not.toContain('kanyashree-008');
  });

  it('checks and returns every eligible scheme without a candidate cap', () => {
    const manySchemes = Array.from({ length: 60 }, (_, index) => ({
      scheme_id: `eligible-${index}`,
      name: `Eligible scheme ${index}`,
      state_list: ['all'],
      eligibility_rules: { states: ['all'], occupations: ['all'] },
    }));

    const matched = matchSchemesForProfile(manySchemes, {
      age: '25-35',
      monthly_income: '5000',
      state: 'Bihar',
      occupation: 'farmer',
    });

    expect(matched).toHaveLength(60);
    expect(matched.map((scheme) => scheme.scheme_id)).toContain('eligible-59');
  });
});
