const STATE_SERVICES = {
  'Andhra Pradesh': 'MeeSeva',
  Telangana: 'MeeSeva',
  'Tamil Nadu': 'e-Sevai',
  Karnataka: 'Seva Sindhu',
  Rajasthan: 'e-Mitra',
};

export const documentGuidance = (document, state) => {
  const name = String(document || '').toLowerCase();
  let key = 'checklist.issuerGeneral';

  if (name.includes('aadhaar')) key = 'checklist.issuerAadhaar';
  else if (name.includes('bank') || name.includes('post office')) key = 'checklist.issuerBank';
  else if (name.includes('birth certificate')) key = 'checklist.issuerBirth';
  else if (name.includes('land') || name.includes('pattadar') || name.includes('property')) {
    key = 'checklist.issuerLand';
  } else if (name.includes('income') || name.includes('caste') || name.includes('bpl')
    || name.includes('apl') || name.includes('unmarried')) {
    key = 'checklist.issuerCertificate';
  } else if (name.includes('job card')) key = 'checklist.issuerJob';
  else if (name.includes('mcp')) key = 'checklist.issuerHealth';

  const stateService = ['checklist.issuerBirth', 'checklist.issuerLand', 'checklist.issuerCertificate']
    .includes(key)
    ? STATE_SERVICES[state] || ''
    : '';
  return { key, stateService };
};
