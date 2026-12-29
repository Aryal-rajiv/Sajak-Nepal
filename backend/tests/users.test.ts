import { DISTRICT_NAMES, ROLES, type Role, hasPermission } from '@sajag/shared';
import { expect, test } from 'vitest';
import { AuditLog } from '../src/models/auditLog.ts';
import { api, organization, signUp } from './helpers.ts';

const setRole = (id: string, auth: Record<string, string>, body: object) => api().patch(`/api/v1/users/${id}/role`).set(auth).send(body);
const setStatus = (id: string, auth: Record<string, string>, status: string) =>
  api().patch(`/api/v1/users/${id}/status`).set(auth).send({ status, reason: 'Test reason' });

test('there are 77 distinct districts', () => {
  expect(new Set(DISTRICT_NAMES).size).toBe(77);
});

test('every role gets exactly the admin endpoints its permissions allow', async () => {
  await api().get('/api/v1/users').expect(401);
  await api().get('/api/v1/audit-logs').expect(401);
  for (const role of ROLES) {
    const { auth } = await signUp(role);
    const expected = (allowed: boolean) => (allowed ? 200 : 403);
    expect((await api().get('/api/v1/users').set(auth)).status, role).toBe(expected(hasPermission(role, 'user:read')));
    expect((await api().get('/api/v1/audit-logs').set(auth)).status, role).toBe(expected(hasPermission(role, 'audit:read')));
  }
});

test('national admins cannot create, change or suspend administrators, or promote themselves', async () => {
  const [admin, superAdmin, citizen] = [await signUp('national_admin'), await signUp('super_admin'), await signUp()];
  for (const role of ['national_admin', 'super_admin'] satisfies Role[]) {
    await setRole(citizen.id, admin.auth, { role }).expect(403);
  }
  await setRole(superAdmin.id, admin.auth, { role: 'citizen' }).expect(403);
  await setStatus(superAdmin.id, admin.auth, 'suspended').expect(403);
  await setRole(admin.id, admin.auth, { role: 'super_admin' }).expect(403);
  await setRole(superAdmin.id, superAdmin.auth, { role: 'citizen' }).expect(403);
  await setRole(citizen.id, admin.auth, { role: 'verification_officer' }).expect(200);
  await setRole(citizen.id, superAdmin.auth, { role: 'national_admin' }).expect(200);
});

test('organization roles need a verified organization', async () => {
  const [admin, representative, member] = [await signUp('national_admin'), await signUp(), await signUp()];
  const created = await api().post('/api/v1/organizations').set(representative.auth).send(organization()).expect(201);
  const organizationId: string = created.body.data.id;
  await setRole(member.id, admin.auth, { role: 'organization_member' }).expect(400);
  await setRole(member.id, admin.auth, { role: 'organization_member', organizationId }).expect(409);
  await api().post(`/api/v1/organizations/${organizationId}/verify`).set(admin.auth).send({ decision: 'verify' }).expect(200);
  await setRole(member.id, admin.auth, { role: 'hospital_staff', organizationId }).expect(409);
  const res = await setRole(member.id, admin.auth, { role: 'organization_member', organizationId }).expect(200);
  expect(res.body.data.organization.id).toBe(organizationId);
});

test('roles are only given to people with a confirmed email', async () => {
  const [admin, unverified] = [await signUp('national_admin'), await signUp('citizen', false)];
  await setRole(unverified.id, admin.auth, { role: 'verification_officer' }).expect(409);
});

test('suspension takes effect at once and is audited', async () => {
  const [admin, user] = [await signUp('national_admin'), await signUp()];
  await setStatus(user.id, admin.auth, 'suspended').expect(200);
  expect((await api().get('/api/v1/auth/me').set(user.auth)).status).toBe(401);
  const login = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'correct-horse-battery' });
  expect(login.body.error.code).toBe('ACCOUNT_SUSPENDED');

  const log = await api().get(`/api/v1/audit-logs?resourceId=${user.id}&action=user.suspended`).set(admin.auth).expect(200);
  expect(log.body.data).toHaveLength(1);
  expect(log.body.data[0]).toMatchObject({ actor: { id: admin.id }, changes: { reason: 'Test reason' } });
});

test('user search treats special characters literally', async () => {
  const [admin, user] = [await signUp('national_admin'), await signUp()];
  const found = await api().get('/api/v1/users').query({ search: user.email }).set(admin.auth).expect(200);
  expect(found.body.data.map((item: { id: string }) => item.id)).toEqual([user.id]);
  const none = await api().get('/api/v1/users').query({ search: '.*' }).set(admin.auth).expect(200);
  expect(none.body.data).toEqual([]);
});

test('audit logs cannot be changed or deleted', async () => {
  await signUp();
  const entry = await AuditLog.findOne().orFail();
  await expect(AuditLog.updateOne({ _id: entry._id }, { action: 'x' })).rejects.toThrow('append-only');
  await expect(AuditLog.deleteMany({})).rejects.toThrow('append-only');
  await expect(entry.deleteOne()).rejects.toThrow('append-only');
  entry.action = 'x';
  await expect(entry.save()).rejects.toThrow('append-only');
});
