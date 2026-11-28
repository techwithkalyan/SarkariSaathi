/* The bundled dataset, fetched once and kept for the life of the page.

   `/schemes.json` is the backend's own `schemes.json`, served by the dev server
   and emitted into the build by the plugin in `vite.config.js`, and precached
   by the service worker. Nothing is copied into the repository, so a scheme is
   never edited in one place and stale in another. */

let pending = null;
let cached = null;

export const loadSchemes = async () => {
  if (cached) return cached;
  if (pending) return pending;

  pending = fetch('/schemes.json')
    .then((response) => {
      if (!response.ok) throw new Error(`Dataset unavailable (${response.status})`);
      return response.json();
    })
    .then((schemes) => {
      cached = schemes;
      pending = null;
      return schemes;
    })
    .catch((error) => {
      pending = null;
      throw error;
    });

  return pending;
};
