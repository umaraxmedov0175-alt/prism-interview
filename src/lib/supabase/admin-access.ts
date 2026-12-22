/** ADMIN_EMAILS is a comma-separated list. Nobody is an admin when it is empty. */
export function isAdminEmail(email: string | undefined, list = process.env.ADMIN_EMAILS): boolean {
  if (!email) return false;
  return (list ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}
