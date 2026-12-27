/**
 * Standalone CLI Ambulance Simulator for CityEase Green Corridor.
 * Drives an ambulance along the first demo corridor past simulated users.
 *
 * Usage:
 *   node scripts/simulate-ambulance.js
 *   node scripts/simulate-ambulance.js <corridorId>
 */
import { connectDB, disconnectDB } from '../server/src/config/db.js';
import { Corridor, User } from '../server/src/models/index.js';
import { processCorridorLocationPing } from '../server/src/services/corridorService.js';
import { turf } from '../server/src/utils/seedDeps.js';

async function run() {
  await connectDB();
  const targetId = process.argv[2];
  const corridor = targetId
    ? await Corridor.findById(targetId)
    : await Corridor.findOne({}).sort({ createdAt: -1 });

  if (!corridor) {
    console.error('No corridor found. Run `npm run seed` first.');
    process.exit(1);
  }

  console.log(`\n🚑 Simulating Green Corridor: "${corridor.name}" (${corridor._id})`);

  // Reset corridor state and refresh simulated users' timestamps
  corridor.status = 'active';
  corridor.alertedUserIds = [];
  corridor.startedAt = new Date();
  corridor.endedAt = null;
  await corridor.save();
  await User.updateMany({ isSimulated: true }, { $set: { lastLocationAt: new Date() } });

  const line = turf.lineString(corridor.route.coordinates);
  const totalKm = turf.length(line, { units: 'kilometers' });
  const stepKm = 0.25;
  const speedMps = 12.5; // ~45 km/h

  for (let km = 0; km <= totalKm; km += stepKm) {
    await User.updateMany({ isSimulated: true }, { $set: { lastLocationAt: new Date() } });
    const pt = turf.along(line, Math.min(km, totalKm), { units: 'kilometers' }).geometry.coordinates;
    const res = await processCorridorLocationPing(corridor._id, {
      lng: pt[0],
      lat: pt[1],
      speed: speedMps,
    });
    const alertedNames = res.newlyAlerted.map((u) => `${u.name} (${u.etaSeconds}s)`).join(', ');
    console.log(
      `  [${km.toFixed(2)}/${totalKm.toFixed(2)} km] lookAhead=${res.corridor.lookAheadMeters}m | totalAlerted=${res.corridor.alertedUserIds.length}` +
        (alertedNames ? ` | NEW: ${alertedNames}` : '')
    );
    if (res.autoEnded) {
      console.log('  ✅ Auto-ended within 100 m of destination.');
      break;
    }
    await new Promise((r) => setTimeout(r, 800));
  }

  await disconnectDB();
  console.log('Simulation complete.\n');
}

run().catch((err) => {
  console.error('[SIMULATE ERROR]', err);
  process.exit(1);
});
