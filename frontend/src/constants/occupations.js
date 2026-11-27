// The one list of occupation answers, shared by the wizard, the profile page
// and the profile schema. Each `value` must equal an
// `eligibility_rules.occupations` token in backend/src/database/schemes.json or
// no scheme can match it; `label` and `labels` are only what the citizen reads.
export const OCCUPATION_OPTIONS = [
  {
    value: 'farmer',
    label: 'Farmer',
    labels: { hi: 'किसान', te: 'రైతు', ta: 'விவசாயி', kn: 'ರೈತ' },
  },
  {
    value: 'laborer',
    label: 'Daily-wage worker',
    labels: { hi: 'दैनिक मज़दूर', te: 'రోజువారీ కూలీ', ta: 'தினக்கூலி தொழிலாளி', kn: 'ದಿನಗೂಲಿ ಕೆಲಸಗಾರ' },
  },
  {
    value: 'vendor',
    label: 'Street vendor / shop',
    labels: { hi: 'फेरीवाला / दुकान', te: 'వీధి వ్యాపారి / దుకాణం', ta: 'தெருவோர வியாபாரி / கடை', kn: 'ಬೀದಿ ವ್ಯಾಪಾರಿ / ಅಂಗಡಿ' },
  },
  {
    value: 'employed',
    label: 'Salaried employee',
    labels: { hi: 'वेतनभोगी कर्मचारी', te: 'జీతం పొందే ఉద్యోగి', ta: 'சம்பள ஊழியர்', kn: 'ಸಂಬಳದ ಉದ್ಯೋಗಿ' },
  },
  {
    value: 'business',
    label: 'Business owner',
    labels: { hi: 'व्यवसाय स्वामी', te: 'వ్యాపార యజమాని', ta: 'வணிக உரிமையாளர்', kn: 'ವ್ಯಾಪಾರ ಮಾಲೀಕ' },
  },
  {
    value: 'student',
    label: 'Student',
    labels: { hi: 'छात्र', te: 'విద్యార్థి', ta: 'மாணவர்', kn: 'ವಿದ್ಯಾರ್ಥಿ' },
  },
  {
    value: 'unemployed',
    label: 'Unemployed',
    labels: { hi: 'बेरोज़गार', te: 'నిరుద్యోగి', ta: 'வேலையில்லாதவர்', kn: 'ನಿರುದ್ಯೋಗಿ' },
  },
  {
    value: 'other',
    label: 'Other',
    labels: { hi: 'अन्य', te: 'ఇతర', ta: 'மற்றவை', kn: 'ಇತರೆ' },
  },
];

export const OCCUPATION_VALUES = OCCUPATION_OPTIONS.map((option) => option.value);

/** What a citizen reads for an occupation value, in their language. */
export const occupationLabel = (value, language) => {
  const option = OCCUPATION_OPTIONS.find((item) => item.value === value);
  if (!option) return value;
  return option.labels?.[language] || option.label;
};
