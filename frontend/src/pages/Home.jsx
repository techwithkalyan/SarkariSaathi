import React from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Users, HandHeart, Building2, TriangleAlert, Plus, Minus } from 'lucide-react';
import { Button } from '../components/shared/Button';
import { SCHEME_COUNT, DATA_SOURCE, formatReviewed } from '../constants/dataset';
import { homeCopy } from '../constants/homeCopy';

// Section shell: one max width, one vertical rhythm, on every breakpoint.
const Section = ({ children, className = '' }) => (
  <section className={`container max-w-5xl ${className}`}>{children}</section>
);

const Eyebrow = ({ children }) => (
  <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-slate-500">
    {children}
  </span>
);

const Hero = React.memo(({ title, subtitle, startButtonText, onStart, reviewed, eyebrowText, noteText }) => (
  <Section className="pt-12 sm:pt-20 pb-10 sm:pb-16 text-center">
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="inline-flex items-center gap-2 px-3 py-1 rounded-pill border border-line bg-surface text-slate-700 mb-6"
    >
      <span className="w-1.5 h-1.5 rounded-pill bg-eligible" aria-hidden="true" />
      <Eyebrow>{eyebrowText}</Eyebrow>
    </motion.div>

    <motion.h1
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.05 }}
      className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink mb-4 max-w-3xl mx-auto"
    >
      {title}
    </motion.h1>

    <motion.p
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.1 }}
      className="text-base sm:text-lg text-slate-600 max-w-xl mx-auto mb-8"
    >
      {subtitle}
    </motion.p>

    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.15 }}
      className="flex flex-col items-center"
    >
      <Button onClick={onStart} variant="primary" className="w-full sm:w-auto px-8">
        {startButtonText} →
      </Button>
      <p className="text-xs text-slate-500 mt-3">
        {noteText}
      </p>
    </motion.div>
  </Section>
));

Hero.displayName = 'Hero';

const FeatureCards = React.memo(({ features }) => (
  <Section className="pb-12 sm:pb-16">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
      {features.map((feature, idx) => (
        <div
          key={idx}
          className="card-fade-up flex flex-col bg-white border border-line rounded-xl shadow-card p-5 sm:p-6"
          style={{ animationDelay: `${idx * 0.06}s` }}
        >
          <span className="font-mono text-xs text-slate-500 mb-4">
            {String(idx + 1).padStart(2, '0')}
          </span>

          <h3 className="font-display text-lg sm:text-xl font-bold text-ink mb-2">
            {feature.title}
          </h3>

          <p className="text-sm text-slate-600 mb-4">
            {feature.desc}
          </p>

          <ul className="space-y-2 mb-5">
            {feature.bullets.map((point, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                <span className="mt-2 w-1 h-1 rounded-pill bg-slate-400 shrink-0" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="mt-auto pt-4 border-t border-line">
            <Eyebrow>{feature.tag}</Eyebrow>
          </div>
        </div>
      ))}
    </div>
  </Section>
));

FeatureCards.displayName = 'FeatureCards';

// The three audience cards keep their icons; the wording comes from the copy
// module so every language reads as one piece rather than translated fragments.
const PERSONA_ICONS = [Users, HandHeart, Building2];

const fill = (text, values) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, value),
    text,
  );

function Home({ onStart }) {
  const { t, i18n } = useTranslation();
  const copy = homeCopy(i18n.language);
  const reviewed = formatReviewed(i18n.language);
  const [activeFaq, setActiveFaq] = React.useState(null);

  const features = React.useMemo(() => [
    {
      title: t('home.feature1Title'),
      desc: t('home.feature1Desc'),
      bullets: copy.bullets1.map((line) => fill(line, { count: SCHEME_COUNT })),
      tag: fill(copy.tag1, { count: SCHEME_COUNT }),
    },
    {
      title: t('home.feature2Title'),
      desc: t('home.feature2Desc'),
      bullets: copy.bullets2,
      tag: copy.tag2,
    },
    {
      title: t('home.feature3Title'),
      desc: t('home.feature3Desc'),
      bullets: copy.bullets3,
      tag: copy.tag3,
    },
  ], [t, copy]);

  return (
    <div className="bg-canvas">
      <Hero
        title={t('home.title')}
        subtitle={t('home.subtitle')}
        startButtonText={t('home.startButton')}
        onStart={onStart}
        reviewed={reviewed}
        eyebrowText={fill(t('home.rulesReviewed'), { count: SCHEME_COUNT, date: reviewed })}
        noteText={t('home.heroNote')}
      />

      <div className="container max-w-5xl">
        <div className="h-px bg-line" />
      </div>

      <div className="pt-12 sm:pt-16">
        <FeatureCards features={features} />
      </div>

      {/* About & Manifesto */}
      <Section className="pb-12 sm:pb-16">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8 sm:mb-10">
          <div>
            <Eyebrow>{copy.about.eyebrow}</Eyebrow>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-2">
              {copy.about.title}
            </h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 max-w-md">
            {copy.about.intro}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-6">
          <div className="bg-surface border border-line rounded-xl p-5 sm:p-6">
            <h3 className="font-display text-lg font-bold text-ink mb-3">{copy.about.objectiveTitle}</h3>
            <p className="text-sm text-slate-700 mb-3">
              {copy.about.objective1}
            </p>
            <p className="text-sm text-slate-700 mb-0">
              {copy.about.objective2}
            </p>
          </div>

          <div className="bg-white border border-line rounded-xl p-5 sm:p-6">
            <h3 className="font-display text-lg font-bold text-ink mb-3">{copy.about.specsTitle}</h3>
            <dl className="divide-y divide-line text-sm">
              {[
                [copy.about.status, copy.about.statusValue],
                [copy.about.sources, DATA_SOURCE],
                [copy.about.coverage, fill(copy.about.coverageValue, { count: SCHEME_COUNT })],
                [copy.about.reviewed, reviewed],
                [copy.about.privacy, copy.about.privacyValue],
                [copy.about.affiliation, copy.about.affiliationValue],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between items-baseline gap-4 py-2.5">
                  <dt className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{label}</dt>
                  <dd className="text-right font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-12 sm:mb-16">
          {copy.personas.map(({ title, body }, idx) => {
            const Icon = PERSONA_ICONS[idx];
            return (
              <div key={title} className="bg-white border border-line rounded-xl p-5 sm:p-6">
                <Icon className="w-5 h-5 text-slate-400 mb-3" aria-hidden="true" />
                <h4 className="font-display text-base font-bold mb-1.5 text-ink">{title}</h4>
                <p className="text-sm text-slate-600 mb-0">{body}</p>
              </div>
            );
          })}
        </div>

        {/* How it works */}
        <div className="bg-surface border border-line rounded-xl p-5 sm:p-8 mb-6 sm:mb-8">
          <h3 className="font-display text-2xl font-bold mb-6 sm:mb-8 tracking-tight text-ink">
            {t('home.howItWorks')}
          </h3>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {copy.steps.map((step, idx) => (
              <li key={step.title} className="flex gap-3.5">
                <span className="shrink-0 w-7 h-7 rounded-pill bg-ink text-white flex items-center justify-center font-mono text-xs">
                  {idx + 1}
                </span>
                <div>
                  <h4 className="font-body text-base font-bold mb-1 text-ink">{step.title}</h4>
                  <p className="text-sm text-slate-600 mb-0">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Disclaimer */}
        <div className="border border-amber-200 bg-caution-soft rounded-xl p-4 sm:p-5 mb-6 sm:mb-8 flex gap-3">
          <TriangleAlert className="w-5 h-5 text-caution shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="font-body text-sm font-bold text-amber-900 mb-1">
              {copy.disclaimer.title}
            </h4>
            <p className="text-sm text-amber-900/90 mb-0">
              {fill(copy.disclaimer.body, { date: reviewed })}
            </p>
          </div>
        </div>

        {/* FAQ */}
        <div className="border border-line rounded-xl bg-white shadow-card p-5 sm:p-8">
          <h3 className="font-display text-2xl font-bold mb-4 tracking-tight text-ink">
            {t('home.faqTitle')}
          </h3>

          <div className="divide-y divide-line">
            {copy.faq.map((item, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setActiveFaq(isOpen ? null : idx)}
                    className="w-full text-left py-3.5 font-body text-sm sm:text-base font-semibold flex justify-between items-center gap-4 text-ink hover:text-slate-600 transition-colors"
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${idx}`}
                  >
                    <span className="leading-snug">{item.q}</span>
                    {isOpen
                      ? <Minus className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      : <Plus className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />}
                  </button>
                  <div
                    id={`faq-answer-${idx}`}
                    className="grid overflow-hidden transition-[grid-template-rows] duration-200 ease-out"
                    style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                    aria-hidden={!isOpen}
                  >
                    <div className="overflow-hidden">
                      <p className="text-sm text-slate-600 pb-3.5 mb-0">
                        {fill(item.a, { count: SCHEME_COUNT })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Section>
    </div>
  );
}

export default Home;
