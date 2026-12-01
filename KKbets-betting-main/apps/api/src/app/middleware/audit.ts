import { Request } from 'express';
import { AuditLog } from '../models/AuditLog';

export async function recordAuditLog(params: {
  req?: Request;
  actorId?: string;
  actorUsername?: string;
  action: string;
  targetType: string;
  targetId?: string;
  beforeState?: Record<string, unknown>;
  afterState?: Record<string, unknown>;
}): Promise<void> {
  try {
    const actor = params.actorId || params.req?.user?._id?.toString();
    const actorUsername = params.actorUsername || params.req?.user?.username || 'system';
    const ipAddress =
      (params.req?.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      params.req?.socket?.remoteAddress ||
      '';
    const userAgent = (params.req?.headers['user-agent'] as string) || '';

    await AuditLog.create({
      actor: actor || undefined,
      actorUsername,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      beforeState: params.beforeState,
      afterState: params.afterState,
      ipAddress,
      userAgent
    });
  } catch (err) {
    console.error('[AUDIT] Failed to record audit log:', err);
  }
}
