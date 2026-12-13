import { describe, expect, it } from 'vitest';
import { buildApplicantProfile, householdMemberName } from './household';

describe('household applicant profiles', () => {
  it('uses shared household attributes and the selected member’s personal answers', () => {
    const applicant = buildApplicantProfile({
      state: 'Bihar',
      monthly_income: '18000',
      family_size: 4,
      age: '35-50',
      occupation: 'farmer',
      gender: 'Male',
      has_land: true,
      land_size_acres: 3,
    }, {
      profile: {
        age: '13-17',
        occupation: 'student',
        gender: 'Female',
        has_land: false,
        land_size_acres: 0,
      },
    });

    expect(applicant).toMatchObject({
      state: 'Bihar',
      monthly_income: '18000',
      family_size: 4,
      age: '13-17',
      occupation: 'student',
      gender: 'Female',
      has_land: false,
    });
  });

  it('uses the localized relation label when no personal name was supplied', () => {
    expect(householdMemberName({ relation: 'child' }, (key) => key))
      .toBe('household.relations.child');
    expect(householdMemberName({ label: 'Anu', relation: 'child' }, (key) => key))
      .toBe('Anu');
  });
});
