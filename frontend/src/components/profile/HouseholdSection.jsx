import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../../store';
import { AGE_BANDS } from '../../constants/ageBands';
import { GENDER_OPTIONS, genderLabel } from '../../constants/genders';
import { OCCUPATION_OPTIONS, occupationLabel } from '../../constants/occupations';
import { buildApplicantProfile, householdMemberName } from '../../utils/household';

const EMPTY_MEMBER = {
  label: '',
  relation: 'spouse',
  age: '',
  gender: '',
  occupation: '',
  has_land: false,
  land_size_acres: 0,
};

const memberId = () => (
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
);

const HouseholdSection = ({ householdProfile }) => {
  const { t, i18n } = useTranslation();
  const members = useAppStore((state) => state.householdMembers);
  const addMember = useAppStore((state) => state.addHouseholdMember);
  const updateMember = useAppStore((state) => state.updateHouseholdMember);
  const removeMember = useAppStore((state) => state.removeHouseholdMember);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  const startAdd = () => {
    setError('');
    setForm({ ...EMPTY_MEMBER });
  };

  const startEdit = (member) => {
    setError('');
    setForm({ id: member.id, ...member, ...(member.profile || {}) });
  };

  const saveMember = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const details = {
      label: String(formData.get('label') || '').trim(),
      relation: String(formData.get('relation') || ''),
      profile: {
        age: String(formData.get('age') || ''),
        gender: String(formData.get('gender') || ''),
        occupation: String(formData.get('occupation') || ''),
        has_land: formData.get('has_land') === 'on',
        land_size_acres: Number(formData.get('land_size_acres') || 0),
      },
    };

    if (!details.profile.age || !details.profile.gender || !details.profile.occupation) {
      setError(t('household.required'));
      return;
    }

    if (form.id) {
      updateMember(form.id, details);
    } else {
      addMember({ id: memberId(), ...details });
    }
    setForm(null);
  };

  return (
    <section className="mt-8 border-t border-line pt-6" aria-labelledby="household-title">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 id="household-title" className="font-display text-xl font-bold text-ink mb-1">
            {t('household.title')}
          </h2>
          <p className="text-sm text-slate-600 mb-0">{t('household.description')}</p>
        </div>
        {!form && (
          <button
            type="button"
            onClick={startAdd}
            className="inline-flex items-center justify-center px-3.5 py-2 bg-ink text-white rounded-xl text-sm font-semibold min-h-[42px]"
          >
            {t('household.add')}
          </button>
        )}
      </div>

      <p className="text-xs text-slate-500 mb-4">{t('household.sharedDetails')}</p>

      {form && (
        <form onSubmit={saveMember} className="space-y-3 rounded-xl border border-line bg-surface p-4 mb-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-sm font-semibold text-ink">
              {t('household.relation')}
              <select
                name="relation"
                value={form.relation}
                onChange={(event) => setForm({ ...form, relation: event.target.value })}
                className="mt-1 w-full p-2.5 bg-white border border-line-strong rounded-xl"
              >
                {['spouse', 'child', 'parent', 'elderly_parent'].map((relation) => (
                  <option key={relation} value={relation}>{t(`household.relations.${relation}`)}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t('household.nameOptional')}
              <input
                name="label"
                value={form.label || ''}
                onChange={(event) => setForm({ ...form, label: event.target.value })}
                maxLength={40}
                className="mt-1 w-full p-2.5 bg-white border border-line-strong rounded-xl"
              />
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t('profile.age')}
              <select
                name="age"
                required
                value={form.age || ''}
                onChange={(event) => setForm({ ...form, age: event.target.value })}
                className="mt-1 w-full p-2.5 bg-white border border-line-strong rounded-xl"
              >
                <option value="">—</option>
                {AGE_BANDS.map((band) => <option key={band} value={band}>{band}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t('profile.gender')}
              <select
                name="gender"
                required
                value={form.gender || ''}
                onChange={(event) => setForm({ ...form, gender: event.target.value })}
                className="mt-1 w-full p-2.5 bg-white border border-line-strong rounded-xl"
              >
                <option value="">—</option>
                {GENDER_OPTIONS.map(({ value }) => (
                  <option key={value} value={value}>{genderLabel(value, i18n.language)}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">
              {t('profile.occupation')}
              <select
                name="occupation"
                required
                value={form.occupation || ''}
                onChange={(event) => setForm({ ...form, occupation: event.target.value })}
                className="mt-1 w-full p-2.5 bg-white border border-line-strong rounded-xl"
              >
                <option value="">—</option>
                {OCCUPATION_OPTIONS.map(({ value }) => (
                  <option key={value} value={value}>{occupationLabel(value, i18n.language)}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              name="has_land"
              checked={Boolean(form.has_land)}
              onChange={(event) => setForm({ ...form, has_land: event.target.checked })}
              className="w-4 h-4 accent-ink"
            />
            {t('profile.land')}
          </label>
          {form.has_land && (
            <label className="block text-sm font-semibold text-ink sm:max-w-xs">
              {t('profile.acres')}
              <input
                name="land_size_acres"
                type="number"
                min="0"
                step="0.1"
                value={form.land_size_acres ?? 0}
                onChange={(event) => setForm({ ...form, land_size_acres: event.target.value })}
                className="mt-1 w-full p-2.5 bg-white border border-line-strong rounded-xl"
              />
            </label>
          )}
          {error && <p className="text-sm text-red-700 mb-0" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 bg-ink text-white rounded-xl text-sm font-semibold">
              {t('household.save')}
            </button>
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 border border-line-strong rounded-xl text-sm font-semibold">
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {members.length === 0 ? (
        <p className="text-sm text-slate-500 mb-0">{t('household.empty')}</p>
      ) : (
        <ul className="space-y-3">
          {members.map((member) => {
            const name = householdMemberName(member, t);
            const applicantProfile = buildApplicantProfile(householdProfile, member);
            const profileComplete = Boolean(
              applicantProfile.age && applicantProfile.state && applicantProfile.occupation
              && applicantProfile.gender && applicantProfile.monthly_income,
            );
            return (
              <li key={member.id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink mb-0.5">{name}</p>
                    <p className="text-xs text-slate-500 mb-0">
                      {[member.profile?.age, member.profile?.gender && genderLabel(member.profile.gender, i18n.language)]
                        .filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {profileComplete ? (
                      <Link
                        to={`/check?member=${encodeURIComponent(member.id)}`}
                        className="px-3 py-2 bg-ink text-white rounded-xl text-xs font-semibold"
                      >
                        {t('household.check')}
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-500">{t('household.completeProfileFirst')}</span>
                    )}
                    <button type="button" onClick={() => startEdit(member)} className="px-3 py-2 border border-line-strong rounded-xl text-xs font-semibold">
                      {t('household.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(t('household.removeConfirm'))) removeMember(member.id);
                      }}
                      className="px-3 py-2 border border-line-strong text-red-700 rounded-xl text-xs font-semibold"
                    >
                      {t('household.remove')}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default HouseholdSection;
