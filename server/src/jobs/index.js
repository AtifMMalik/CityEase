import cron from 'node-cron';
import { Report, Corridor, User, Department } from '../models/index.js';
import { fetchCurrentWeather } from '../adapters/weather.js';
import { createAlertAndDeliver } from '../services/notificationService.js';
import { emitToCorridor, emitToRoles, emitToDept } from '../sockets/index.js';

let jobsStarted = false;

export function startBackgroundJobs() {
  if (jobsStarted) return;
  jobsStarted = true;

  // 1. Every 15 seconds: mark active corridors silent > 30s as "signal_lost"
  setInterval(async () => {
    try {
      const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
      const stale = await Corridor.find({
        status: 'active',
        lastPingAt: { $ne: null, $lt: thirtySecondsAgo },
      });

      for (const c of stale) {
        c.status = 'signal_lost';
        await c.save();
        const payload = { corridorId: String(c._id), status: 'signal_lost', name: c.name };
        emitToCorridor(c._id, 'corridor:updated', payload);
        emitToRoles(['super_admin', 'dispatcher'], 'corridor:updated', payload);
        console.log(`[JOB] Corridor "${c.name}" marked signal_lost (silent > 30s).`);
      }
    } catch (err) {
      console.error('[JOB] Corridor signal check error:', err.message);
    }
  }, 15000);

  // 2. Every minute: escalate unacknowledged reports (crime: 10 min, others: 24 h / dept SLA)
  cron.schedule('* * * * *', async () => {
    try {
      const now = Date.now();
      const unacked = await Report.find({
        status: 'submitted',
        escalatedAt: null,
      })
        .select('_id trackingId type departmentId createdAt title')
        .lean();

      if (!unacked.length) return;
      const depts = await Department.find({}).select('_id escalationMinutes').lean();
      const slaMap = new Map(depts.map((d) => [String(d._id), d.escalationMinutes || 1440]));

      for (const r of unacked) {
        const defaultMinutes = r.type === 'crime' ? 10 : slaMap.get(String(r.departmentId)) || 1440;
        const threshold = r.type === 'crime' ? Math.min(10, defaultMinutes) : defaultMinutes;
        const ageMinutes = (now - new Date(r.createdAt).getTime()) / 60000;

        if (ageMinutes >= threshold) {
          await Report.updateOne({ _id: r._id }, { $set: { escalatedAt: new Date() } });
          emitToDept(r.departmentId, 'report:escalated', {
            reportId: r._id,
            trackingId: r.trackingId,
            type: r.type,
            ageMinutes: Math.round(ageMinutes),
          });
          emitToRoles(['super_admin'], 'report:escalated', {
            reportId: r._id,
            trackingId: r.trackingId,
            type: r.type,
            ageMinutes: Math.round(ageMinutes),
          });
        }
      }
    } catch (err) {
      console.error('[JOB] Escalation check error:', err.message);
    }
  });

  // 3. Every 10 minutes: expire non-driver citizen locations older than 1 hour (privacy rule)
  cron.schedule('*/10 * * * *', async () => {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      await User.updateMany(
        {
          isOnDuty: false,
          isSimulated: false,
          lastLocationAt: { $ne: null, $lt: oneHourAgo },
        },
        {
          $unset: { lastLocation: '' },
          $set: { lastLocationAt: null },
        }
      );
    } catch (err) {
      console.error('[JOB] Location cleanup error:', err.message);
    }
  });

  // 4. Every 30 minutes: check Open-Meteo weather advisory
  cron.schedule('*/30 * * * *', async () => {
    try {
      const weather = await fetchCurrentWeather();
      if (weather.advisory) {
        await createAlertAndDeliver({
          type: 'weather',
          severity: weather.advisory.severity,
          title: weather.advisory.title,
          body: weather.advisory.body,
          expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
        });
      }
    } catch (err) {
      console.error('[JOB] Weather job error:', err.message);
    }
  });

  console.log('[JOBS] Background cron jobs started (signal monitor, escalations, privacy cleanup, weather).');
}
