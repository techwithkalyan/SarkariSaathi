export const buildApplicantProfile = (householdProfile, member) => ({
  ...householdProfile,
  ...(member?.profile || {}),
  state: householdProfile.state,
  monthly_income: householdProfile.monthly_income,
  family_size: householdProfile.family_size,
});

export const householdMemberName = (member, t) =>
  member?.label?.trim() || t(`household.relations.${member?.relation}`, {
    defaultValue: t('household.member'),
  });
