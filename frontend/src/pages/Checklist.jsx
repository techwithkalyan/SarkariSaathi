import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Printer, ClipboardList } from 'lucide-react';
import { useAppStore } from '../store';
import { useCheck } from '../hooks/useCheck';
import { isProfileComplete } from '../utils/profile';
import { formatReviewed } from '../constants/dataset';
import { translateDocument } from '../constants/documentNames';
import { occupationLabel } from '../constants/occupations';
import { portalLink } from '../lib/matcher';
import { documentGuidance } from '../utils/documentGuidance';

/**
 * /checklist — one printable sheet of every document the matched schemes ask
 * for, with the schemes that need it, so a kiosk or volunteer can tick items
 * off in one visit. Duplicated documents are merged once.
 */

// Schemes word the same document differently, so a citizen is not asked to
// bring "Bank Account", "Savings Bank Account" and "Bank/Post Office Account"
// as three separate rows.
const DOCUMENT_ALIASES = {
  'aadhaar linked with mobile': 'Aadhaar',
  'bank/post office account': 'Bank account',
  'savings bank account': 'Bank account',
};

const canonicalDocument = (document) =>
  DOCUMENT_ALIASES[String(document).trim().toLowerCase()] || String(document).trim();

const Checklist = () => {
  const { t, i18n } = useTranslation();
  const matchedSchemes = useAppStore((state) => state.matchedSchemes);
  const primaryProfile = useAppStore((state) => state.profile);
  const resultProfile = useAppStore((state) => state.resultProfile);
  const activeApplicant = useAppStore((state) => state.activeApplicant);
  const resultApplicant = useAppStore((state) => state.resultApplicant);
  const documentReadiness = useAppStore((state) => state.documentReadiness);
  const setDocumentReady = useAppStore((state) => state.setDocumentReady);
  const isTyping = useAppStore((state) => state.isTyping);
  const profile = resultProfile || activeApplicant?.profile || primaryProfile;
  const applicant = resultApplicant || activeApplicant;
  const applicantId = applicant?.id || 'primary';
  const readyDocuments = new Set(
    Array.isArray(documentReadiness[applicantId]) ? documentReadiness[applicantId] : [],
  );
  const { runCheck } = useCheck();
  const autoRan = useRef(false);
  const [failed, setFailed] = useState(false);

  const ready = isProfileComplete(profile);

  const build = () => {
    setFailed(false);
    runCheck(null).then((message) => {
      if (message) setFailed(true);
    });
  };

  // Printing can happen after a reload, so a direct visit rebuilds the match
  // set from the saved profile instead of showing an empty sheet.
  useEffect(() => {
    if (autoRan.current || !ready || matchedSchemes.length > 0) return;
    autoRan.current = true;
    build();
  }, [ready, matchedSchemes.length, runCheck]);

  const documents = useMemo(() => {
    const grouped = new Map();

    matchedSchemes.forEach((scheme) => {
      const name = scheme.name_en || scheme.name || 'Scheme';
      (scheme.required_documents || []).forEach((rawDocument) => {
        const document = canonicalDocument(rawDocument);
        if (!grouped.has(document)) grouped.set(document, { schemes: [], sources: [] });
        const owners = grouped.get(document);
        if (!owners.schemes.includes(name)) owners.schemes.push(name);
        const href = portalLink(scheme);
        if (href && !owners.sources.some((source) => source.href === href)) {
          try {
            const url = new URL(href);
            if (['http:', 'https:'].includes(url.protocol)) {
              owners.sources.push({ href: url.href, host: url.hostname.replace(/^www\./, '') });
            }
          } catch {
            // Invalid dataset links are omitted instead of shown as sources.
          }
        }
      });
    });

    return [...grouped.entries()]
      .map(([document, details]) => ({ document, ...details }))
      .sort((a, b) => a.document.localeCompare(b.document));
  }, [matchedSchemes]);
  const missingDocuments = documents.filter(({ document }) => !readyDocuments.has(document));

  const today = new Date().toLocaleDateString(`${i18n.language}-IN`, {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  if (matchedSchemes.length === 0) {
    return (
      <div className="container max-w-2xl py-12">
        <h1 className="font-display text-2xl font-bold mb-2">
          {ready && isTyping
            ? t('checklist.preparing')
            : failed
              ? t('checklist.failedTitle')
              : t('checklist.noTitle')}
        </h1>
        <p className="text-slate-600 mb-6">
          {ready && isTyping
            ? t('checklist.preparingBody')
            : failed
              ? t('checklist.failedBody')
              : t('checklist.noBody')}
        </p>
        {!(ready && isTyping) && (
          failed ? (
            <button
              type="button"
              onClick={build}
              className="inline-flex items-center gap-1.5 bg-ink text-white px-4 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
            >
              {t('checklist.retry')}
            </button>
          ) : (
            <Link
              to="/check"
              className="inline-flex items-center gap-1.5 bg-ink text-white px-4 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
            >
              {t('checklist.start')} →
            </Link>
          )
        )}
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-6 sm:py-10">
      <div className="no-print flex flex-wrap items-center gap-3 mb-6">
        <Link
          to="/results"
          className="tap-target inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t('checklist.back')}
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 bg-ink text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors min-h-[44px]"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          {t('checklist.print')}
        </button>
      </div>

      <article className="bg-white border border-line rounded-xl p-5 sm:p-8 print-sheet">
        <header className="pb-4 mb-5 border-b border-line">
          <p className="font-mono text-xs uppercase tracking-wider text-slate-500 mb-1">
            SarkariSaathi · {t('checklist.eyebrow')}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mb-1">
            {t('checklist.title')}
          </h1>
          <p className="text-sm text-slate-600 mb-0">
            {t('checklist.subtitle', {
              schemes: matchedSchemes.length,
              documents: documents.length,
              date: today,
            })}
          </p>
          {applicant?.label && (
            <p className="text-sm font-semibold text-ink mt-2 mb-0">
              {t('checklist.forPerson', { person: applicant.label })}
            </p>
          )}
          <p className={`mt-3 mb-0 rounded-xl px-3 py-2 text-sm font-semibold ${
            documents.length > 0 && missingDocuments.length === 0
              ? 'bg-eligible-soft text-eligible'
              : 'bg-caution-soft text-caution'
          }`} role="status">
            {documents.length === 0
              ? t('checklist.noneListed')
              : missingDocuments.length === 0
                ? t('checklist.readyToApply')
                : t('checklist.documentsMissing', { count: missingDocuments.length })}
          </p>
        </header>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm mb-5">
          {[
            ['checklist.age', profile.age],
            ['checklist.state', profile.state],
            ['checklist.occupation', profile.occupation && occupationLabel(profile.occupation, i18n.language)],
            ['checklist.income', profile.monthly_income ? `₹${Number(profile.monthly_income).toLocaleString('en-IN')}` : ''],
            ['checklist.land', profile.has_land ? t('checklist.acres', { count: profile.land_size_acres || 0 }) : t('checklist.landless')],
          ]
            .filter(([, value]) => value)
            .map(([labelKey, value]) => (
              <div key={labelKey} className="flex justify-between gap-3 border-b border-line/70 pb-1">
                <dt className="text-slate-500">{t(labelKey)}</dt>
                <dd className="font-semibold text-ink text-right capitalize">{value}</dd>
              </div>
            ))}
        </dl>

        <h2 className="text-xs uppercase tracking-wider font-semibold text-slate-500 mb-3">
          {t('checklist.takeOne')}
        </h2>

        <ul className="space-y-0">
          {documents.map(({ document, schemes, sources }) => {
            const guidance = documentGuidance(document, profile.state);
            return (
              <li
                key={document}
                className="flex items-start gap-3 py-2.5 border-b border-line last:border-b-0 print-break"
              >
              <input
                type="checkbox"
                id={`doc-${document.replace(/\s+/g, '-').toLowerCase()}`}
                className="mt-0.5 w-4 h-4 shrink-0 rounded border border-line-strong accent-ink"
                checked={readyDocuments.has(document)}
                onChange={(event) => setDocumentReady(applicantId, document, event.target.checked)}
              />
              <label
                htmlFor={`doc-${document.replace(/\s+/g, '-').toLowerCase()}`}
                className="min-w-0"
              >
                <span className="block text-sm font-semibold text-ink">
                  {translateDocument(document, i18n.language)}
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  {t('checklist.neededFor', { schemes: schemes.join(', ') })}
                </span>
                <span className="block text-xs text-slate-600 mt-1">
                  <span className="font-semibold">{t('checklist.whereToGet')} </span>
                  {t(guidance.key)}
                  {guidance.stateService && (
                    <> {t('checklist.stateService', { channel: guidance.stateService })}</>
                  )}
                </span>
                {sources.length > 0 ? (
                  <span className="block text-xs text-slate-500 mt-1">
                    {t('checklist.officialInstructions')}{' '}
                    {sources.map((source, index) => (
                      <React.Fragment key={source.href}>
                        {index > 0 && ', '}
                        <a href={source.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                          {source.host}
                        </a>
                      </React.Fragment>
                    ))}
                  </span>
                ) : (
                  <span className="block text-xs text-slate-500 mt-1">{t('checklist.issuerUnknown')}</span>
                )}
              </label>
            </li>
            );
          })}
        </ul>

        <footer className="mt-6 pt-4 border-t border-line text-xs text-slate-500 leading-relaxed">
          <p className="mb-1">
            {t('checklist.note', { date: formatReviewed(i18n.language) })}
          </p>
          <p className="mb-1">{t('checklist.sourceCaution')}</p>
          <p className="mb-0 flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {t('checklist.carry')}
          </p>
        </footer>
      </article>
    </div>
  );
};

export default Checklist;
