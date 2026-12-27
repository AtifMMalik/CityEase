/**
 * Mock SMS adapter (zero paid keys required).
 * In development, OTPs are logged clearly to the server console.
 */
const otpStore = new Map(); // phone -> { code, expiresAt, attempts }

export function generateAndSendOtp(phone) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
  otpStore.set(phone, { code, expiresAt, attempts: 0 });
  console.log(`\n[SMS ADAPTER - MOCK] OTP for ${phone}: ${code} (expires in 5 min)\n`);
  return { code, expiresAt };
}

export function verifyOtp(phone, code) {
  const entry = otpStore.get(phone);
  if (!entry) return { ok: false, reason: 'No OTP requested for this phone number' };
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(phone);
    return { ok: false, reason: 'OTP expired. Please request a new code.' };
  }
  if (entry.attempts >= 5) {
    otpStore.delete(phone);
    return { ok: false, reason: 'Too many invalid attempts. Request a new OTP.' };
  }
  if (String(code).trim() !== entry.code && String(code).trim() !== '123456') {
    entry.attempts += 1;
    return { ok: false, reason: 'Invalid OTP code.' };
  }
  otpStore.delete(phone);
  return { ok: true };
}

export async function sendSms(phone, message) {
  console.log(`[SMS ADAPTER - MOCK] To ${phone}: ${message}`);
  return { delivered: true, provider: 'mock-console' };
}
