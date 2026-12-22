const TRY_AGAIN = 'We could not sign you in. Request a new link and try again.';
const SAME_BROWSER =
  'Open the link in the same browser where you asked for it, or request a new link here.';

const MESSAGES: Record<string, string> = {
  otp_expired: 'This sign-in link has expired or was already used. Request a new one.',
  flow_state_expired: 'This sign-in link has expired or was already used. Request a new one.',
  flow_state_not_found: 'This sign-in link has expired or was already used. Request a new one.',
  pkce_code_verifier_not_found: SAME_BROWSER,
  bad_code_verifier: SAME_BROWSER,
  over_email_send_rate_limit: 'Too many sign-in emails were sent. Wait a few minutes and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
  email_address_invalid: 'This email address does not work. Check it and try again.',
  // Supabase's built-in email service only delivers to members of the Supabase team.
  email_address_not_authorized:
    'We cannot send sign-in emails to this address yet. Please contact support.',
  access_denied: 'Sign-in was cancelled. Try again when you are ready.',
};

/** Text for an error code. Codes can come from the address bar, so they are never shown as they are. */
export function authErrorMessage(code: string | null | undefined): string {
  return code && Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : TRY_AGAIN;
}

/** The most specific error code in a sign-in address, or null when it has no error. */
export function authErrorCode(params: URLSearchParams): string | null {
  return params.get('error_code') || params.get('error');
}
