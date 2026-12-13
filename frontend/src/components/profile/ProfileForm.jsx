import React, { useState, useEffect, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Check, AlertCircle } from 'lucide-react';
import { profileSchema } from '../../utils/validation';
import { OCCUPATION_OPTIONS, occupationLabel } from '../../constants/occupations';
import { AGE_BANDS } from '../../constants/ageBands';
import { GENDER_OPTIONS, genderLabel } from '../../constants/genders';
import { INDIAN_STATES, POPULAR_STATES } from '../../constants/states';
import { LANGUAGE_NAMES } from '../../constants/languages';
import { Button } from '../shared/Button';

const STATE_LANGUAGE_MAP = {
  'Andhra Pradesh': 'te',
  Telangana: 'te',
  Karnataka: 'kn',
  'Tamil Nadu': 'ta',
  Bihar: 'hi',
  Chhattisgarh: 'hi',
  Delhi: 'hi',
  Haryana: 'hi',
  'Himachal Pradesh': 'hi',
  Jharkhand: 'hi',
  'Madhya Pradesh': 'hi',
  Rajasthan: 'hi',
  'Uttar Pradesh': 'hi',
  Uttarakhand: 'hi',
  Chandigarh: 'hi',
};

// Step titles and hints are i18n keys, resolved at render so a language change
// applies immediately without rebuilding the form.
const buildSteps = (language) => [
  {
    id: 'age',
    titleKey: 'wizard.age',
    type: 'options',
    options: AGE_BANDS.map((band) => ({ value: band, label: band })),
  },
  { id: 'monthly_income', titleKey: 'wizard.income', type: 'text', placeholderKey: 'wizard.incomePlaceholder' },
  { id: 'state', titleKey: 'wizard.state', type: 'select', options: INDIAN_STATES, placeholderKey: 'wizard.statePlaceholder' },
  {
    id: 'occupation',
    titleKey: 'wizard.occupation',
    type: 'options',
    options: OCCUPATION_OPTIONS.map((option) => ({
      value: option.value,
      label: occupationLabel(option.value, language),
    })),
  },
  {
    id: 'gender',
    titleKey: 'wizard.gender',
    type: 'options',
    options: GENDER_OPTIONS.map((option) => ({
      value: option.value,
      label: genderLabel(option.value, language),
    })),
  },
  { id: 'has_land', titleKey: 'wizard.land', type: 'boolean' },
  {
    id: 'land_size_acres',
    titleKey: 'wizard.landAcres',
    type: 'number',
    placeholderKey: 'wizard.acresPlaceholder',
    condition: (data) => data.has_land === true,
  },
];

const ProfileForm = ({ onSubmit, initialData }) => {
  const { t, i18n } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);
  const [isStateSuggestionsOpen, setIsStateSuggestionsOpen] = useState(false);
  const [activeStateOption, setActiveStateOption] = useState(-1);
  const [suggestedLanguage, setSuggestedLanguage] = useState(null);
  const isProcessing = useRef(false);
  const stepHeadingRef = useRef(null);
  const previousStepRef = useRef(currentStep);

  const { control, handleSubmit, setFocus, trigger, watch, formState: { errors } } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: initialData || {
      age: '',
      monthly_income: '',
      state: '',
      occupation: '',
      gender: '',
      has_land: null,
      land_size_acres: '',
    },
    mode: 'onTouched'
  });

  const formValues = watch();

  useEffect(() => {
    if (previousStepRef.current === currentStep) return;
    previousStepRef.current = currentStep;
    stepHeadingRef.current?.focus();
  }, [currentStep]);

  useEffect(() => {
    const targetLanguage = STATE_LANGUAGE_MAP[formValues.state];
    setSuggestedLanguage(
      targetLanguage && targetLanguage !== i18n.language ? targetLanguage : null,
    );
  }, [formValues.state, i18n.language]);

  const steps = buildSteps(i18n.language);
  const activeSteps = steps.filter(step => !step.condition || step.condition(formValues));
  const totalSteps = activeSteps.length + 1;
  const isReviewStep = currentStep === activeSteps.length;
  const currentStepData = isReviewStep ? null : activeSteps[currentStep];

  if (!isReviewStep && !currentStepData) return null;

  const errorMessage = currentStepData && errors[currentStepData.id]
    ? t(`wizard.errors.${currentStepData.id}`)
    : undefined;

  const handleNext = async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;

    try {
      if (isReviewStep) {
        await handleSubmit(onSubmit)();
        return;
      }

      const stepField = currentStepData.id;
      const isStepValid = await trigger(stepField);
      
      if (isStepValid) {
        setCurrentStep(prev => prev + 1);
      } else {
        setFocus(stepField);
      }
    } finally {
      setTimeout(() => {
        isProcessing.current = false;
      }, 150);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const renderField = (step) => {
    switch (step.type) {
      case 'options':
        return (
          <Controller
            name={step.id}
            control={control}
            render={({ field }) => (
              <div
                className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3"
                role="group"
                aria-labelledby="wizard-step-title"
                aria-describedby={errors[step.id] ? `wizard-error-${step.id}` : undefined}
              >
                {step.options.map(({ value, label }, index) => {
                  const isSelected = field.value === value;
                  return (
                    <motion.button
                      key={value}
                      ref={index === 0 ? field.ref : undefined}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => field.onChange(value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.repeat) {
                          e.preventDefault();
                          handleNext();
                        }
                      }}
                      aria-pressed={isSelected}
                      className={`p-3 rounded-xl border text-sm font-semibold transition-colors min-h-[48px] flex items-center justify-center gap-1.5 text-center ${
                        isSelected
                          ? 'bg-ink text-white border-ink'
                          : 'bg-white text-ink border-line-strong hover:border-ink hover:bg-surface'
                      }`}
                    >
                      <span>{label}</span>
                      {isSelected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    </motion.button>
                  );
                })}
              </div>
            )}
          />
        );
      case 'boolean':
        return (
          <Controller
            name={step.id}
            control={control}
            render={({ field }) => (
              <div
                className="grid grid-cols-2 gap-3 sm:gap-4"
                role="group"
                aria-labelledby="wizard-step-title"
                aria-describedby={errors[step.id] ? `wizard-error-${step.id}` : undefined}
              >
                <motion.button
                  ref={field.ref}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => field.onChange(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.repeat) {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  aria-pressed={field.value === true}
                  className={`p-4 rounded-xl border text-sm font-semibold transition-colors min-h-[52px] flex items-center justify-center gap-2 ${
                    field.value === true
                      ? 'bg-ink text-white border-ink'
                      : 'bg-white text-ink border-line-strong hover:border-ink hover:bg-surface'
                  }`}
                >
                  <span>{t('wizard.ownLand')}</span>
                  {field.value === true && <Check className="w-4 h-4" aria-hidden="true" />}
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => field.onChange(false)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.repeat) {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  aria-pressed={field.value === false && field.value !== null}
                  className={`p-4 rounded-xl border text-sm font-semibold transition-colors min-h-[52px] flex items-center justify-center gap-2 ${
                    field.value === false && field.value !== null
                      ? 'bg-ink text-white border-ink'
                      : 'bg-white text-ink border-line-strong hover:border-ink hover:bg-surface'
                  }`}
                >
                  <span>{t('wizard.landless')}</span>
                  {field.value === false && field.value !== null && <Check className="w-4 h-4" aria-hidden="true" />}
                </motion.button>
              </div>
            )}
          />
        );
      case 'text':
      case 'number':
        return (
          <Controller
            name={step.id}
            control={control}
            render={({ field }) => (
              <div className="w-full">
                <input
                  type={step.type}
                  inputMode={step.id === 'monthly_income' ? 'numeric' : undefined}
                  placeholder={step.placeholderKey ? t(step.placeholderKey) : undefined}
                  aria-labelledby="wizard-step-title"
                  aria-invalid={Boolean(errors[step.id])}
                  aria-describedby={errors[step.id] ? `wizard-error-${step.id}` : undefined}
                  {...field}
                  onChange={e => {
                    const val = step.type === 'number' ? (e.target.value ? Number(e.target.value) : '') : e.target.value;
                    field.onChange(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.repeat) {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  className="w-full p-3.5 text-base font-body bg-white text-ink border border-line-strong rounded-xl focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
                />
              </div>
            )}
          />
        );
      case 'select':
        return (
          <Controller
            name={step.id}
            control={control}
            render={({ field }) => {
              const query = field.value || '';
              const isTyping = query.trim().length > 0;
              const filtered = INDIAN_STATES
                .filter(s => s.toLowerCase().includes(query.toLowerCase()));
              const suggestionsVisible = isStateSuggestionsOpen
                && isTyping
                && filtered.length > 0
                && !INDIAN_STATES.includes(field.value);

              const selectState = (state) => {
                field.onChange(state);
                setIsStateSuggestionsOpen(false);
                setActiveStateOption(-1);
              };

              return (
                <div className="relative w-full">
                  <input
                    type="text"
                    ref={field.ref}
                    placeholder={step.placeholderKey ? t(step.placeholderKey) : undefined}
                    aria-labelledby="wizard-step-title"
                    aria-invalid={Boolean(errors[step.id])}
                    aria-describedby={errors[step.id] ? `wizard-error-${step.id}` : undefined}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={suggestionsVisible}
                    aria-controls={suggestionsVisible ? 'state-suggestions' : undefined}
                    aria-activedescendant={
                      suggestionsVisible && activeStateOption >= 0
                        ? `state-option-${activeStateOption}`
                        : undefined
                    }
                    value={query}
                    autoComplete="off"
                    onChange={e => {
                      field.onChange(e.target.value);
                      setIsStateSuggestionsOpen(true);
                      setActiveStateOption(-1);
                    }}
                    onFocus={() => {
                      if (isTyping && filtered.length > 0 && !INDIAN_STATES.includes(field.value)) {
                        setIsStateSuggestionsOpen(true);
                      }
                    }}
                    onBlur={() => {
                      setIsStateSuggestionsOpen(false);
                      setActiveStateOption(-1);
                    }}
                    onKeyDown={(e) => {
                      if (
                        (e.key === 'ArrowDown' || e.key === 'ArrowUp')
                        && isTyping
                        && filtered.length > 0
                        && !INDIAN_STATES.includes(field.value)
                      ) {
                        e.preventDefault();
                        const direction = e.key === 'ArrowDown' ? 1 : -1;
                        if (!suggestionsVisible) {
                          setIsStateSuggestionsOpen(true);
                          setActiveStateOption(direction === 1 ? 0 : filtered.length - 1);
                        } else {
                          setActiveStateOption((current) => {
                            if (current < 0) return direction === 1 ? 0 : filtered.length - 1;
                            return (current + direction + filtered.length) % filtered.length;
                          });
                        }
                        return;
                      }

                      if (e.key === 'Escape' && suggestionsVisible) {
                        e.preventDefault();
                        setIsStateSuggestionsOpen(false);
                        setActiveStateOption(-1);
                        return;
                      }

                      if (e.key === 'Enter' && !e.repeat) {
                        e.preventDefault();
                        if (suggestionsVisible) {
                          selectState(filtered[activeStateOption] || filtered[0]);
                        } else {
                          handleNext();
                        }
                      }
                    }}
                    className="w-full p-3.5 text-base font-body bg-white text-ink border border-line-strong rounded-xl focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
                  />

                  {/* Popular quick-pick buttons */}
                  {!isTyping && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-slate-500 mb-2">
                        {t('wizard.quickPick')}
                      </p>
                      <div className="flex flex-wrap gap-1.5 sm:gap-2">
                        {POPULAR_STATES.map(opt => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => selectState(opt)}
                            aria-pressed={field.value === opt}
                            className={`px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors ${
                              field.value === opt
                                ? 'bg-ink text-white border-ink'
                                : 'bg-white border-line-strong text-slate-700 hover:border-ink hover:bg-surface'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Filtered dropdown list */}
                  {suggestionsVisible && (
                    <div
                      id="state-suggestions"
                      role="listbox"
                      className="absolute z-50 left-0 w-full mt-1 bg-white border border-line rounded-xl max-h-52 overflow-y-auto shadow-overlay"
                    >
                      {filtered.map((opt, index) => (
                        <div
                          key={opt}
                          id={`state-option-${index}`}
                          role="option"
                          aria-selected={activeStateOption === index}
                          onPointerDown={(event) => event.preventDefault()}
                          onClick={() => selectState(opt)}
                          className={`w-full text-left px-4 py-3 font-body text-sm border-b border-line last:border-b-0 transition-colors cursor-pointer ${
                            activeStateOption === index
                              ? 'bg-ink text-white font-semibold'
                              : 'text-ink hover:bg-surface'
                          }`}
                        >
                          {opt}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }}
          />
        );
      default:
        return null;
    }
  };

  const monthlyIncome = String(formValues.monthly_income ?? '').trim();
  const reviewFields = [
    { id: 'age', label: t('profile.age'), value: formValues.age },
    {
      id: 'monthly_income',
      label: t('profile.income'),
      value: monthlyIncome.startsWith('₹') ? monthlyIncome : `₹ ${monthlyIncome}`,
    },
    { id: 'state', label: t('profile.state'), value: formValues.state },
    {
      id: 'occupation',
      label: t('profile.occupation'),
      value: occupationLabel(formValues.occupation, i18n.language),
    },
    {
      id: 'gender',
      label: t('wizard.gender'),
      value: genderLabel(formValues.gender, i18n.language),
    },
    {
      id: 'has_land',
      label: t('profile.land'),
      value: formValues.has_land ? t('wizard.ownLand') : t('wizard.landless'),
    },
    ...(formValues.has_land
      ? [{
          id: 'land_size_acres',
          label: t('profile.acres'),
          value: t('checklist.acres', { count: formValues.land_size_acres }),
        }]
      : []),
  ];

  return (
    <div className="w-full relative">
      {/* Step Progress Bar */}
      <div
        className="w-full h-1.5 bg-surface border border-line rounded-pill overflow-hidden mb-6"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-valuenow={currentStep + 1}
        aria-label={t('wizard.stepOf', { current: currentStep + 1, total: totalSteps })}
      >
        <motion.div
          className="h-full bg-ink rounded-pill"
          initial={{ width: 0 }}
          animate={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
        />
      </div>

      {/* Step Counter */}
      <div className="flex justify-between items-center mb-3">
        <span
          className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          aria-live="polite"
          aria-atomic="true"
        >
          {t('wizard.stepOf', { current: currentStep + 1, total: totalSteps })}
        </span>
        <span className="text-xs font-semibold text-eligible bg-eligible-soft px-2 py-0.5 rounded-pill">
          {t('wizard.percent', {
            percent: Math.round(((currentStep + 1) / totalSteps) * 100),
          })}
        </span>
      </div>

      <div className="py-2 min-h-[200px] flex flex-col justify-center">
        {/* The step panel is keyed on the step index instead of wrapped in
            AnimatePresence: waiting for an exit animation leaves the old
            question on screen when animations are paused (background tab,
            reduced motion), so the wizard looked frozen. Mounting the new
            step immediately keeps it usable in every case. */}
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full"
        >
          {isReviewStep ? (
            <>
              <h2
                ref={stepHeadingRef}
                id="wizard-step-title"
                tabIndex={-1}
                className="font-display text-2xl font-bold mb-2 text-ink leading-snug focus:outline-2 focus:outline-offset-2 focus:outline-ink"
              >
                {t('wizard.reviewTitle')}
              </h2>
              <p className="text-sm text-slate-600 mb-5">
                {t('wizard.reviewIntro')}
              </p>
              <dl className="divide-y divide-line rounded-xl border border-line bg-white">
                {reviewFields.map(({ id, label, value }) => (
                  <div key={id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                      <dd className="text-sm font-medium text-ink mb-0 break-words">{value}</dd>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      className="shrink-0"
                      aria-label={t('wizard.editAnswer', { answer: label })}
                      onClick={() => {
                        const stepIndex = activeSteps.findIndex(step => step.id === id);
                        if (stepIndex !== -1) setCurrentStep(stepIndex);
                      }}
                    >
                      {t('wizard.edit')}
                    </Button>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <>
            <h2
              ref={stepHeadingRef}
              id="wizard-step-title"
              tabIndex={-1}
              className="font-display text-2xl font-bold mb-5 text-ink leading-snug focus:outline-2 focus:outline-offset-2 focus:outline-ink"
            >
              {t(currentStepData.titleKey)}
            </h2>
            
            <div className="mb-3">
              {renderField(currentStepData)}
            </div>

            {/* Error Message */}
            <AnimatePresence>
              {errorMessage && (
                <motion.p
                  id={`wizard-error-${currentStepData.id}`}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="text-sm text-rose-700 font-medium mt-2.5 flex items-center gap-1.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </motion.p>
              )}
            </AnimatePresence>
            </>
          )}
        </motion.div>
      </div>

      {suggestedLanguage && (
        <div className="mt-4 rounded-xl border border-line bg-surface p-3 sm:p-4">
          <p className="text-sm font-semibold text-ink mb-3" role="status" aria-live="polite">
            {t('wizard.languageSuggestion', {
              language: LANGUAGE_NAMES[suggestedLanguage],
            })}
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setSuggestedLanguage(null)}
            >
              {t('wizard.keepCurrentLanguage')}
            </Button>
            <Button
              type="button"
              variant="primary"
              className="flex-1"
              onClick={() => {
                localStorage.setItem('SARKARI_SAATHI_LANG', suggestedLanguage);
                i18n.changeLanguage(suggestedLanguage);
                setSuggestedLanguage(null);
              }}
            >
              {t('wizard.switchLanguage', {
                language: LANGUAGE_NAMES[suggestedLanguage],
              })}
            </Button>
          </div>
        </div>
      )}

      {/* Navigation Controls */}
      <div className="flex gap-2.5 sm:gap-4 mt-6 pt-5 border-t border-line">
        <Button 
          variant="secondary" 
          onClick={handleBack} 
          disabled={currentStep === 0}
          className="flex-1"
        >
          ← {t('common.back')}
        </Button>
        <Button 
          variant="primary" 
          onClick={handleNext}
          className="flex-1"
        >
          {isReviewStep
            ? `${t('wizard.submit')} →`
            : `${t('wizard.next')} →`}
        </Button>
      </div>
    </div>
  );
};

export default ProfileForm;
