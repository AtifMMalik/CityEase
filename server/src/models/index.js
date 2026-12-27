import mongoose from 'mongoose';

const { Schema } = mongoose;

export const ROLES = [
  'citizen',
  'super_admin',
  'department_officer',
  'police_officer',
  'vigilance_officer',
  'municipal_officer',
  'dispatcher',
  'ambulance_driver',
];

export const OFFICIAL_ROLES = ROLES.filter((r) => r !== 'citizen');

const geoPointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite),
        message: 'Coordinates must be [lng, lat]',
      },
    },
  },
  { _id: false }
);

const geoPolygonSchema = new Schema(
  {
    type: { type: String, enum: ['Polygon'], required: true, default: 'Polygon' },
    coordinates: { type: [[[Number]]], required: true },
  },
  { _id: false }
);

const geoLineStringSchema = new Schema(
  {
    type: { type: String, enum: ['LineString'], required: true, default: 'LineString' },
    coordinates: { type: [[Number]], required: true },
  },
  { _id: false }
);

const mediaSchema = new Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    kind: { type: String, enum: ['evidence', 'after'], default: 'evidence' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// ---------------- User ----------------
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, sparse: true, unique: true, trim: true },
    email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ROLES, default: 'citizen', index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    ward: { type: String, default: null },
    lastLocation: { type: geoPointSchema, default: undefined },
    lastLocationAt: { type: Date, default: null, index: true },
    locationConsent: { type: Boolean, default: false },
    pushSubscriptions: { type: [Schema.Types.Mixed], default: [] },
    isOnDuty: { type: Boolean, default: false },
    isSimulated: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
userSchema.index({ lastLocation: '2dsphere' });

// ---------------- Department ----------------
const departmentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: {
      type: String,
      enum: ['police', 'vigilance', 'municipal', 'general', 'health'],
      required: true,
      index: true,
    },
    emails: { type: [String], default: [] },
    contacts: { type: [String], default: [] },
    categories: { type: [String], default: [] }, // e.g. ['crime'], ['bribery'], ['garbage', 'grievance']
    wardLabel: { type: String, default: '' },
    jurisdiction: { type: geoPolygonSchema, required: true },
    escalationMinutes: { type: Number, default: 1440 }, // 24h default; crime 10 min
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
departmentSchema.index({ jurisdiction: '2dsphere' });

// ---------------- Report ----------------
const reportHistorySchema = new Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    changedByRole: { type: String, default: 'system' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const reportSchema = new Schema(
  {
    trackingId: { type: String, required: true, unique: true, index: true },
    type: {
      type: String,
      enum: ['grievance', 'crime', 'bribery', 'garbage'],
      required: true,
      index: true,
    },
    category: { type: String, required: true, trim: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 4000 },
    media: { type: [mediaSchema], default: [] },
    afterMedia: { type: [mediaSchema], default: [] },
    location: { type: geoPointSchema, required: true },
    address: { type: String, default: '', trim: true },
    citizenId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    anonymous: { type: Boolean, default: false },
    // Extra fields for bribery reports
    briberyOffice: { type: String, default: '', trim: true },
    amountDemanded: { type: Number, default: null },
    // Assignment & status
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    assignedOfficerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    status: {
      type: String,
      enum: ['submitted', 'acknowledged', 'in_progress', 'resolved', 'rejected'],
      default: 'submitted',
      index: true,
    },
    rejectionReason: { type: String, default: '' },
    history: { type: [reportHistorySchema], default: [] },
    supporters: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    rating: { type: Number, min: 1, max: 5, default: null },
    ratingFeedback: { type: String, default: '' },
    resolvedAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    escalatedAt: { type: Date, default: null },
    reopenedCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
reportSchema.index({ location: '2dsphere' });
reportSchema.index({ createdAt: -1 });
reportSchema.index({ departmentId: 1, status: 1, type: 1 });

// ---------------- Message ----------------
const messageSchema = new Schema(
  {
    reportId: { type: Schema.Types.ObjectId, ref: 'Report', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, required: true },
    senderName: { type: String, required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    internal: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// ---------------- Alert ----------------
const alertSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['power', 'weather', 'corridor', 'report', 'civic'],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'emergency'],
      default: 'info',
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    area: { type: geoPolygonSchema, default: undefined },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null },
    targetUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    relatedReportId: { type: Schema.Types.ObjectId, ref: 'Report', default: null },
    relatedCorridorId: { type: Schema.Types.ObjectId, ref: 'Corridor', default: null },
    etaSeconds: { type: Number, default: null },
    startsAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
alertSchema.index({ area: '2dsphere' });

// ---------------- Corridor ----------------
const corridorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    origin: {
      label: { type: String, default: 'Origin Hospital' },
      location: { type: geoPointSchema, required: true },
    },
    destination: {
      label: { type: String, default: 'Destination Hospital' },
      location: { type: geoPointSchema, required: true },
    },
    route: { type: geoLineStringSchema, required: true },
    routeAlternatives: { type: [Schema.Types.Mixed], default: [] },
    distanceMeters: { type: Number, default: 0 },
    estimatedDurationSeconds: { type: Number, default: 0 },
    driverId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    dispatcherId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'signal_lost', 'ended'],
      default: 'scheduled',
      index: true,
    },
    currentLocation: { type: geoPointSchema, default: undefined },
    alertZone: { type: Schema.Types.Mixed, default: null },
    speed: { type: Number, default: 0 }, // meters per second (m/s)
    heading: { type: Number, default: 0 },
    lookAheadMeters: { type: Number, default: 500 },
    lastPingAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    alertedUserIds: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    recalculationCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
corridorSchema.index({ currentLocation: '2dsphere' });

// ---------------- ApiKey ----------------
const apiKeySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    hash: { type: String, required: true, unique: true, index: true },
    prefix: { type: String, required: true },
    scopes: {
      type: [String],
      default: ['reports:read', 'reports:write', 'alerts:write', 'corridors:write', 'webhooks:write'],
    },
    revoked: { type: Boolean, default: false, index: true },
    lastUsedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// ---------------- Webhook ----------------
const webhookSchema = new Schema(
  {
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    url: { type: String, required: true, trim: true },
    secret: { type: String, required: true },
    events: {
      type: [String],
      default: ['report.created', 'report.updated', 'corridor.started', 'corridor.ended'],
    },
    active: { type: Boolean, default: true },
    deliveries: {
      type: [
        {
          event: String,
          statusCode: Number,
          success: Boolean,
          attempt: Number,
          error: String,
          deliveredAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// ---------------- AuditLog ----------------
const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, default: 'system' },
    actorName: { type: String, default: 'System' },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, default: '' },
    details: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);
auditLogSchema.index({ createdAt: -1 });

export const User = mongoose.model('User', userSchema);
export const Department = mongoose.model('Department', departmentSchema);
export const Report = mongoose.model('Report', reportSchema);
export const Message = mongoose.model('Message', messageSchema);
export const Alert = mongoose.model('Alert', alertSchema);
export const Corridor = mongoose.model('Corridor', corridorSchema);
export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
export const Webhook = mongoose.model('Webhook', webhookSchema);
export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
