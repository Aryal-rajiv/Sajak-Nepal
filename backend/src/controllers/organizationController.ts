import {
  organizationDecisionSchema,
  organizationListSchema,
  organizationSchema,
  organizationUpdateSchema,
} from '@sajag/shared';
import type { RequestHandler } from 'express';
import { authOf } from '../middleware/auth.ts';
import * as organizationService from '../services/organizationService.ts';
import { contextOf, idParam, parse, sendData, sendPage } from '../utils/http.ts';

export const create: RequestHandler = async (req, res) => {
  const input = parse(organizationSchema, req.body);
  sendData(res, await organizationService.registerOrganization(input, authOf(req), contextOf(req)), 201);
};

export const list: RequestHandler = async (req, res) => {
  sendPage(res, await organizationService.listOrganizations(parse(organizationListSchema, req.query), req.auth));
};

export const listMine: RequestHandler = async (req, res) => {
  sendData(res, await organizationService.listOwnOrganizations(authOf(req).userId));
};

export const get: RequestHandler = async (req, res) => {
  sendData(res, await organizationService.getOrganization(idParam(req, 'Organization'), req.auth));
};

export const update: RequestHandler = async (req, res) => {
  const input = parse(organizationUpdateSchema, req.body);
  sendData(res, await organizationService.updateOrganization(idParam(req, 'Organization'), input, authOf(req), contextOf(req)));
};

export const decide: RequestHandler = async (req, res) => {
  const input = parse(organizationDecisionSchema, req.body);
  sendData(res, await organizationService.decideOrganization(idParam(req, 'Organization'), input, authOf(req), contextOf(req)));
};
