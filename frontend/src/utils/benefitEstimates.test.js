import { describe, expect, it } from 'vitest';
import { calculateBenefitEstimate } from './benefitEstimates';

describe('calculateBenefitEstimate', () => {
  it('uses the listed amount and period for fixed annual cash support', () => {
    expect(calculateBenefitEstimate({
      benefit_details: { type: 'cash', amount: 6000, period: 'year' },
    })).toEqual({ amount: 6000, period: 'year' });
  });

  it('annualizes a monthly amount with the twelve-month assumption visible in the result', () => {
    expect(calculateBenefitEstimate({
      benefit_details: { type: 'cash', amount: 2000, period: 'month' },
    })).toEqual({ amount: 2000, period: 'month', annualAmount: 24000 });
  });

  it('calculates an acreage-based seasonal amount only when land size is supplied', () => {
    const scheme = {
      benefit_details: { type: 'cash', amount: 5000, period: 'season', per_unit: 'acre' },
    };

    expect(calculateBenefitEstimate(scheme, { has_land: true, land_size_acres: 2 }))
      .toEqual({ amount: 10000, period: 'season', rate: 5000, quantity: 2, unit: 'acre' });
    expect(calculateBenefitEstimate(scheme, { has_land: false, land_size_acres: 2 })).toBeNull();
  });

  it('does not turn unsupported, non-cash or invalid amounts into estimates', () => {
    expect(calculateBenefitEstimate({ benefit_amount: '10000' })).toBeNull();
    expect(calculateBenefitEstimate({
      benefit_details: { type: 'loan', amount: 10000, period: 'year' },
    })).toBeNull();
    expect(calculateBenefitEstimate({
      benefit_details: { type: 'cash', amount: -1, period: 'year' },
    })).toBeNull();
  });
});
