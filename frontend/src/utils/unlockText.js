import { genderLabel } from '../constants/genders';

/* The near-miss line arrives from the backend as data — the one rule that
   blocked the most schemes and how many it would add. The sentence is written
   here with the interface language's own dictionary, like every other answer,
   so it cannot come back in the wrong language. */

const money = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

const ageRange = (unlock) => {
  const { min, max } = unlock;
  if (min != null && max != null) return `${min}–${max}`;
  if (min != null) return `${min}+`;
  return `≤${max}`;
};

/** One line: the condition that would unlock the most schemes, then the count. */
export const formatUnlock = (unlock, t, language) => {
  if (!unlock || !unlock.count) return '';

  let lead;
  switch (unlock.rule) {
    case 'income':
      lead = t('unlock.income', { cap: money(unlock.cap) });
      break;
    case 'land':
      lead = t('unlock.land');
      break;
    case 'state':
      lead = t('unlock.state', { states: (unlock.states || []).join(', ') });
      break;
    case 'gender':
      lead = t('unlock.gender', {
        genders: (unlock.genders || [])
          .map((value) => genderLabel(value, language))
          .join(', '),
      });
      break;
    case 'age':
      lead = t('unlock.age', { range: ageRange(unlock) });
      break;
    case 'disability':
      lead = t('unlock.disability');
      break;
    default:
      return '';
  }

  return `${lead} ${t('unlock.more', { count: unlock.count })}`;
};
