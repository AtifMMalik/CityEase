import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env first, then server/.env if present
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') !== 'production',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cityease',
  jwtSecret: process.env.JWT_SECRET || 'cityease-dev-jwt-secret-change-in-production-min-32-chars',
  mediaSigningSecret: process.env.MEDIA_SIGNING_SECRET || 'cityease-dev-media-secret-change-in-production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  publicBaseUrl: process.env.PUBLIC_BASE_URL || 'http://localhost:4000',
  cityCenter: {
    lat: Number(process.env.CITY_CENTER_LAT || 32.7266),
    lng: Number(process.env.CITY_CENTER_LNG || 74.857),
    name: process.env.CITY_NAME || 'Jammu',
  },
  osrmBaseUrl: process.env.OSRM_BASE_URL || 'https://router.project-osrm.org',
  weatherApiUrl: process.env.WEATHER_API_URL || 'https://api.open-meteo.com/v1/forecast',
  enableExternalRouting: process.env.ENABLE_EXTERNAL_ROUTING !== 'false',
  enableExternalWeather: process.env.ENABLE_EXTERNAL_WEATHER !== 'false',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:admin@cityease.gov',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'noreply@cityease.gov',
  uploadDir: path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads'),
};
