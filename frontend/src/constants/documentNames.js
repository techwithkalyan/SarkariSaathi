/*
 * Document names are short, generic nouns that can be translated reliably, so
 * they are translated here rather than in the dataset. Keys must match
 * backend/src/database/schemes.json exactly; anything unmapped falls back to
 * the published English wording, so a new document is never shown blank.
 */
const DOCUMENTS = {
  Aadhaar: { hi: 'आधार', te: 'ఆధార్', ta: 'ஆதார்', kn: 'ಆಧಾರ್' },
  'Aadhaar linked with mobile': {
    hi: 'मोबाइल से जुड़ा आधार',
    te: 'మొబైల్‌తో లింక్ చేసిన ఆధార్',
    ta: 'மொபைலுடன் இணைந்த ஆதார்',
    kn: 'ಮೊಬೈಲ್‌ಗೆ ಲಿಂಕ್ ಮಾಡಿದ ಆಧಾರ್',
  },
  'BPL/APL Card': { hi: 'बीपीएल/एपीएल कार्ड', te: 'బీపీఎల్/ఏపీఎల్ కార్డు', ta: 'பிபிஎல்/ஏபிஎல் அட்டை', kn: 'ಬಿಪಿಎಲ್/ಎಪಿಎಲ್ ಕಾರ್ಡ್' },
  'Bank Account': { hi: 'बैंक खाता', te: 'బ్యాంక్ ఖాతా', ta: 'வங்கிக் கணக்கு', kn: 'ಬ್ಯಾಂಕ್ ಖಾತೆ' },
  'Bank Account (Auto-debit mandate)': {
    hi: 'बैंक खाता (ऑटो-डेबिट अनुमति)',
    te: 'బ్యాంక్ ఖాతా (ఆటో-డెబిట్ అనుమతి)',
    ta: 'வங்கிக் கணக்கு (தானியங்கி பற்று அனுமதி)',
    kn: 'ಬ್ಯಾಂಕ್ ಖಾತೆ (ಸ್ವಯಂ ಡೆಬಿಟ್ ಅನುಮತಿ)',
  },
  'Bank Statement': { hi: 'बैंक विवरण', te: 'బ్యాంక్ స్టేట్‌మెంట్', ta: 'வங்கி அறிக்கை', kn: 'ಬ್ಯಾಂಕ್ ಹೇಳಿಕೆ' },
  'Bank/Post Office Account': {
    hi: 'बैंक/डाकघर खाता',
    te: 'బ్యాంక్/పోస్ట్ ఆఫీస్ ఖాతా',
    ta: 'வங்கி/அஞ்சலகக் கணக்கு',
    kn: 'ಬ್ಯಾಂಕ್/ಅಂಚೆ ಕಚೇರಿ ಖಾತೆ',
  },
  'Birth Certificate': { hi: 'जन्म प्रमाण पत्र', te: 'జనన ధృవీకరణ పత్రం', ta: 'பிறப்புச் சான்றிதழ்', kn: 'ಜನನ ಪ್ರಮಾಣಪತ್ರ' },
  'Business Proof': { hi: 'व्यवसाय का प्रमाण', te: 'వ్యాపార ధృవీకరణ', ta: 'வணிகச் சான்று', kn: 'ವ್ಯಾಪಾರದ ಪುರಾವೆ' },
  'Caste Certificate (if applicable)': {
    hi: 'जाति प्रमाण पत्र (यदि लागू हो)',
    te: 'కుల ధృవీకరణ పత్రం (వర్తిస్తే)',
    ta: 'சாதிச் சான்றிதழ் (பொருந்தினால்)',
    kn: 'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ (ಅನ್ವಯಿಸಿದರೆ)',
  },
  'Electricity Bill': { hi: 'बिजली बिल', te: 'విద్యుత్ బిల్లు', ta: 'மின் கட்டண ரசீது', kn: 'ವಿದ್ಯುತ್ ಬಿಲ್' },
  'Girl child birth certificate': {
    hi: 'बालिका का जन्म प्रमाण पत्र',
    te: 'ఆడపిల్ల జనన ధృవీకరణ పత్రం',
    ta: 'பெண் குழந்தை பிறப்புச் சான்றிதழ்',
    kn: 'ಹೆಣ್ಣು ಮಗುವಿನ ಜನನ ಪ್ರಮಾಣಪತ್ರ',
  },
  'Guardian Aadhaar': { hi: 'अभिभावक का आधार', te: 'సంరక్షకుడి ఆధార్', ta: 'பாதுகாவலர் ஆதார்', kn: 'ಪೋಷಕರ ಆಧಾರ್' },
  'Job Card': { hi: 'जॉब कार्ड', te: 'జాబ్ కార్డు', ta: 'வேலை அட்டை', kn: 'ಜಾಬ್ ಕಾರ್ಡ್' },
  'Land Deed': { hi: 'भूमि विलेख', te: 'భూమి పత్రం', ta: 'நிலப் பத்திரம்', kn: 'ಭೂಮಿ ದಾಖಲೆ (ಪಟ್ಟಾ)' },
  'Land Records': { hi: 'भूमि अभिलेख', te: 'భూమి రికార్డులు', ta: 'நிலப் பதிவுகள்', kn: 'ಭೂ ದಾಖಲೆಗಳು' },
  'MCP Card': { hi: 'एमसीपी कार्ड', te: 'ఎంసీపీ కార్డు', ta: 'எம்.சி.பி அட்டை', kn: 'ಎಂಸಿಪಿ ಕಾರ್ಡ್' },
  'Mobile Number': { hi: 'मोबाइल नंबर', te: 'మొబైల్ నంబర్', ta: 'கைபேசி எண்', kn: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' },
  'Pattadar Passbook': { hi: 'पट्टादार पासबुक', te: 'పట్టాదార్ పాస్‌బుక్', ta: 'பட்டாதார் பாஸ்புக்', kn: 'ಪಟ್ಟದಾರ ಪಾಸ್‌ಬುಕ್' },
  Photograph: { hi: 'फ़ोटो', te: 'ఫొటోగ్రాఫ్', ta: 'புகைப்படம்', kn: 'ಫೋಟೋ' },
  'Project Report': { hi: 'परियोजना रिपोर्ट', te: 'ప్రాజెక్ట్ రిపోర్ట్', ta: 'திட்ட அறிக்கை', kn: 'ಪ್ರಾಜೆಕ್ಟ್ ವರದಿ' },
  'Property Docs': { hi: 'संपत्ति दस्तावेज़', te: 'ఆస్తి పత్రాలు', ta: 'சொத்து ஆவணங்கள்', kn: 'ಆಸ್ತಿ ದಾಖಲೆಗಳು' },
  'Ration Card': { hi: 'राशन कार्ड', te: 'రేషన్ కార్డు', ta: 'குடும்ப அட்டை', kn: 'ಪಡಿತರ ಚೀಟಿ' },
  'Savings Bank Account': { hi: 'बचत बैंक खाता', te: 'పొదుపు బ్యాంక్ ఖాతా', ta: 'சேமிப்பு வங்கிக் கணக்கு', kn: 'ಉಳಿತಾಯ ಬ್ಯಾಂಕ್ ಖಾತೆ' },
  'Unmarried Certificate': {
    hi: 'अविवाहित प्रमाण पत्र',
    te: 'అవివాహిత ధృవీకరణ పత్రం',
    ta: 'திருமணமாகாத சான்றிதழ்',
    kn: 'ಅವಿವಾಹಿತ ಪ್ರಮಾಣಪತ್ರ',
  },
  'Vending Certificate (CoV)': {
    hi: 'वेंडिंग प्रमाण पत्र (सीओवी)',
    te: 'వెండింగ్ ధృవీకరణ పత్రం (CoV)',
    ta: 'விற்பனைச் சான்றிதழ் (CoV)',
    kn: 'ವೆಂಡಿಂಗ್ ಪ್ರಮಾಣಪತ್ರ (CoV)',
  },
};

/** Localised document name, or the published English name when unmapped. */
export const translateDocument = (name, language) =>
  DOCUMENTS[name]?.[language] || name;
