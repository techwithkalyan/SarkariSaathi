import { loadSchemes } from './schemes';
import { almostEligibleSchemes, matchSchemesForProfile, nearMissUnlocks } from './matcher';

/* A check answered on the device, from the bundled dataset, with the same
   match set the backend would return for the same profile. Used when the
   browser is offline, and as the fallback when the request itself fails.

   No de-duplication here: `useCheck` already shares one in-flight check, so
   two pages mounting at once cannot produce two matches. */

export const offlineMatch = async (profile) => {
  const schemes = await loadSchemes();
  const matched = matchSchemesForProfile(schemes, profile);
  return {
    schemes: matched,
    unlock: nearMissUnlocks(profile, matched, schemes),
    almostEligible: almostEligibleSchemes(profile, matched, schemes),
  };
};
