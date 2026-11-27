import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { User, Save, ArrowLeft, Info } from 'lucide-react';
import { useAppStore } from '../store';
import { OCCUPATION_OPTIONS, OCCUPATION_VALUES, occupationLabel } from '../constants/occupations';
import { AGE_BANDS } from '../constants/ageBands';
import { INDIAN_STATES } from '../constants/states';

const profileSchema = z.object({
  age: z.string().optional(),
  state: z.string().optional(),
  occupation: z.string().optional(),
  monthly_income: z.string().optional(),
  family_size: z.coerce.number().min(1).default(1),
  has_land: z.boolean().default(false),
  land_size_acres: z.coerce.number().min(0).default(0),
});

const fieldClass = 'w-full p-3 bg-white text-ink border border-line-strong rounded-xl focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10 transition-colors text-base';

const Field = ({ label, children }) => (
  <div className="space-y-1.5">
    <label className="block text-sm font-semibold text-ink">{label}</label>
    {children}
  </div>
);

const Profile = () => {
  const { t, i18n } = useTranslation();
  const profile = useAppStore((state) => state.profile);
  const updateProfile = useAppStore((state) => state.updateProfile);

  const {
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      ...profile,
      // A free-text occupation ("Farmer") or a raw age (28) saved before these
      // pickers existed matches no rule, so those fields start blank instead.
      age: AGE_BANDS.includes(profile.age) ? profile.age : '',
      occupation: OCCUPATION_VALUES.includes(profile.occupation) ? profile.occupation : '',
    },
  });

  const hasLand = watch('has_land');

  const onSubmit = (data) => {
    updateProfile(data);
  };

  return (
    <div className="container max-w-2xl py-8 sm:py-12">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-ink transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        {t('common.back')}
      </Link>

      <div className="bg-white border border-line rounded-xl shadow-card p-5 sm:p-8">
        <div className="flex items-start gap-3 pb-5 mb-6 border-b border-line">
          <div className="w-10 h-10 rounded-xl bg-surface border border-line flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-slate-600" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-ink leading-tight">
              {t('profile.title')}
            </h1>
            <p className="text-sm text-slate-600 mb-0">
              {t('profile.subtitle')}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-line rounded-xl p-4 mb-6 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-sm text-slate-700 mb-0">
            {t('profile.note')}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t('profile.age')}>
              <select {...register('age')} className={fieldClass}>
                <option value="">—</option>
                {AGE_BANDS.map((band) => (
                  <option key={band} value={band}>{band}</option>
                ))}
              </select>
            </Field>

            <Field label={t('profile.state')}>
              <select {...register('state')} className={fieldClass}>
                <option value="">—</option>
                {INDIAN_STATES.map((state) => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </Field>

            <Field label={t('profile.occupation')}>
              <select {...register('occupation')} className={fieldClass}>
                <option value="">—</option>
                {OCCUPATION_OPTIONS.map(({ value }) => (
                  <option key={value} value={value}>{occupationLabel(value, i18n.language)}</option>
                ))}
              </select>
            </Field>

            <Field label={t('profile.income')}>
              <input
                {...register('monthly_income')}
                type="number"
                inputMode="numeric"
                placeholder={t('profile.incomePlaceholder')}
                className={fieldClass}
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label={t('profile.family')}>
                <input
                  {...register('family_size')}
                  type="number"
                  min="1"
                  placeholder={t('profile.familyPlaceholder')}
                  className={fieldClass}
                />
              </Field>
            </div>
          </div>

          <div className="pt-4 border-t border-line">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="has_land"
                {...register('has_land')}
                className="w-4 h-4 rounded border-line-strong accent-ink cursor-pointer"
              />
              <label htmlFor="has_land" className="text-sm font-medium text-ink cursor-pointer">
                {t('profile.land')}
              </label>
            </div>

            {hasLand && (
              <div className="mt-4 sm:w-1/2">
                <Field label={t('profile.acres')}>
                  <input
                    {...register('land_size_acres')}
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder={t('profile.acresPlaceholder')}
                    className={fieldClass}
                  />
                </Field>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-ink text-white py-3.5 px-4 font-semibold text-sm rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 min-h-[48px] mt-2"
          >
            <span>{isSubmitSuccessful ? t('profile.saved') : t('profile.save')}</span>
            <Save className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
