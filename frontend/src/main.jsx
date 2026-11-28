import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

// Self-hosted fonts: bundled by Vite, so no request leaves the page for
// Google Fonts and the wordmark never flashes in a fallback face.
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/playfair-display/latin-600.css';
import '@fontsource/playfair-display/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import './styles/globals.css';
import './i18n';

/* Fallback UI for an unrecoverable render error. This was Sentry's boundary
   before; owning it locally is what lets the SDK stay optional. */
const ErrorFallback = () => (
  <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-8 font-mono">
    <h1 className="text-4xl mb-6 tracking-widest uppercase border-b-4 border-white pb-4">System Anomaly</h1>
    <p className="text-xl mb-12 max-w-lg text-center">An anomaly occurred. Recovering session.</p>
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="bg-white text-black px-12 py-4 uppercase tracking-widest font-bold hover:scale-105 transition-transform"
    >
      Restart Session
    </button>
  </div>
);

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    // Reported only when the SDK was actually loaded (a DSN is configured).
    window.__sarkariSentry?.captureException(error, {
      contexts: { react: { componentStack: info?.componentStack } },
    });
  }

  render() {
    return this.state.failed ? <ErrorFallback /> : this.props.children;
  }
}

const sentryDsn = import.meta.env.VITE_SENTRY_DSN;

// Monitoring is opt-in: without a DSN the 87 kB (gzip) SDK is never fetched,
// so it costs a site that does not monitor anything exactly nothing.
if (sentryDsn) {
  import('@sentry/react')
    .then((Sentry) => {
      if (window.__sarkariSentry) return;
      window.__sarkariSentry = Sentry;

      Sentry.init({
        dsn: sentryDsn,
        integrations: [
          Sentry.browserTracingIntegration(),
          Sentry.replayIntegration({
            maskAllText: true,
            blockAllMedia: true,
          }),
        ],
        tracesSampleRate: 1.0,
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1.0,
        beforeSend(event) {
          // Strip sensitive information (e.g., income, phone) from the payload
          if (event.request && event.request.data) {
            try {
              const data = JSON.parse(event.request.data);
              if (data.profile) {
                if (data.profile.monthly_income) data.profile.monthly_income = '[FILTERED]';
                if (data.profile.phone) data.profile.phone = '[FILTERED]';
              }
              event.request.data = JSON.stringify(data);
            } catch (e) {
              // Not JSON or parse failed
            }
          }
          return event;
        },
      });
    })
    .catch(() => {
      // Monitoring must never be able to stop the app from rendering.
    });
}

// Offline-first: one install keeps the shell, the dataset and every asset a
// page has fetched available with no network. Registered in the built app only,
// so a dev server never serves last build's files back to you.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // A browser that refuses the worker still gets the online app.
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);
