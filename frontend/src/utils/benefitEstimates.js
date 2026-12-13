export const calculateBenefitEstimate = (scheme, profile = {}) => {
  const details = scheme?.benefit_details;
  if (details?.type !== 'cash' || !Number.isFinite(details.amount) || details.amount <= 0) {
    return null;
  }

  if (details.period === 'year') {
    return { amount: details.amount, period: 'year' };
  }

  if (details.period === 'month') {
    return {
      amount: details.amount,
      period: 'month',
      annualAmount: details.amount * 12,
    };
  }

  if (details.period === 'season' && details.per_unit === 'acre') {
    const acres = Number(profile.land_size_acres);
    if (!profile.has_land || !Number.isFinite(acres) || acres <= 0) return null;
    return {
      amount: details.amount * acres,
      period: 'season',
      rate: details.amount,
      quantity: acres,
      unit: 'acre',
    };
  }

  return null;
};
