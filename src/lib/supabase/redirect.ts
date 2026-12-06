// Only app-relative return destinations are accepted across sign-in.
export function safeReturnPath(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\r\n]/.test(value)) return '/app';
  try {
    const url = new URL(value, 'https://prism.invalid');
    return url.origin === 'https://prism.invalid' ? url.pathname + url.search + url.hash : '/app';
  } catch { return '/app'; }
}
