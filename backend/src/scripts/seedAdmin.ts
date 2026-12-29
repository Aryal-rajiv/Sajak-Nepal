/**
 * Creates the first super administrator. Everyone else is given a role in the
 * admin area. Reads ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME and ADMIN_PHONE.
 */
import { POLICY_VERSION, registerSchema } from '@sajag/shared';
import { connectDatabase, disconnectDatabase, inTransaction } from '../config/database.ts';
import { User } from '../models/user.ts';
import { recordAudit } from '../services/auditService.ts';
import { hashPassword } from '../services/authService.ts';

const input = registerSchema.safeParse({
  fullName: process.env.ADMIN_NAME ?? 'Super Administrator',
  email: process.env.ADMIN_EMAIL,
  phone: process.env.ADMIN_PHONE,
  password: process.env.ADMIN_PASSWORD,
  district: 'Kathmandu',
  municipality: 'Kathmandu',
  acceptedTerms: true,
});

if (!input.success) {
  console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD (at least 10 characters) and ADMIN_PHONE:');
  for (const issue of input.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

await connectDatabase();
try {
  if (await User.exists({ role: 'super_admin' })) {
    console.error('A super administrator already exists. Nothing was changed.');
    process.exitCode = 1;
  } else {
    const { password, acceptedTerms: _accepted, ...profile } = input.data;
    const passwordHash = await hashPassword(password);
    await inTransaction(async (session) => {
      const now = new Date();
      const [user] = await User.create(
        [{ ...profile, passwordHash, role: 'super_admin', emailVerifiedAt: now, consent: { policyVersion: POLICY_VERSION, acceptedAt: now } }],
        { session },
      );
      await recordAudit({}, { action: 'user.super_admin_seeded', resourceType: 'user', resourceId: user!._id }, session);
    });
    console.log(`Super administrator ${profile.email} created.`);
  }
} finally {
  await disconnectDatabase();
}
