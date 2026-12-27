import express from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User, Department } from '../models/index.js';
import { generateAndSendOtp, verifyOtp } from '../adapters/sms.js';
import { getVapidPublicKey } from '../adapters/push.js';
import { signJwt } from '../utils/crypto.js';
import { authenticate, logAudit } from '../middleware/auth.js';
import { env } from '../config/env.js';

const router = express.Router();

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Please wait a few minutes.' },
});

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId,
    ward: user.ward,
    locationConsent: user.locationConsent,
    lastLocation: user.lastLocation,
    lastLocationAt: user.lastLocationAt,
    isOnDuty: user.isOnDuty,
    hasPushSubscription: (user.pushSubscriptions || []).length > 0,
  };
}

// POST /api/auth/otp/request
router.post('/otp/request', otpLimiter, async (req, res) => {
  const parsed = z.object({ phone: z.string().min(6).max(20) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid phone number required' });

  const phone = parsed.data.phone.trim();
  const { code } = generateAndSendOtp(phone);
  return res.json({
    ok: true,
    message: 'OTP sent via SMS (check server log in development).',
    ...(env.isDev ? { devOtp: code } : {}),
  });
});

// POST /api/auth/otp/verify
router.post('/otp/verify', otpLimiter, async (req, res) => {
  const parsed = z
    .object({
      phone: z.string().min(6).max(20),
      code: z.string().min(4).max(8),
      name: z.string().max(100).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Phone and OTP code required' });

  const phone = parsed.data.phone.trim();
  const check = verifyOtp(phone, parsed.data.code);
  if (!check.ok) return res.status(400).json({ error: check.reason });

  let user = await User.findOne({ phone });
  if (!user) {
    user = await User.create({
      name: parsed.data.name?.trim() || `Citizen ${phone.slice(-4)}`,
      phone,
      role: 'citizen',
    });
  }

  const token = signJwt({ sub: String(user._id), role: user.role });
  await logAudit({
    req,
    user,
    action: 'auth.otp_login',
    resourceType: 'user',
    resourceId: user._id,
  });

  return res.json({ token, user: publicUser(user) });
});

// POST /api/auth/login (email/phone + password for officials & demo logins)
router.post('/login', otpLimiter, async (req, res) => {
  const parsed = z
    .object({
      identifier: z.string().min(3).max(120).optional(),
      email: z.string().min(3).max(120).optional(),
      password: z.string().min(4).max(128),
    })
    .safeParse(req.body);

  const rawId = (parsed.data?.identifier || parsed.data?.email || '').trim();
  if (!parsed.success || !rawId) {
    return res.status(400).json({ error: 'Email or phone and password are required' });
  }

  const isEmail = rawId.includes('@');
  const user = await User.findOne(isEmail ? { email: rawId.toLowerCase() } : { phone: rawId }).select(
    '+passwordHash'
  );
  if (!user || !user.passwordHash || !user.active) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const token = signJwt({ sub: String(user._id), role: user.role });
  await logAudit({
    req,
    user,
    action: 'auth.password_login',
    resourceType: 'user',
    resourceId: user._id,
  });

  const dept = user.departmentId ? await Department.findById(user.departmentId).select('name code type wardLabel').lean() : null;
  return res.json({
    token,
    user: { ...publicUser(user), department: dept },
  });
});

// POST /api/auth/register (optional citizen registration)
router.post('/register', otpLimiter, async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2).max(100),
      phone: z.string().min(6).max(20).optional(),
      email: z.string().email().optional(),
      password: z.string().min(6).max(128),
    })
    .safeParse(req.body);

  if (!parsed.success || (!parsed.data.phone && !parsed.data.email)) {
    return res.status(400).json({ error: 'Name, password, and phone or email are required' });
  }

  const existing = await User.findOne({
    $or: [
      ...(parsed.data.email ? [{ email: parsed.data.email.toLowerCase() }] : []),
      ...(parsed.data.phone ? [{ phone: parsed.data.phone.trim() }] : []),
    ],
  });
  if (existing) return res.status(409).json({ error: 'Account already exists with that email or phone' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await User.create({
    name: parsed.data.name.trim(),
    phone: parsed.data.phone?.trim() || undefined,
    email: parsed.data.email?.toLowerCase() || undefined,
    passwordHash,
    role: 'citizen',
  });

  const token = signJwt({ sub: String(user._id), role: user.role });
  return res.status(201).json({ token, user: publicUser(user) });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  const dept = req.user.departmentId
    ? await Department.findById(req.user.departmentId).select('name code type wardLabel escalationMinutes').lean()
    : null;
  return res.json({ user: { ...publicUser(req.user), department: dept } });
});

// PATCH /api/auth/profile
router.patch('/profile', authenticate, async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2).max(100).optional(),
      locationConsent: z.boolean().optional(),
      email: z.string().email().optional().or(z.literal('')),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid profile update' });

  const update = {};
  if (parsed.data.name) update.name = parsed.data.name.trim();
  if (typeof parsed.data.locationConsent === 'boolean') {
    update.locationConsent = parsed.data.locationConsent;
    if (!parsed.data.locationConsent) {
      update.lastLocationAt = null;
    }
  }
  if (parsed.data.email) update.email = parsed.data.email.toLowerCase();

  const user = await User.findByIdAndUpdate(
    req.user._id,
    parsed.data.locationConsent === false ? { $set: update, $unset: { lastLocation: '' } } : { $set: update },
    { new: true }
  ).lean();
  return res.json({ user: publicUser(user) });
});

// POST /api/auth/location (update user's last known location — expires after 1 hour)
router.post('/location', authenticate, async (req, res) => {
  const parsed = z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      consent: z.boolean().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid lat/lng coordinates required' });

  const { lat, lng, consent } = parsed.data;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        lastLocation: { type: 'Point', coordinates: [lng, lat] },
        lastLocationAt: new Date(),
        ...(typeof consent === 'boolean' ? { locationConsent: consent } : {}),
      },
    },
    { new: true }
  ).lean();

  return res.json({ ok: true, lastLocation: user.lastLocation, lastLocationAt: user.lastLocationAt });
});

// GET /api/auth/vapid-public-key
router.get('/vapid-public-key', (_req, res) => {
  res.json({ publicKey: getVapidPublicKey() });
});

// POST /api/auth/push-subscription
router.post('/push-subscription', authenticate, async (req, res) => {
  const sub = req.body?.subscription;
  if (!sub || !sub.endpoint) return res.status(400).json({ error: 'Valid PushSubscription object required' });

  await User.updateOne(
    { _id: req.user._id },
    { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } }
  );
  await User.updateOne(
    { _id: req.user._id },
    { $push: { pushSubscriptions: sub } }
  );
  return res.json({ ok: true });
});

// DELETE /api/auth/push-subscription
router.delete('/push-subscription', authenticate, async (req, res) => {
  const endpoint = req.body?.endpoint;
  if (endpoint) {
    await User.updateOne({ _id: req.user._id }, { $pull: { pushSubscriptions: { endpoint } } });
  } else {
    await User.updateOne({ _id: req.user._id }, { $set: { pushSubscriptions: [] } });
  }
  return res.json({ ok: true });
});

// GET /api/auth/demo-accounts (dev convenience for quick role switching on hackathon demo)
router.get('/demo-accounts', (_req, res) => {
  if (!env.isDev) return res.status(404).json({ error: 'Not available in production' });
  return res.json({
    accounts: [
      { label: 'Citizen', role: 'citizen', identifier: '+919876543210', hint: 'OTP or password' },
      { label: 'Super Admin', role: 'super_admin', identifier: 'admin@cityease.gov', password: 'CityEase@123' },
      { label: 'Police Officer', role: 'police_officer', identifier: 'police@cityease.gov', password: 'CityEase@123' },
      { label: 'Vigilance Officer', role: 'vigilance_officer', identifier: 'vigilance@cityease.gov', password: 'CityEase@123' },
      { label: 'Municipal Officer (Ward 1)', role: 'municipal_officer', identifier: 'ward1@cityease.gov', password: 'CityEase@123' },
      { label: 'Department Officer (Ward 2)', role: 'department_officer', identifier: 'officer@cityease.gov', password: 'CityEase@123' },
      { label: 'Dispatcher', role: 'dispatcher', identifier: 'dispatcher@cityease.gov', password: 'CityEase@123' },
      { label: 'Ambulance Driver', role: 'ambulance_driver', identifier: 'driver@cityease.gov', password: 'CityEase@123' },
    ],
  });
});

export default router;
