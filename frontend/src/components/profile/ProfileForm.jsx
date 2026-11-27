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
import { Button } from '../shared/Button';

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
  const isProcessing = useRef(false);

  const { control, handleSubmit, trigger, watch, formState: { errors } } = useForm({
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

  // Automatic language recommendation based on selected state. Only the
  // languages this app actually ships are suggested; for a state whose
  // language we do not offer we leave the current language alone rather than
  // switching to an untranslated one.
  useEffect(() => {
    if (formValues.state) {
      const stateMap = {
        'Andhra Pradesh': 'te', 'Telangana': 'te',
        'Karnataka': 'kn',
        'Tamil Nadu': 'ta',
        'Bihar': 'hi', 'Chhattisgarh': 'hi', 'Delhi': 'hi', 'Haryana': 'hi', 
        'Himachal Pradesh': 'hi', 'Jharkhand': 'hi', 'Madhya Pradesh': 'hi', 
        'Rajasthan': 'hi', 'Uttar Pradesh': 'hi', 'Uttarakhand': 'hi', 'Chandigarh': 'hi',
      };
      
      const targetLang = stateMap[formValues.state];
      if (targetLang && targetLang !== i18n.language) {
        i18n.changeLanguage(targetLang);
        localStorage.setItem('SARKARI_SAATHI_LANG', targetLang);
      }
    }
  }, [formValues.state, i18n]);

  const steps = buildSteps(i18n.language);
  const activeSteps = steps.filter(step => !step.condition || step.condition(formValues));
  
  const handleNext = async () => {
    if (isProcessing.current) return;
    isProcessing.current = true;

    try {
      const stepField = activeSteps[currentStep].id;
      const isStepValid = await trigger(stepField);
      
      if (isStepValid) {
        if (currentStep < activeSteps.length - 1) {
          setCurrentStep(prev => prev + 1);
        } else {
          handleSubmit(onSubmit)();
        }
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
              >
                {step.options.map(({ value, label }) => {
                  const isSelected = field.value === value;
                  return (
                    <motion.button
                      key={value}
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
              <div className="grid grid-cols-2 gap-3 sm:gap-4" role="group" aria-labelledby="wizard-step-title">
                <motion.button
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
                  placeholder={step.placeholderKey ? t(step.placeholderKey) : undefined}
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

              return (
                <div className="relative w-full">
                  <input
                    type="text"
                    placeholder={step.placeholderKey ? t(step.placeholderKey) : undefined}
                    value={query}
                    autoComplete="off"
                    onChange={e => field.onChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.repeat) {
                        e.preventDefault();
                        if (filtered.length > 0) {
                          field.onChange(filtered[0]);
                          setTimeout(() => handleNext(), 100);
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
                            onClick={() => field.onChange(opt)}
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
                  {isTyping && filtered.length > 0 && !INDIAN_STATES.includes(field.value) && (
                    <div className="absolute z-50 left-0 w-full mt-1 bg-white border border-line rounded-xl max-h-52 overflow-y-auto shadow-overlay">
                      {filtered.map(opt => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => field.onChange(opt)}
                          className={`w-full text-left px-4 py-3 font-body text-sm border-b border-line last:border-b-0 transition-colors ${
                            field.value === opt ? 'bg-ink text-white font-semibold' : 'text-ink hover:bg-surface'
                          }`}
                        >
                          {opt}
                        </button>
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

  const currentStepData = activeSteps[currentStep];
  if (!currentStepData) return null;

  const errorMessage = errors[currentStepData?.id]
    ? t(`wizard.errors.${currentStepData.id}`)
    : undefined;

  return (
    <div className="w-full relative">
      {/* Step Progress Bar */}
      <div
        className="w-full h-1.5 bg-surface border border-line rounded-pill overflow-hidden mb-6"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={activeSteps.length}
        aria-valuenow={currentStep + 1}
        aria-label={t('wizard.stepOf', { current: currentStep + 1, total: activeSteps.length })}
      >
        <motion.div
          className="h-full bg-ink rounded-pill"
          initial={{ width: 0 }}
          animate={{ width: `${((currentStep + 1) / activeSteps.length) * 100}%` }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
        />
      </div>

      {/* Step Counter */}
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {t('wizard.stepOf', { current: currentStep + 1, total: activeSteps.length })}
        </span>
        <span className="text-xs font-semibold text-eligible bg-eligible-soft px-2 py-0.5 rounded-pill">
          {t('wizard.percent', {
            percent: Math.round(((currentStep + 1) / activeSteps.length) * 100),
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
            <h2 id="wizard-step-title" className="font-display text-2xl font-bold mb-5 text-ink leading-snug">
              {t(currentStepData.titleKey)}
            </h2>
            
            <div className="mb-3">
              {renderField(currentStepData)}
            </div>

            {/* Error Message */}
            <AnimatePresence>
              {errorMessage && (
                <motion.p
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
        </motion.div>
      </div>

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
          {currentStep === activeSteps.length - 1
            ? `${t('wizard.submit')} ⚡`
            : `${t('wizard.next')} →`}
        </Button>
      </div>
    </div>
  );
};

export default ProfileForm;
