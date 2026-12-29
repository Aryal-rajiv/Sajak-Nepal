import { expect, test } from 'vitest';
import { AuditLog } from '../src/models/auditLog.ts';
import { User } from '../src/models/user.ts';
import { api, organization, signUp } from './helpers.ts';

const URL = '/api/v1/organizations';

async function apply(overrides = {}) {
  const representative = await signUp();
  const res = await api().post(URL).set(representative.auth).send(organization(overrides)).expect(201);
  return { representative, id: res.body.data.id as string };
}
const decide = (id: string, auth: Record<string, string>, body: object) => api().post(`${URL}/${id}/verify`).set(auth).send(body);

test('applying needs an account with a confirmed email, and one application at a time', async () => {
  await api().post(URL).send(organization()).expect(401);
  const unverified = await signUp('citizen', false);
  await api().post(URL).set(unverified.auth).send(organization()).expect(403);

  const { representative } = await apply();
  const second = await api().post(URL).set(representative.auth).send(organization()).expect(409);
  expect(second.body.error.code).toBe('APPLICATION_PENDING');
});

test('an application cannot verify itself', async () => {
  const user = await signUp();
  await api().post(URL).set(user.auth).send(organization({ verificationStatus: 'verified' })).expect(400);
});

test('unverified organizations are invisible to the public and to other users', async () => {
  const { id, representative } = await apply({ name: 'Hidden Group' });
  const stranger = await signUp();
  await api().get(`${URL}/${id}`).expect(404);
  await api().get(`${URL}/${id}`).set(stranger.auth).expect(404);
  await api().patch(`${URL}/${id}`).set(stranger.auth).send({ address: 'x' }).expect(404);
  await api().get(`${URL}/${id}`).set(representative.auth).expect(200);
  // Asking for pending ones does not help.
  const list = await api().get(`${URL}?status=pending&search=Hidden`).set(stranger.auth).expect(200);
  expect(list.body.data).toEqual([]);
});

test('verification attaches the representative, is audited, and publishes only approved fields', async () => {
  const admin = await signUp('national_admin');
  const { id, representative } = await apply({ name: 'Visible Hospital', category: 'hospital' });
  await decide(id, admin.auth, { decision: 'verify' }).expect(200);

  const me = await api().get('/api/v1/auth/me').set(representative.auth).expect(200);
  expect(me.body.data).toMatchObject({ role: 'hospital_staff', organization: { id, verificationStatus: 'verified' } });

  const publicList = await api().get(`${URL}?search=visible`).expect(200);
  expect(publicList.body.meta.total).toBe(1);
  expect(Object.keys(publicList.body.data[0]).sort()).toEqual(
    ['category', 'district', 'id', 'municipality', 'name', 'operatingDistricts', 'verificationStatus'],
  );
  const audit = await AuditLog.findOne({ action: 'organization.verified', resourceId: id }).lean();
  expect(String(audit?.actorId)).toBe(admin.id);
  expect(audit?.changes).toMatchObject({ status: ['pending', 'verified'] });
});

test('only administrators decide, only valid transitions apply, and refusals need a reason', async () => {
  const { id, representative } = await apply();
  const [officer, admin] = [await signUp('verification_officer'), await signUp('national_admin')];
  await decide(id, representative.auth, { decision: 'verify' }).expect(403);
  await decide(id, officer.auth, { decision: 'verify' }).expect(403);
  await decide(id, admin.auth, { decision: 'suspend', reason: 'x' }).expect(409);
  await decide(id, admin.auth, { decision: 'reject' }).expect(400);
  await decide(id, admin.auth, { decision: 'reject', reason: 'Registration number not found' }).expect(200);

  // Correcting the application sends it back to the queue.
  const fixed = await api().patch(`${URL}/${id}`).set(representative.auth).send({ registrationNumber: 'REG-2' }).expect(200);
  expect(fixed.body.data.verificationStatus).toBe('pending');
});

test('administrators cannot approve their own organization', async () => {
  const { id, representative } = await apply();
  await User.updateOne({ _id: representative.id }, { role: 'national_admin' });
  await decide(id, representative.auth, { decision: 'verify' }).expect(403);
});

test('verified identity details are locked but contact details are not', async () => {
  const admin = await signUp('super_admin');
  const { id, representative } = await apply();
  await decide(id, admin.auth, { decision: 'verify' }).expect(200);
  await api().patch(`${URL}/${id}`).set(representative.auth).send({ name: 'Somebody Else' }).expect(409);
  await api().patch(`${URL}/${id}`).set(representative.auth).send({ address: 'New Road 2' }).expect(200);
});

test('if one step of a decision fails, nothing is saved', async () => {
  const admin = await signUp('national_admin');
  const [first, second] = [await apply(), await apply()];
  await decide(first.id, admin.auth, { decision: 'verify' }).expect(200);
  await User.updateOne({ _id: second.representative.id }, { organizationId: first.id });
  await decide(second.id, admin.auth, { decision: 'verify' }).expect(409);
  const res = await api().get(`${URL}/${second.id}`).set(admin.auth).expect(200);
  expect(res.body.data.verificationStatus).toBe('pending');
  expect(await AuditLog.countDocuments({ action: 'organization.verified', resourceId: second.id })).toBe(0);
});
