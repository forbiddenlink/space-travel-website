// Error reporting loads lazily after the page starts, sends no PII (SDK default), and stays off unless VITE_SENTRY_DSN is set.
const dsn = import.meta.env.VITE_SENTRY_DSN

if (dsn && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
  window.setTimeout(() => {
    import('@sentry/browser').then((Sentry) => {
      Sentry.init({
        dsn,
        tracesSampleRate: 0,
      })
    })
  }, 1500)
}
