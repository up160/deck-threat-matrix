// The production policy in index.html stays strict. The dev server needs
// inline styles (Vite injects <style> tags), an inline script (React refresh)
// and a websocket (HMR), so it alone gets a relaxed copy.
export function relaxCspForDev(html: string): string {
  return html.replace(
    /(http-equiv="Content-Security-Policy" content=")([^"]*)(")/,
    (_m, open: string, policy: string, close: string) =>
      open +
      policy
        .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
        .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
        .replace("connect-src 'self'", "connect-src 'self' ws://127.0.0.1:*") +
      close,
  );
}
