import { Webhook } from '../models/index.js';
import { signWebhookPayload } from '../utils/crypto.js';

/**
 * Dispatches HMAC-signed webhooks with up to 3 retry attempts (exponential backoff).
 */
export async function dispatchWebhook(departmentId, event, data) {
  const query = {
    active: true,
    events: event,
  };
  if (departmentId) query.departmentId = departmentId;

  const hooks = await Webhook.find(query).lean();
  if (!hooks.length) return;

  const bodyObj = {
    event,
    timestamp: new Date().toISOString(),
    data,
  };
  const bodyString = JSON.stringify(bodyObj);

  for (const hook of hooks) {
    const signature = signWebhookPayload(hook.secret, bodyString);
    deliverWithRetry(hook, event, bodyString, signature).catch((err) => {
      console.error(`[WEBHOOK] Delivery failed permanently for ${hook.url}:`, err.message);
    });
  }
}

async function deliverWithRetry(hook, event, bodyString, signature) {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let statusCode = 0;
    let success = false;
    let errorMsg = '';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CityEase-Event': event,
          'X-CityEase-Signature': `sha256=${signature}`,
        },
        body: bodyString,
        signal: controller.signal,
      });
      clearTimeout(timer);
      statusCode = res.status;
      success = res.ok;
      if (!success) errorMsg = `HTTP ${res.status}`;
    } catch (err) {
      errorMsg = err.message;
    }

    await Webhook.updateOne(
      { _id: hook._id },
      {
        $push: {
          deliveries: {
            $each: [{ event, statusCode, success, attempt, error: errorMsg, deliveredAt: new Date() }],
            $slice: -30,
          },
        },
      }
    ).catch(() => {});

    if (success) return;
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}
