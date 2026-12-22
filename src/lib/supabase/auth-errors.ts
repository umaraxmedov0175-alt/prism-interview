const TRY_AGAIN = 'We could not sign you in. Please try again.';
const LINK_EXPIRED = 'This sign-in attempt has expired. Please start again.';
const ACCOUNT_EXISTS = 'There is already an account with this email. Sign in instead.';
const NOT_OPEN = 'New accounts are not open yet. Please try again later.';
const TOO_MANY = 'Too many attempts. Wait a few minutes and try again.';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'The email or password is not right.',
  user_already_exists: ACCOUNT_EXISTS,
  email_exists: ACCOUNT_EXISTS,
  weak_password: 'This password is too easy to guess. Choose a longer one.',
  email_address_invalid: 'This email address does not work. Check it and try again.',
  // These mean "Confirm email" is still on in Supabase, which needs emails we do not send.
  email_not_confirmed: NOT_OPEN,
  email_address_not_authorized: NOT_OPEN,
  over_email_send_rate_limit: NOT_OPEN,
  signup_disabled: NOT_OPEN,
  over_request_rate_limit: TOO_MANY,
  otp_expired: LINK_EXPIRED,
  flow_state_expired: LINK_EXPIRED,
  flow_state_not_found: LINK_EXPIRED,
  pkce_code_verifier_not_found: LINK_EXPIRED,
  bad_code_verifier: LINK_EXPIRED,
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
