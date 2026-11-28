/* The bundled dataset, fetched once and kept for the life of the page.

   `/schemes.json` is the backend's own `schemes.json`, served by the dev server
   and emitted into the build by the plugin in `vite.config.js`, and precached
   by the service worker. Nothing is copied into the repository, so a scheme is
   never edited in one place and stale in another. */

let pending = null;

export const loadSchemes = () => {
  if (!pending) {
    pending = fetch('/schemes.json')
      .then((response) => {
        if (!response.ok) throw new Error(`Dataset unavailable (${response.status})`);
        return response.json();
      })
      // A failed fetch is retried on the next check instead of remembered.
      .catch((error) => {
        pending = null;
        throw error;
      });
  }

  return pending;
};
