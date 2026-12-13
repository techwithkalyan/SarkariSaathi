/* The rules engine, ported from `backend/src/eligibility/rules.py` and
   `matcher.py`, so a check can be answered on the device when the network is
   gone. Every function mirrors its Python counterpart one-to-one, including
   the order the rules are checked in, because the offline answer must be the
   same answer.

   Parity is not assumed: `shared/offline-parity/cases.json` records the match
   set Python produces for a set of profiles, and both
   `backend/tests/test_parity.py` and `frontend/src/lib/matcher.test.js` assert
   against it. Change a rule on one side only and a test fails. */

// Schemes store income ceilings as the buckets the wizard collects.
// "50k+" is open-ended, so it imposes no ceiling.
export const INCOME_BUCKET_CAPS = {
  '0-10k': 10000,
  '10-25k': 25000,
  '25-50k': 50000,
  '50k+': null,
};

// Wizard age groups -> (youngest, oldest) someone in that group can be.
export const AGE_BUCKETS = {
  '0-5': [0, 5],
  '6-12': [6, 12],
  '13-17': [13, 17],
  '18-25': [18, 25],
  '25-35': [25, 35],
  '35-50': [35, 50],
  '50-60': [50, 60],
  '60+': [60, 120],
};

// When two groups of near misses are the same size, lead with the condition a
// citizen can actually do something about.
export const UNLOCK_PRIORITY = ['income', 'land', 'state', 'age', 'gender', 'disability'];

// Python's str() of a missing value, so the search query tokenises the same way
// on both sides. Only used where Python formats a value into a string.
const pyString = (value) => (value === null || value === undefined ? 'None' : String(value));

const lower = (value) => pyString(value).trim().toLowerCase();

// Python's str.capitalize(): first letter up, the rest down.
const capitalize = (value) => {
  const text = String(value);
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
};

/** Turn whatever the form sends into a monthly rupee amount. */
export const parseIncome = (value) => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;

  const text = String(value).toLowerCase().replace(/,/g, '').replace(/₹/g, '').trim();
  const match = text.match(/(\d+(?:\.\d+)?)\s*(k|lakh|lac|crore|cr)?/);
  if (!match) return null;

  let amount = Number(match[1]);
  const unit = match[2];
  if (unit === 'k') amount *= 1000;
  else if (unit === 'lakh' || unit === 'lac') amount *= 100000;
  else if (unit === 'crore' || unit === 'cr') amount *= 10000000;
  return amount;
};

export const rulesOf = (scheme) => (scheme && scheme.eligibility_rules) || {};

/** Monthly income ceiling for a scheme, or null when it has no ceiling. */
export const incomeCap = (rules = {}) => {
  const raw = rules.income_max;
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return raw;

  const key = String(raw).toLowerCase().replace(/ /g, '');
  if (Object.prototype.hasOwnProperty.call(INCOME_BUCKET_CAPS, key)) return INCOME_BUCKET_CAPS[key];
  if (['all', 'any', 'none', ''].includes(key)) return null;
  return parseIncome(raw);
};

/** [youngest, oldest] the profile's age group can represent. */
export const ageBounds = (profile = {}) => {
  const raw = profile.age;
  if (typeof raw === 'number') return [Math.trunc(raw), Math.trunc(raw)];

  const key = String(raw ?? '').trim();
  if (Object.prototype.hasOwnProperty.call(AGE_BUCKETS, key)) return AGE_BUCKETS[key];

  const numbers = key.match(/\d+/g) || [];
  if (numbers.length === 2) return [Number(numbers[0]), Number(numbers[1])];
  if (numbers.length === 1 && key.endsWith('+')) return [Number(numbers[0]), 120];
  return null;
};

function* rejectionReasonCandidates(scheme, profile = {}) {
  const rules = rulesOf(scheme);
  if (!Object.keys(rules).length) return; // no written rules, everyone is eligible

  if (rules.has_land && !profile.has_land) yield { rule: 'land' };

  if (rules.is_disabled && !profile.is_disabled) yield { rule: 'disability' };

  // State-reserved scheme: only offered to residents of the listed states.
  // Official English state names are kept as published; only the comparison is
  // case-insensitive.
  const rawStates = rules.states || scheme.state_list || ['all'];
  const schemeStates = rawStates.map((state) => String(state).trim().toLowerCase());
  const userState = lower(profile.state || '');
  if (!schemeStates.includes('all') && userState && !schemeStates.includes(userState)) {
    yield {
      rule: 'state',
      states: rawStates.map(String).filter((state) => state.toLowerCase() !== 'all'),
    };
  }

  // Gender-reserved scheme (maternity, girl-child, women-headed households).
  const rawGenders = rules.gender || [];
  const schemeGenders = rawGenders.map((gender) => String(gender).trim().toLowerCase());
  const userGender = lower(profile.gender || '');
  if (schemeGenders.length && userGender && !schemeGenders.includes(userGender)) {
    yield { rule: 'gender', genders: rawGenders.map((gender) => capitalize(String(gender))) };
  }

  // Income ceiling: a household above the cap for a below-poverty-line scheme
  // must not see that scheme at all.
  const cap = incomeCap(rules);
  const income = parseIncome(profile.monthly_income);
  if (cap !== null && income !== null && income > cap) yield { rule: 'income', cap };

  // Statutory age window: only drop when the whole age group is outside it.
  const bounds = ageBounds(profile);
  if (bounds) {
    const [youngest, oldest] = bounds;
    const ageMin = rules.age_min;
    const ageMax = rules.age_max;
    if (ageMin !== null && ageMin !== undefined && oldest < ageMin) {
      yield { rule: 'age', min: ageMin, max: ageMax ?? null };
    } else if (ageMax !== null && ageMax !== undefined && youngest > ageMax) {
      yield { rule: 'age', min: ageMin ?? null, max: ageMax };
    }
  }

}

/** Every recorded hard rule this profile fails for the scheme. */
export const rejectionReasons = (scheme, profile = {}) =>
  Array.from(rejectionReasonCandidates(scheme, profile));

/** The first rule that rejects the scheme, preserving the existing check order. */
export const rejectionReason = (scheme, profile = {}) =>
  rejectionReasonCandidates(scheme, profile).next().value || null;

/** 0..1 fit against the scheme's income ceiling (1 when it has none). */
export const incomeMatchScore = (scheme, profile = {}) => {
  const cap = incomeCap(rulesOf(scheme));
  const income = parseIncome(profile.monthly_income);
  if (cap === null || income === null) return 1;
  if (income <= cap * 0.75) return 1;
  if (income <= cap) return 0.7; // qualifies, but sits right at the ceiling
  return 0;
};

/** 0..1 fit against the scheme's age window (1 when it has none). */
export const ageMatchScore = (scheme, profile = {}) => {
  const rules = rulesOf(scheme);
  const ageMin = rules.age_min;
  const ageMax = rules.age_max;
  const bounds = ageBounds(profile);
  if (!bounds || ((ageMin === null || ageMin === undefined) && (ageMax === null || ageMax === undefined))) {
    return 1;
  }

  const [youngest, oldest] = bounds;
  if (ageMin !== null && ageMin !== undefined && oldest < ageMin) return 0;
  if (ageMax !== null && ageMax !== undefined && youngest > ageMax) return 0;
  if (
    (ageMin !== null && ageMin !== undefined && youngest < ageMin) ||
    (ageMax !== null && ageMax !== undefined && oldest > ageMax)
  ) {
    return 0.5; // group straddles the limit
  }
  return 1;
};

/** Soft check for occupation points. */
export const checkOccupationMatch = (scheme, profile = {}) => {
  const occupations = rulesOf(scheme).occupations || ['all'];
  if (occupations.includes('all')) return true;
  return occupations.map((value) => String(value).toLowerCase()).includes(lower(profile.occupation || ''));
};

/** Soft check for state points. */
export const checkStateMatch = (scheme, profile = {}) => {
  const states = (scheme && scheme.state_list) || ['all'];
  if (states.includes('all')) return true;
  return states.map((value) => String(value).toLowerCase()).includes(lower(profile.state || ''));
};

/** Weighted score (ordering only) plus the band the card actually shows. */
export const calculateMatchDetails = (scheme, profile = {}) => {
  const incomeFit = incomeMatchScore(scheme, profile);
  const ageFit = ageMatchScore(scheme, profile);
  const occupationMatch = checkOccupationMatch(scheme, profile);
  const stateMatch = checkStateMatch(scheme, profile);
  const genders = (rulesOf(scheme).gender || []).map((gender) => lower(gender));
  const genderMatch = !genders.length || genders.includes(lower(profile.gender || ''));

  // Income 35 / occupation 25 / state 15 / age 15 / gender 10
  const score =
    (
      35 * incomeFit
      + 25 * Number(occupationMatch)
      + 15 * Number(stateMatch)
      + 15 * ageFit
      + 10 * Number(genderMatch)
    ) / 100;

  // Hard failures were already removed, so this counts confirmed fit only.
  const fullConditions = [
    incomeFit >= 1,
    ageFit >= 1,
    occupationMatch,
    stateMatch,
    genderMatch,
  ].filter(Boolean).length;

  let band = 'check';
  if (fullConditions === 5) band = 'strong';
  else if (fullConditions >= 2) band = 'likely';

  return { score, band };
};

/** The rule results that put this scheme in the list, as data. */
export const describeMatchFacts = (scheme, profile = {}) => {
  const rules = rulesOf(scheme);
  const facts = [];

  const cap = incomeCap(rules);
  const income = parseIncome(profile.monthly_income);
  if (cap === null) facts.push({ rule: 'income_none' });
  else if (income !== null) facts.push({ rule: 'income_under', income, cap });

  const ageMin = rules.age_min;
  const ageMax = rules.age_max;
  const band = profile.age;
  if (ageMin !== null && ageMin !== undefined && ageMax !== null && ageMax !== undefined) {
    facts.push({ rule: 'age_between', band, min: ageMin, max: ageMax });
  } else if (ageMin !== null && ageMin !== undefined) {
    facts.push({ rule: 'age_min', band, min: ageMin });
  } else if (ageMax !== null && ageMax !== undefined) {
    facts.push({ rule: 'age_max', band, max: ageMax });
  } else {
    facts.push({ rule: 'age_none' });
  }

  const occupations = rules.occupations || ['all'];
  if (occupations.includes('all')) facts.push({ rule: 'occupation_all' });
  else facts.push({ rule: 'occupation_covered', occupation: profile.occupation });

  const states = rules.states || (scheme && scheme.state_list) || ['all'];
  if (states.includes('all')) facts.push({ rule: 'state_all', state: profile.state });
  else facts.push({ rule: 'state_scheme', state: states[0] });

  if (rules.has_land) facts.push({ rule: 'land' });

  const genders = rules.gender || [];
  if (genders.length) {
    if (profile.gender) facts.push({ rule: 'gender', genders });
    else facts.push({ rule: 'gender_unverified' });
  }

  return facts;
};

/** The official application portal recorded for a scheme, or "". */
export const portalLink = (scheme) => {
  for (const step of scheme?.steps_to_apply || []) {
    const link = String(step.link || '').trim();
    if (link.startsWith('http')) return link;
  }
  const existing = String(scheme?.apply_link || '').trim();
  return existing.startsWith('http') ? existing : '';
};

const schemeDetails = (scheme) => ({
  scheme_id: scheme.scheme_id,
  name_en: scheme.name || 'Unknown Scheme',
  name_local: scheme.name || 'Unknown Scheme',
  description_en: scheme.description || '',
  state_list: scheme.state_list || ['all'],
  application_mode: scheme.application_mode || '',
  benefit_amount: scheme.benefit_amount || 'Varies',
  eligibility_match_score: 0,
  required_documents: scheme.required_documents || ['Aadhaar', 'Bank Account'],
  steps_to_apply: scheme.steps_to_apply || [
    { step: 1, action_en: 'Register online', action_local: 'Register online', link: null },
  ],
  apply_link: '',
  state_specific: '',
  contact: { 'Toll-free': '1800-000-0000' },
});

/** Rank schemes by term overlap, mirroring `local_scheme_search`. */
export const localSchemeSearch = (schemes, queryText, topK = 50) => {
  // Python's \w covers every Unicode letter, so split on anything that is not
  // a letter, number or underscore rather than JavaScript's ASCII \w.
  const tokens = new Set(
    String(queryText || '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}_]+/u)
      .filter((token) => token.length > 2),
  );

  const scored = (schemes || []).map((scheme) => {
    const text = ['name', 'description', 'benefit_amount', 'state_list']
      .map((field) => String(scheme[field] ?? ''))
      .join(' ')
      .toLowerCase();
    let score = 0;
    tokens.forEach((token) => {
      if (text.includes(token)) score += 1;
    });
    return [score, scheme.scheme_id];
  });

  scored.sort((a, b) => {
    if (b[0] !== a[0]) return b[0] - a[0];
    return String(a[1] ?? '').localeCompare(String(b[1] ?? ''), 'en');
  });

  return scored.slice(0, topK).map(([, id]) => id).filter(Boolean);
};

/** The single condition that would add the most schemes to this match set. */
export const nearMissUnlocks = (profile, matchedSchemes = [], schemes = []) => {
  const matchedIds = new Set(matchedSchemes.map((scheme) => scheme.scheme_id || scheme.id));

  const groups = new Map();
  (schemes || []).forEach((scheme) => {
    const schemeId = scheme.scheme_id;
    if (!schemeId || matchedIds.has(schemeId)) return;

    const reason = rejectionReason(scheme, profile);
    if (!reason) return;

    const key = [
      reason.rule,
      ...Object.entries(reason)
        .filter(([name]) => name !== 'rule')
        .map(([name, value]) => `${name}=${String(value)}`)
        .sort(),
    ].join('|');

    let group = groups.get(key);
    if (!group) {
      group = { rule: reason.rule, count: 0 };
      Object.entries(reason).forEach(([name, value]) => {
        if (name !== 'rule') group[name] = value;
      });
      groups.set(key, group);
    }
    group.count += 1;
  });

  const ordered = [...groups.values()].sort(
    (a, b) => b.count - a.count || UNLOCK_PRIORITY.indexOf(a.rule) - UNLOCK_PRIORITY.indexOf(b.rule),
  );
  return ordered[0] || null;
};

/** Schemes blocked by exactly one recorded hard eligibility rule. */
export const almostEligibleSchemes = (
  profile,
  matchedSchemes = [],
  schemes = [],
  limit = 3,
) => {
  const matchedIds = new Set(
    matchedSchemes.map((scheme) => scheme.scheme_id || scheme.id),
  );
  const candidates = (schemes || [])
    .filter((scheme) => scheme.scheme_id && !matchedIds.has(scheme.scheme_id))
    .map((scheme) => ({
      scheme,
      reasons: rejectionReasons(scheme, profile),
    }))
    .filter(({ reasons }) => reasons.length === 1)
    .map(({ scheme, reasons }) => ({
      scheme_id: scheme.scheme_id,
      name: scheme.name || '',
      reason: reasons[0],
    }));

  candidates.sort((a, b) => {
    const priority = UNLOCK_PRIORITY.indexOf(a.reason.rule) - UNLOCK_PRIORITY.indexOf(b.reason.rule);
    if (priority !== 0) return priority;
    const leftName = a.name.toLowerCase();
    const rightName = b.name.toLowerCase();
    if (leftName !== rightName) return leftName < rightName ? -1 : 1;
    return a.scheme_id.localeCompare(b.scheme_id);
  });
  return candidates.slice(0, Math.max(0, limit));
};

/**
 * Every scheme this profile qualifies for, scored the way the backend scores
 * it, with the same response fields the cards read.
 */
export const matchSchemesForProfile = (schemes, profile = {}) => {
  const matched = [];
  (schemes || []).forEach((raw) => {
    if (!raw || rejectionReason(raw, profile) !== null) return;

    const details = schemeDetails(raw);
    const { score, band } = calculateMatchDetails(raw, profile);
    details.eligibility_match_score = score;
    details.match_band = band;
    details.match_facts = describeMatchFacts(raw, profile);
    details.apply_link = portalLink(raw);
    details.state_specific = profile.state;

    matched.push(details);
  });

  matched.sort((a, b) => b.eligibility_match_score - a.eligibility_match_score);
  return matched;
};
