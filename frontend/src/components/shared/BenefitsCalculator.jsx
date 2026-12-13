import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loadSchemes } from '../../lib/schemes';
import { calculateBenefitEstimate } from '../../utils/benefitEstimates';
import { formatCurrency } from '../../utils/formatters';

const BenefitsCalculator = ({ matchedSchemes, profile }) => {
  const { t } = useTranslation();
  const [dataset, setDataset] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadSchemes()
      .then((schemes) => {
        if (active) setDataset(schemes);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, []);

  const estimates = useMemo(() => {
    if (!dataset) return [];
    const matchedIds = new Set(matchedSchemes.map((scheme) => scheme.scheme_id));
    return dataset
      .filter((scheme) => matchedIds.has(scheme.scheme_id))
      .map((scheme) => ({
        scheme,
        estimate: calculateBenefitEstimate(scheme, profile),
      }))
      .filter(({ estimate }) => estimate);
  }, [dataset, matchedSchemes, profile]);

  if (!matchedSchemes.length) return null;

  return (
    <section className="container max-w-3xl py-3 no-print" aria-labelledby="benefits-calculator-title">
      <div className="rounded-xl border border-line bg-white p-4">
        <h2 id="benefits-calculator-title" className="font-display text-base font-bold text-ink mb-1">
          {t('benefitCalculator.title')}
        </h2>
        <p className="text-xs text-slate-600 mb-3">{t('benefitCalculator.note')}</p>

        {failed ? (
          <p className="text-sm text-slate-600 mb-0" role="status">{t('benefitCalculator.unavailable')}</p>
        ) : !dataset ? (
          <p className="text-sm text-slate-500 mb-0" role="status">{t('common.loading')}</p>
        ) : estimates.length ? (
          <ul className="space-y-2">
            {estimates.map(({ scheme, estimate }) => (
              <li key={scheme.scheme_id} className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-medium text-ink">{scheme.name}</span>
                <span className="font-semibold text-eligible">
                  {estimate.period === 'year' && t('benefitCalculator.perYear', {
                    amount: formatCurrency(estimate.amount),
                  })}
                  {estimate.period === 'month' && t('benefitCalculator.perMonth', {
                    amount: formatCurrency(estimate.amount),
                    annual: formatCurrency(estimate.annualAmount),
                  })}
                  {estimate.period === 'season' && t('benefitCalculator.perSeason', {
                    rate: formatCurrency(estimate.rate),
                    acres: estimate.quantity,
                    amount: formatCurrency(estimate.amount),
                  })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600 mb-0">{t('benefitCalculator.noEstimate')}</p>
        )}
      </div>
    </section>
  );
};

export default BenefitsCalculator;
