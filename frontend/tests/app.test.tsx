import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, test, vi } from 'vitest';
import { AuthProvider } from '@/contexts/AuthContext';
import { changeLanguage } from '@/i18n';
import { AppRoutes } from '@/routes';
import { api, setAccessToken } from '@/services/api';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const failure = (status: number, code: string, details?: unknown) => json(status, { success: false, error: { code, message: code, details } });

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}><AuthProvider><AppRoutes /></AuthProvider></MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setAccessToken(null);
  changeLanguage('en');
});

test('registration explains every problem and sends nothing while invalid', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  open('/register');
  await userEvent.type(await screen.findByLabelText('Email'), 'not-an-email');
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
  expect(screen.getByLabelText('Email')).toBeInvalid();
  expect(screen.getByText('You must agree to continue.')).toBeInTheDocument();
  expect(screen.getByLabelText('District')).toHaveAccessibleDescription('Choose a district.');
  expect(fetchMock).not.toHaveBeenCalled();
});

test('an offline submission is never presented as successful', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
  open('/login');
  await userEvent.type(await screen.findByLabelText('Email'), 'a@example.org');
  await userEvent.type(screen.getByLabelText('Password'), 'whatever');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was saved');
});

test('switching to Nepali changes the page and its declared language', async () => {
  open('/');
  await userEvent.click(screen.getByRole('button', { name: 'नेपाली' }));
  expect(screen.getByRole('link', { name: 'साइन इन' })).toBeInTheDocument();
  expect(document.documentElement.lang).toBe('ne');
});

test('private pages ask visitors to sign in', async () => {
  open('/admin/users');
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
});

test('requests that find the token expired share a single refresh', async () => {
  let refreshes = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith('/auth/refresh')) {
      refreshes++;
      return json(200, { success: true, data: { accessToken: 'new', user: {} } });
    }
    const { Authorization } = init.headers as Record<string, string>;
    return Authorization === 'Bearer new' ? json(200, { success: true, data: 'ok' }) : failure(401, 'UNAUTHENTICATED');
  }));
  setAccessToken('old');
  const results = await Promise.all([api('/a'), api('/b'), api('/c')]);
  expect(results.map((result) => result.data)).toEqual(['ok', 'ok', 'ok']);
  expect(refreshes).toBe(1);
});
