import { loadSchemes } from './schemes';
import { matchSchemesForProfile, nearMissUnlocks } from './matcher';

/* A check answered on the device, from the bundled dataset, with the same
   match set the backend would return for the same profile. Used when the
   browser is offline, and as the fallback when the request itself fails. */

let inFlight = null;

/**
 * Returns `{ schemes, unlock }` for one profile.
 *
 * A page that mounts twice under StrictMode asks twice; the second call joins
 * the first instead of fetching and matching all over again.
 */
export const offlineMatch = (profile, { topK = 20 } = {}) => {
  if (inFlight) return inFlight;

  inFlight = loadSchemes()
    .then((schemes) => {
      const matched = matchSchemesForProfile(schemes, profile, { topK });
      return { schemes: matched, unlock: nearMissUnlocks(profile, matched, schemes) };
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
};
