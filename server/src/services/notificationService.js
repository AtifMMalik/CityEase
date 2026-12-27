import { Alert } from '../models/index.js';
import { emitToUser, emitToDept, emitPublic } from '../sockets/index.js';
import { sendPushToUser } from '../adapters/push.js';

export async function createAlertAndDeliver({
  type,
  severity = 'info',
  title,
  body,
  area,
  departmentId = null,
  targetUserId = null,
  relatedReportId = null,
  relatedCorridorId = null,
  etaSeconds = null,
  startsAt = new Date(),
  expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000),
  createdBy = null,
  pushPayload = null,
  socketEvent = 'alert:new',
}) {
  const alert = await Alert.create({
    type,
    severity,
    title,
    body,
    area: area || undefined,
    departmentId,
    targetUserId,
    relatedReportId,
    relatedCorridorId,
    etaSeconds,
    startsAt,
    expiresAt,
    createdBy,
    active: true,
  });

  const payload = {
    _id: alert._id,
    type: alert.type,
    severity: alert.severity,
    title: alert.title,
    body: alert.body,
    area: alert.area,
    etaSeconds: alert.etaSeconds,
    relatedReportId: alert.relatedReportId,
    relatedCorridorId: alert.relatedCorridorId,
    startsAt: alert.startsAt,
    expiresAt: alert.expiresAt,
    createdAt: alert.createdAt,
  };

  if (targetUserId) {
    emitToUser(targetUserId, socketEvent, payload);
    sendPushToUser(
      targetUserId,
      pushPayload || {
        title: alert.title,
        body: alert.body,
        severity: alert.severity,
        type: alert.type,
      }
    ).catch(() => {});
  } else if (departmentId && type === 'report') {
    emitToDept(departmentId, socketEvent, payload);
  } else {
    emitPublic(socketEvent, payload);
  }

  return alert;
}
