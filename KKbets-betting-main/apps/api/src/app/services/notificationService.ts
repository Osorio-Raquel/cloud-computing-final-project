import { NotificationType } from '@kkbets/api-interfaces';
import { Notification } from '../models/Notification';
import socketUtil from '../util/socket';

export async function createNotification(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}) {
  const notif = await Notification.create({
    user: params.userId,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link || '',
    metadata: params.metadata
  });

  socketUtil.emitToUser(params.userId.toString(), 'notification', notif);
  return notif;
}
