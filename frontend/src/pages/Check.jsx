import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import ProfileForm from '../components/profile/ProfileForm';
import PrivacyNotice from '../components/shared/PrivacyNotice';
import { useAppStore } from '../store';
import { useCheck } from '../hooks/useCheck';
import { buildApplicantProfile, householdMemberName } from '../utils/household';

/** /check — the eligibility wizard. Submitting moves to /results. */
const Check = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [running, setRunning] = useState(false);
  const profile = useAppStore((state) => state.profile);
  const householdMembers = useAppStore((state) => state.householdMembers);
  const updateProfile = useAppStore((state) => state.updateProfile);
  const updateHouseholdMember = useAppStore((state) => state.updateHouseholdMember);
  const setActiveApplicant = useAppStore((state) => state.setActiveApplicant);
  const clearMessages = useAppStore((state) => state.clearMessages);
  const clearResults = useAppStore((state) => state.clearResults);
  const { runCheck } = useCheck();
  const member = householdMembers.find((item) => item.id === searchParams.get('member'));
  const memberName = member ? householdMemberName(member, t) : '';
  const initialProfile = member ? buildApplicantProfile(profile, member) : undefined;

  const handleSubmit = async (data) => {
    const updatedProfile = member
      ? { ...initialProfile, ...data }
      : { ...profile, ...data };
    const applicant = member
      ? { id: member.id, label: memberName, relation: member.relation, profile: updatedProfile }
      : null;

    if (member) {
      updateHouseholdMember(member.id, {
        profile: {
          ...member.profile,
          age: data.age,
          gender: data.gender,
          occupation: data.occupation,
          has_land: data.has_land,
          land_size_acres: data.land_size_acres || 0,
        },
      });
    } else {
      updateProfile(updatedProfile);
    }
    setActiveApplicant(applicant);
    clearMessages();
    clearResults();
    setRunning(true);
    await runCheck(null, updatedProfile, applicant);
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
        {member ? t('check.titleFor', { person: memberName }) : t('check.title')}
      </h1>
      <p className="text-slate-600 text-base leading-relaxed mb-5 max-w-md">
        {t('check.intro')}
      </p>

      <div className="mb-6">
        <PrivacyNotice />
      </div>

      <ProfileForm key={member?.id || 'primary'} onSubmit={handleSubmit} initialData={initialProfile} />

      {running && (
        <p className="text-sm text-slate-500 mt-4 mb-0" role="status">
          {t('check.running')}
        </p>
      )}
    </div>
  );
};

export default Check;
