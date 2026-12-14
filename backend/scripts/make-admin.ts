/**
 * Promotes an existing account to admin.
 *   npm run make-admin -- user@example.com
 */
import { closePool, query } from '../src/db';

async function main() {
  const [email] = process.argv.slice(2);
  if (!email) {
    console.error('Usage: npm run make-admin -- <email>');
    process.exit(1);
  }

  const rows = await query<{ id: string }>(
    `UPDATE users
     SET role = 'admin', status = 'active', updated_at = now()
     WHERE lower(email) = lower($1)
     RETURNING id`,
    [email],
  );

  console.log(rows.length ? `Promoted ${email} to admin` : `No account found for ${email}`);
  await closePool();
  process.exit(rows.length ? 0 : 2);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
