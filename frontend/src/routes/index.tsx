import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AdminLayout } from '@/layouts/AdminLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { Protected } from './Protected';

// Only the home page is in the first download; everything else loads when visited.
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const LegalPage = lazy(() => import('@/pages/LegalPage'));
const OrganizationsPage = lazy(() => import('@/pages/OrganizationsPage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('@/pages/VerifyEmailPage'));
const AccountPage = lazy(() => import('@/pages/AccountPage'));
const OrganizationFormPage = lazy(() => import('@/pages/OrganizationFormPage'));
const AdminOrganizationsPage = lazy(() => import('@/pages/admin/OrganizationsPage'));
const AdminUsersPage = lazy(() => import('@/pages/admin/UsersPage'));
const AdminAuditPage = lazy(() => import('@/pages/admin/AuditPage'));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="privacy" element={<LegalPage key="privacy" document="privacy" />} />
        <Route path="terms" element={<LegalPage key="terms" document="terms" />} />
        <Route path="organizations" element={<OrganizationsPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route element={<Protected />}>
          <Route path="account" element={<AccountPage />} />
          <Route path="account/organization" element={<OrganizationFormPage />} />
        </Route>
        <Route path="admin" element={<AdminLayout />}>
          <Route element={<Protected permission="organization:read_all" />}>
            <Route index element={<Navigate to="organizations" replace />} />
            <Route path="organizations" element={<AdminOrganizationsPage />} />
          </Route>
          <Route element={<Protected permission="user:read" />}>
            <Route path="users" element={<AdminUsersPage />} />
          </Route>
          <Route element={<Protected permission="audit:read" />}>
            <Route path="audit" element={<AdminAuditPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
