/**
 * ADMIN_USER_IDS is a comma-separated list of Supabase user ids. Nobody is an admin when it is empty.
 * Emails are not used: accounts are created without confirming them, so an email proves nothing.
 */
export function isAdminUser(id: string | undefined, list = process.env.ADMIN_USER_IDS): boolean {
  if (!id) return false;
  return (list ?? '')
    .split(',')
    .map((item) => item.trim())
    .includes(id);
}
