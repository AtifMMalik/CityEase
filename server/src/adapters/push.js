import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import webpush from 'web-push';
import { env } from '../config/env.js';
import { User } from '../models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vapidCachePath = path.resolve(__dirname, '../../.vapid.json');

let publicKey = env.vapidPublicKey;
let privateKey = env.vapidPrivateKey;
let configured = false;

export function initWebPush() {
  if (configured) return { publicKey };
  try {
    if (!publicKey || !privateKey) {
      if (fs.existsSync(vapidCachePath)) {
        const cached = JSON.parse(fs.readFileSync(vapidCachePath, 'utf8'));
        publicKey = cached.publicKey;
        privateKey = cached.privateKey;
      } else {
        const keys = webpush.generateVAPIDKeys();
        publicKey = keys.publicKey;
        privateKey = keys.privateKey;
        fs.writeFileSync(vapidCachePath, JSON.stringify(keys, null, 2), 'utf8');
      }
    }
    webpush.setVapidDetails(env.vapidSubject, publicKey, privateKey);
    configured = true;
  } catch (err) {
    console.warn('[PUSH ADAPTER] Failed to initialize VAPID:', err.message);
  }
  return { publicKey };
}

export function getVapidPublicKey() {
  if (!configured) initWebPush();
  return publicKey || '';
}

export async function sendPushToUser(userId, payload) {
  if (!configured) initWebPush();
  if (!configured) return { sent: 0 };

  const user = await User.findById(userId).select('pushSubscriptions').lean();
  if (!user?.pushSubscriptions?.length) return { sent: 0 };

  const serialized = JSON.stringify(payload);
  let sent = 0;
  const staleEndpoints = [];

  for (const sub of user.pushSubscriptions) {
    try {
      await webpush.sendNotification(sub, serialized);
      sent += 1;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) {
        staleEndpoints.push(sub.endpoint);
      }
    }
  }

  if (staleEndpoints.length > 0) {
    await User.updateOne(
      { _id: userId },
      { $pull: { pushSubscriptions: { endpoint: { $in: staleEndpoints } } } }
    ).catch(() => {});
  }

  return { sent };
}
