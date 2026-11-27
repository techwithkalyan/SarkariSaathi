import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import ProfileForm from '../components/profile/ProfileForm';
import { useAppStore } from '../store';
import { useCheck } from '../hooks/useCheck';

/** /check — the eligibility wizard. Submitting moves to /results. */
const Check = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [running, setRunning] = useState(false);
  const { profile, updateProfile, clearMessages, clearResults } = useAppStore();
  const { runCheck } = useCheck();

  const handleSubmit = async (data) => {
    const updatedProfile = { ...profile, ...data };
    updateProfile(updatedProfile);
    clearMessages();
    clearResults();
    setRunning(true);
    await runCheck(null, updatedProfile);
    setRunning(false);
    navigate('/results');
  };

  return (
    <div className="container max-w-xl py-6 sm:py-10">
      <Link
        to="/"
        className="tap-target inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-ink transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        {t('common.back')}
      </Link>

      <p className="text-xs uppercase tracking-wider font-semibold text-slate-500 mb-3">
        {t('check.eyebrow')}
      </p>
      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mb-2">
        {t('check.title')}
      </h1>
      <p className="text-slate-600 text-base leading-relaxed mb-8 max-w-md">
        {t('check.intro')}
      </p>

      <ProfileForm onSubmit={handleSubmit} />

      {running && (
        <p className="text-sm text-slate-500 mt-4 mb-0" role="status">
          {t('check.running')}
        </p>
      )}
    </div>
  );
};

export default Check;
