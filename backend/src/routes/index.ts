import { Router } from 'express';
import mongoose from 'mongoose';
import * as admin from '../controllers/adminController.ts';
import * as auth from '../controllers/authController.ts';
import * as organizations from '../controllers/organizationController.ts';
import { optionalAuth, requireAuth, requirePermission, requireSameOrigin } from '../middleware/auth.ts';
import type { RateLimits } from '../middleware/rateLimit.ts';

function authRoutes(limits: RateLimits): Router {
  const router = Router();
  // Refresh runs on every page load, so it is only covered by the general API limit.
  router.post('/refresh', requireSameOrigin, auth.refresh);
  router.post('/logout', requireSameOrigin, auth.logout);
  router.get('/me', requireAuth, auth.me);
  router.get('/sessions', requireAuth, auth.listSessions);
  router.delete('/sessions/:id', requireAuth, auth.revokeSession);
  router.post('/resend-verification', requireAuth, limits.resend, auth.resendVerification);

  router.post('/register', limits.authPerIp, auth.register);
  router.post('/login', limits.authPerIp, limits.login, auth.login);
  router.post('/verify-email', limits.authPerIp, auth.verifyEmail);
  router.post('/forgot-password', limits.authPerIp, limits.emailRequest, auth.forgotPassword);
  router.post('/reset-password', limits.authPerIp, auth.resetPassword);
  return router;
}

function organizationRoutes(): Router {
  const router = Router();
  router.get('/', optionalAuth, organizations.list);
  router.post('/', requirePermission('organization:register'), organizations.create);
  router.get('/mine', requireAuth, organizations.listMine);
  router.get('/:id', optionalAuth, organizations.get);
  router.patch('/:id', requireAuth, organizations.update);
  router.post('/:id/verify', requirePermission('organization:verify'), organizations.decide);
  return router;
}

export function apiRoutes(limits: RateLimits): Router {
  const router = Router();
  router.get('/health', (_req, res) => {
    const databaseUp = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    res.status(databaseUp ? 200 : 503).json({ success: databaseUp, data: { database: databaseUp ? 'up' : 'down' } });
  });
  router.use('/auth', authRoutes(limits));
  router.use('/organizations', organizationRoutes());
  router.get('/users', requirePermission('user:read'), admin.listUsers);
  router.patch('/users/:id/role', requirePermission('user:assign_role'), admin.assignRole);
  router.patch('/users/:id/status', requirePermission('user:change_status'), admin.changeStatus);
  router.get('/audit-logs', requirePermission('audit:read'), admin.auditLogs);
  return router;
}
