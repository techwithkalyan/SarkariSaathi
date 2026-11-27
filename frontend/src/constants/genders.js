// Gender answers: `value` is the token the backend rules compare against,
// `labels` is only what the citizen reads.
export const GENDER_OPTIONS = [
  { value: 'Female', labels: { hi: 'महिला', te: 'మహిళ', ta: 'பெண்', kn: 'ಮಹಿಳೆ' } },
  { value: 'Male', labels: { hi: 'पुरुष', te: 'పురుషుడు', ta: 'ஆண்', kn: 'ಪುರುಷ' } },
  { value: 'Other', labels: { hi: 'अन्य', te: 'ఇతర', ta: 'மற்றவை', kn: 'ಇತರೆ' } },
];

export const genderLabel = (value, language) => {
  const option = GENDER_OPTIONS.find((item) => item.value === value);
  if (!option) return value;
  return option.labels?.[language] || option.value;
};
