import { accountStatusSchema, assignRoleSchema, auditListSchema, userListSchema } from '@sajag/shared';
import type { RequestHandler } from 'express';
import { authOf } from '../middleware/auth.ts';
import { listAuditLogs } from '../services/auditService.ts';
import * as userService from '../services/userService.ts';
import { contextOf, idParam, parse, sendData, sendPage } from '../utils/http.ts';

export const listUsers: RequestHandler = async (req, res) => {
  sendPage(res, await userService.listUsers(parse(userListSchema, req.query)));
};

export const assignRole: RequestHandler = async (req, res) => {
  const input = parse(assignRoleSchema, req.body);
  sendData(res, await userService.assignRole(idParam(req, 'User'), input, authOf(req), contextOf(req)));
};

export const changeStatus: RequestHandler = async (req, res) => {
  const input = parse(accountStatusSchema, req.body);
  sendData(res, await userService.changeStatus(idParam(req, 'User'), input, authOf(req), contextOf(req)));
};

export const auditLogs: RequestHandler = async (req, res) => {
  sendPage(res, await listAuditLogs(parse(auditListSchema, req.query)));
};
