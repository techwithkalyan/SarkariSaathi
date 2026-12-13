import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { User, Save, ArrowLeft } from 'lucide-react';
import { useAppStore } from '../store';
import PrivacyNotice from '../components/shared/PrivacyNotice';
import { OCCUPATION_OPTIONS, OCCUPATION_VALUES, occupationLabel } from '../constants/occupations';
import { AGE_BANDS } from '../constants/ageBands';
import { INDIAN_STATES } from '../constants/states';
import { GENDER_OPTIONS, genderLabel } from '../constants/genders';
import HouseholdSection from '../components/profile/HouseholdSection';
import { disableNewMatchReminders, enableNewMatchReminders, reminderStatus } from '../services/reminders';

const EMPTY_PROFILE = {
  age: '',
  state: '',
  occupation: '',
  gender: '',
  monthly_income: '',
  family_size: 1,
  has_land: false,
  land_size_acres: 0,
};

const profileSchema = z.object({
  age: z.string().optional(),
  state: z.string().optional(),
  occupation: z.string().optional(),
  gender: z.string().optional(),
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
  const rememberProfile = useAppStore((state) => state.rememberProfile);
  const updateProfile = useAppStore((state) => state.updateProfile);
  const setRememberProfile = useAppStore((state) => state.setRememberProfile);
  const clearSavedData = useAppStore((state) => state.clearSavedData);
  const matchedSchemes = useAppStore((state) => state.matchedSchemes);
  const activeApplicant = useAppStore((state) => state.activeApplicant);
  const [clearStatus, setClearStatus] = React.useState('');
  const [remindersEnabled, setRemindersEnabled] = React.useState(() => reminderStatus().enabled);
  const [reminderMessage, setReminderMessage] = React.useState('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting, isSubmitSuccessful },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      ...EMPTY_PROFILE,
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

  const onClearSavedData = async () => {
    if (!window.confirm(t('profile.clearConfirm'))) return;

    setClearStatus('');
    try {
      await clearSavedData();
      reset(EMPTY_PROFILE);
      setRemindersEnabled(false);
      setReminderMessage('');
      setClearStatus(t('profile.clearSuccess'));
    } catch (error) {
      console.error('Failed to clear saved data', error);
      setClearStatus(t('profile.clearFailure'));
    }
  };

  const onReminderClick = async () => {
    setReminderMessage('');
    if (remindersEnabled) {
      if (disableNewMatchReminders()) {
        setRemindersEnabled(false);
        setReminderMessage(t('reminders.disabled'));
      } else {
        setReminderMessage(t('reminders.storageError'));
      }
      return;
    }

    const status = await enableNewMatchReminders(matchedSchemes, activeApplicant?.id || 'primary');
    if (status === 'enabled') {
      setRemindersEnabled(true);
      setReminderMessage(t('reminders.enabled'));
    } else {
      const messageKey = status === 'unsupported'
        ? 'reminders.unsupported'
        : status === 'storage-error'
          ? 'reminders.storageError'
          : 'reminders.denied';
      setReminderMessage(t(messageKey));
    }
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

        <div className="mb-6">
          <PrivacyNotice />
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

            <Field label={t('profile.gender')}>
              <select {...register('gender')} className={fieldClass}>
                <option value="">—</option>
                {GENDER_OPTIONS.map(({ value }) => (
                  <option key={value} value={value}>{genderLabel(value, i18n.language)}</option>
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

          <div className="flex items-start gap-3">
            <input
              type="checkbox"
              id="remember-profile"
              checked={rememberProfile}
              onChange={(event) => setRememberProfile(event.target.checked)}
              className="mt-1 w-4 h-4 shrink-0 rounded border-line-strong accent-ink cursor-pointer"
            />
            <label htmlFor="remember-profile" className="text-sm text-slate-700 cursor-pointer">
              {t('profile.rememberLongTerm')}
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-ink text-white py-3.5 px-4 font-semibold text-sm rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 min-h-[48px] mt-2"
          >
            <span>{isSubmitSuccessful ? t('profile.saved') : t('profile.save')}</span>
            <Save className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="border-t border-line pt-4">
            <button
              type="button"
              onClick={onClearSavedData}
              className="text-sm font-semibold text-red-700 underline underline-offset-2 hover:text-red-900"
            >
              {t('profile.clearData')}
            </button>
            {clearStatus && (
              <p className="mt-2 mb-0 text-sm text-slate-600" role="status">
                {clearStatus}
              </p>
            )}
          </div>
        </form>

        <HouseholdSection householdProfile={profile} />

        <section className="mt-8 border-t border-line pt-6" aria-labelledby="reminders-title">
          <h2 id="reminders-title" className="font-display text-xl font-bold text-ink mb-1">
            {t('reminders.title')}
          </h2>
          <p className="text-sm text-slate-600 mb-3">{t('reminders.description')}</p>
          <button
            type="button"
            onClick={onReminderClick}
            className="px-4 py-2.5 bg-ink text-white rounded-xl text-sm font-semibold min-h-[44px]"
          >
            {t(remindersEnabled ? 'reminders.turnOff' : 'reminders.turnOn')}
          </button>
          {reminderMessage && (
            <p className="mt-2 text-sm text-slate-600" role="status">{reminderMessage}</p>
          )}
        </section>
      </div>
    </div>
  );
};

export default Profile;
