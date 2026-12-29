import { expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { AuditLog } from '../src/models/auditLog.ts';
import { Session } from '../src/models/session.ts';
import { User } from '../src/models/user.ts';
import { testOutbox } from '../src/services/emailService.ts';
import request from 'supertest';
import { PASSWORD, api, cookieFrom, emailedToken, registration, signUp } from './helpers.ts';

test('registers a citizen without exposing or storing the password', async () => {
  const input = registration({ email: '  New.Person@Example.org ' });
  const res = await api().post('/api/v1/auth/register').send(input).expect(201);
  expect(res.body.data.user).toMatchObject({ email: 'new.person@example.org', phone: '+9779841234567', role: 'citizen', emailVerified: false });
  expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  const cookie = String(res.headers['set-cookie']);
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('SameSite=Strict');
  const user = await User.findById(res.body.data.user.id).select('+passwordHash');
  expect(user?.passwordHash).toMatch(/^\$argon2id\$/);
  expect(user?.consent?.acceptedAt).toBeInstanceOf(Date);
});

test('rejects invalid registrations, including attempts to choose a role', async () => {
  const invalid = [
    { email: 'nope' }, { phone: '12345' }, { password: 'short' }, { district: 'Atlantis' },
    { acceptedTerms: false }, { fullName: '' }, { role: 'super_admin' },
  ];
  for (const override of invalid) {
    const res = await api().post('/api/v1/auth/register').send(registration(override));
    expect(res.status, JSON.stringify(override)).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  }
});

test('one email can only register once, even in a race', async () => {
  const input = registration();
  const results = await Promise.all([1, 2, 3].map(() => api().post('/api/v1/auth/register').send(input)));
  expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
});

test('login gives the same answer for a wrong password and an unknown email', async () => {
  const user = await signUp();
  const wrong = await api().post('/api/v1/auth/login').send({ email: user.email, password: 'wrong-password' });
  const unknown = await api().post('/api/v1/auth/login').send({ email: 'nobody@example.org', password: PASSWORD });
  expect(wrong.status).toBe(401);
  expect(unknown.body).toEqual(wrong.body);
  await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD }).expect(200);
});

test('login rejects query operators', async () => {
  await api().post('/api/v1/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } }).expect(400);
});

test('login is rate limited per account', async () => {
  const app = createApp();
  const attempt = (email: string) => request(app).post('/api/v1/auth/login').send({ email, password: 'wrong' });
  for (let i = 0; i < 10; i++) await attempt('target@example.org').expect(401);
  await attempt('TARGET@example.org').expect(429);
  await attempt('other@example.org').expect(401);
});

test('refresh rotates the token, tolerates a parallel tab, and revokes on later reuse', async () => {
  const user = await signUp();
  const refresh = (cookie: string) => api().post('/api/v1/auth/refresh').set('Cookie', cookie);

  const first = await refresh(user.cookie).expect(200);
  const rotated = cookieFrom(first);
  expect(rotated).not.toBe('');
  expect(rotated).not.toBe(user.cookie);

  const parallelTab = await refresh(user.cookie).expect(200);
  expect(cookieFrom(parallelTab)).toBe('');

  await Session.updateOne({ userId: user.id }, { rotatedAt: new Date(Date.now() - 60_000) });
  await refresh(user.cookie).expect(401);
  await refresh(rotated).expect(401);
  await api().get('/api/v1/auth/me').set(user.auth).expect(401);
  expect(await AuditLog.countDocuments({ action: 'session.refresh_token_reused' })).toBe(1);
});

test('refresh refuses other origins and access tokens', async () => {
  const user = await signUp();
  await api().post('/api/v1/auth/refresh').set('Cookie', user.cookie).set('Origin', 'https://evil.example').expect(403);
  const accessToken = user.auth.Authorization.slice(7);
  await api().post('/api/v1/auth/refresh').set('Cookie', `sajag_refresh=${accessToken}`).expect(401);
  await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${user.cookie.split('=')[1]}`).expect(401);
});

test('logout ends the session immediately', async () => {
  const user = await signUp();
  await api().post('/api/v1/auth/logout').set('Cookie', user.cookie).expect(200);
  await api().get('/api/v1/auth/me').set(user.auth).expect(401);
  await api().post('/api/v1/auth/refresh').set('Cookie', user.cookie).expect(401);
});

test('email verification links work once', async () => {
  const user = await signUp('citizen', false);
  const token = emailedToken(user.email);
  await api().post('/api/v1/auth/verify-email').send({ token }).expect(200);
  const me = await api().get('/api/v1/auth/me').set(user.auth).expect(200);
  expect(me.body.data.emailVerified).toBe(true);
  await api().post('/api/v1/auth/verify-email').send({ token }).expect(400);
});

test('password reset changes the password and signs out every device', async () => {
  const user = await signUp();
  const known = await api().post('/api/v1/auth/forgot-password').send({ email: user.email }).expect(202);
  const unknown = await api().post('/api/v1/auth/forgot-password').send({ email: 'nobody@example.org' }).expect(202);
  expect(unknown.body).toEqual(known.body);
  await vi.waitFor(() => expect(testOutbox.findLast((mail) => mail.to === user.email)?.subject).toContain('Reset'));

  const token = emailedToken(user.email);
  // A reset token must not be usable for another purpose.
  await api().post('/api/v1/auth/verify-email').send({ token }).expect(400);
  await api().post('/api/v1/auth/reset-password').send({ token, password: 'a-brand-new-password' }).expect(200);
  await api().get('/api/v1/auth/me').set(user.auth).expect(401);
  await api().post('/api/v1/auth/login').send({ email: user.email, password: PASSWORD }).expect(401);
  await api().post('/api/v1/auth/login').send({ email: user.email, password: 'a-brand-new-password' }).expect(200);
  await api().post('/api/v1/auth/reset-password').send({ token, password: 'another-password-1' }).expect(400);
});

test('users can end their own sessions but not those of others', async () => {
  const [mine, other] = [await signUp(), await signUp()];
  const theirs = await api().get('/api/v1/auth/sessions').set(other.auth).expect(200);
  await api().delete(`/api/v1/auth/sessions/${theirs.body.data[0].id}`).set(mine.auth).expect(404);
  await api().delete(`/api/v1/auth/sessions/${theirs.body.data[0].id}`).set(other.auth).expect(200);
  await api().get('/api/v1/auth/me').set(other.auth).expect(401);
});

test('errors are consistent for unknown routes and malformed JSON', async () => {
  const missing = await api().get('/api/v1/nope').expect(404);
  expect(missing.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  const malformed = await api().post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{').expect(400);
  expect(malformed.body.error.code).toBe('INVALID_JSON');
});
