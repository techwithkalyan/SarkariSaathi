import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { formatReviewed } from '../../constants/dataset';
import { translateDocument } from '../../constants/documentNames';
import { occupationLabel } from '../../constants/occupations';
import { genderLabel } from '../../constants/genders';

// What the backend's match band means in plain language. A percentage is not
// used here on purpose: the same score can mean "no limit applies" or "one
// condition only partly fits", so only the strength of the fit is shown.
const MATCH_BANDS = {
  strong: { labelKey: 'card.strong', hintKey: 'card.strongHint', tone: 'border-emerald-200 bg-eligible-soft text-eligible' },
  likely: { labelKey: 'card.likely', hintKey: 'card.likelyHint', tone: 'border-amber-200 bg-caution-soft text-caution' },
  check: { labelKey: 'card.check', hintKey: 'card.checkHint', tone: 'border-line bg-surface text-slate-600' },
};

const BENEFIT_LABELS = {
  variable: 'Varies by category',
  daily_wage: 'Guaranteed daily wage',
  property_rights: 'Property ownership rights',
  '1000_5000_pm': '₹1,000 – ₹5,000 / month',
};

/** Turn the stored benefit value into something a citizen can read. */
const formatBenefit = (value) => {
  if (value === null || value === undefined) return '';
  const raw = String(value).trim();
  if (!raw) return '';
  if (/^\d+$/.test(raw)) return formatCurrency(Number(raw));
  return BENEFIT_LABELS[raw] || raw.replace(/_/g, ' ');
};

const SectionLabel = ({ children }) => (
  <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold mb-2">
    {children}
  </p>
);

export const SchemeCard = ({ scheme }) => {
  const [expanded, setExpanded] = useState(false);
  const { t, i18n } = useTranslation();
  const detailsId = useId();

  const band = MATCH_BANDS[scheme.match_band] || MATCH_BANDS.check;
  const tone = band.tone;

  const documents = Array.isArray(scheme.required_documents) ? scheme.required_documents : [];
  const steps = Array.isArray(scheme.steps_to_apply) ? scheme.steps_to_apply : [];
  const stateList = Array.isArray(scheme.state_list) && scheme.state_list.length
    ? scheme.state_list
    : ['all'];
  const isCentral = stateList.includes('all');
  const description = scheme.description_en || scheme.description || '';
  // Rule results from the matcher. `match_facts` is the structured form and is
  // rendered in the citizen's language; `match_reasons` is the older English
  // sentence list, kept as a fallback for a response cached before the change.
  const facts = Array.isArray(scheme.match_facts) ? scheme.match_facts : [];
  const money = (value) => Number(value).toLocaleString('en-IN');
  const factText = (fact) => {
    switch (fact.rule) {
      case 'income_none': return t('card.reasons.incomeNone');
      case 'income_under': return t('card.reasons.incomeUnder', { cap: money(fact.cap) });
      case 'age_none': return t('card.reasons.ageNone');
      case 'age_between': return t('card.reasons.ageBetween', { band: fact.band, min: fact.min, max: fact.max });
      case 'age_min': return t('card.reasons.ageMin', { band: fact.band, min: fact.min });
      case 'age_max': return t('card.reasons.ageMax', { band: fact.band, max: fact.max });
      case 'occupation_all': return t('card.reasons.occupationAll');
      case 'occupation_covered':
        return t('card.reasons.occupationCovered', {
          occupation: occupationLabel(fact.occupation, i18n.language),
        });
      case 'state_all': return t('card.reasons.stateAll');
      case 'state_scheme': return t('card.reasons.stateScheme', { state: fact.state });
      case 'land': return t('card.reasons.land');
      case 'gender':
        return t('card.reasons.gender', {
          genders: (fact.genders || []).map((value) => genderLabel(value, i18n.language)).join(' / '),
        });
      default: return '';
    }
  };
  const reasons = facts.length
    ? facts.map(factText).filter(Boolean)
    : (Array.isArray(scheme.match_reasons) ? scheme.match_reasons : []);

  // Provenance: the host of the official portal, only when the scheme has one.
  const portalHost = (() => {
    try {
      return scheme.apply_link
        ? new URL(scheme.apply_link).hostname.replace(/^www\./, '')
        : '';
    } catch {
      return '';
    }
  })();

  const collapsedDocCount = 4;
  const visibleDocuments = expanded ? documents : documents.slice(0, collapsedDocCount);
  const hiddenDocCount = documents.length - visibleDocuments.length;

  const documentLabel = (documentName) => translateDocument(documentName, i18n.language);

  return (
    <motion.article
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-white border border-line hover:border-line-strong transition-colors rounded-xl p-4 sm:p-5 select-text"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
            <span className="text-xs text-slate-500">
              {isCentral ? t('card.centralScheme') : t('card.stateScheme', { state: stateList[0] })}
            </span>
            {formatBenefit(scheme.benefit_amount) && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-xs font-semibold text-eligible">
                  {formatBenefit(scheme.benefit_amount)}
                </span>
              </>
            )}
          </div>

          <h4 className="font-display text-base font-bold tracking-tight text-ink leading-snug break-words">
            {scheme.name_en || scheme.name}
          </h4>
        </div>

        <span
          className={`shrink-0 border rounded-pill px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}
          title={t(band.hintKey)}
        >
          {t(band.labelKey)}
        </span>
      </div>

      {description && (
        <p className="mt-2 text-sm text-slate-600 mb-0">
          {description}
        </p>
      )}

      {reasons.length > 0 && (
        <p className="mt-2 mb-0 text-xs text-slate-500">
          <span className="font-semibold text-slate-600">{t('card.why')}:</span>{' '}
          {reasons.slice(0, 3).join(' · ')}
        </p>
      )}

      {documents.length > 0 && (
        <div className="mt-4">
          <SectionLabel>{t('card.documents')}</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {visibleDocuments.map((doc, idx) => (
              <span
                key={idx}
                className="rounded-xl border border-line bg-surface px-2 py-1 text-xs text-slate-700"
              >
                {documentLabel(doc)}
              </span>
            ))}
            {hiddenDocCount > 0 && (
              <span className="rounded-xl border border-dashed border-line-strong px-2 py-1 text-xs text-slate-500">
                {t('card.more', { count: hiddenDocCount })}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-4 pt-3 border-t border-line">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls={detailsId}
          className="tap-target flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-slate-600 hover:text-ink transition-colors min-h-[36px]"
        >
          {expanded ? t('card.hideDetails') : t('card.howToApply')}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {scheme.apply_link ? (
          <a
            href={scheme.apply_link}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target sm:ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 bg-ink text-white text-xs uppercase tracking-wider font-semibold hover:bg-slate-800 transition-colors rounded-xl min-h-[38px]"
          >
            {t('card.portal')}
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        ) : (
          <span className="sm:ml-auto text-xs text-slate-500">
            {t('card.portalMissing')}
          </span>
        )}
      </div>

      {portalHost && (
        <p className="mt-2 mb-0 text-xs text-slate-500">
          {t('card.source', { host: portalHost, date: formatReviewed(i18n.language) })}
        </p>
      )}

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={detailsId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="mt-3 pt-3 border-t border-line space-y-4">
              {documents.length > collapsedDocCount && (
                <div>
                  <SectionLabel>{t('card.allDocuments')}</SectionLabel>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                    {documents.map((doc, idx) => (
                      <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                        <span className="mt-2 w-1 h-1 rounded-pill bg-slate-400 shrink-0" aria-hidden="true" />
                        <span>{documentLabel(doc)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <SectionLabel>{t('card.howToApply')}</SectionLabel>

                {steps.length > 0 ? (
                  <ol className="space-y-2">
                    {steps.map((step, idx) => {
                      // action_local is Telugu in the dataset, so it is only
                      // correct when Telugu is the selected language.
                      const localStep = i18n.language === 'te' ? step.action_local : '';
                      const action =
                        typeof step === 'string'
                          ? step
                          : localStep || step.action_en || step.action_local;

                      return (
                        <li key={idx} className="flex gap-2.5 items-start">
                          <span className="font-mono text-xs text-slate-500 w-5 shrink-0 mt-0.5">
                            {String((typeof step === 'object' && step.step) || idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-sm text-slate-700">{action}</span>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="text-sm text-slate-600 italic">
                    {t('card.applyFallback')}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
};
