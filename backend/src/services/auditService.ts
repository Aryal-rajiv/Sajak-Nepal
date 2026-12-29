import type { AuditListQuery } from '@sajag/shared';
import type { ClientSession, Types } from 'mongoose';
import { AuditLog } from '../models/auditLog.ts';
import type { RequestContext } from '../types/context.ts';
import type { Page } from '../utils/http.ts';

interface AuditEntry {
  action: string;
  resourceType: 'user' | 'session' | 'organization';
  resourceId?: Types.ObjectId | string;
  /** Record what changed, never secrets or more personal data than needed. */
  changes?: Record<string, unknown>;
}

/** Pass the transaction session so a change and its audit record succeed or fail together. */
export async function recordAudit(context: RequestContext, entry: AuditEntry, session?: ClientSession): Promise<void> {
  const { actorId, organizationId, ...accessContext } = context;
  await AuditLog.create([{ ...entry, actorId, organizationId, accessContext }], { session });
}

export async function listAuditLogs(query: AuditListQuery): Promise<Page<unknown>> {
  const { page, limit, ...filter } = query;
  const [entries, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ timestamp: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate<{ actorId: { _id: Types.ObjectId; fullName: string } | null }>('actorId', 'fullName')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  const items = entries.map((entry) => ({
    id: String(entry._id),
    action: entry.action,
    actor: entry.actorId ? { id: String(entry.actorId._id), fullName: entry.actorId.fullName } : null,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId ? String(entry.resourceId) : null,
    changes: entry.changes ?? null,
    ip: entry.accessContext?.ip ?? null,
    timestamp: entry.timestamp,
  }));
  return { items, page, limit, total };
}
