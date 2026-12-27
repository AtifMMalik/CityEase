import { connectDB, disconnectDB } from '../server/src/config/db.js';
import { env } from '../server/src/config/env.js';
import {
  User,
  Department,
  Report,
  Message,
  Alert,
  Corridor,
  ApiKey,
  Webhook,
  AuditLog,
} from '../server/src/models/index.js';
import { generateApiKey, generateTrackingId } from '../server/src/utils/crypto.js';
import { hashPassword, turf } from '../server/src/utils/seedDeps.js';

function rectPolygon(minLng, minLat, maxLng, maxLat) {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [minLng, minLat],
        [maxLng, minLat],
        [maxLng, maxLat],
        [minLng, maxLat],
        [minLng, minLat],
      ],
    ],
  };
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function randomPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seed() {
  await connectDB();
  console.log(`[SEED] Connected to ${env.mongodbUri}`);
  console.log(`[SEED] City center: ${env.cityCenter.name} (${env.cityCenter.lat}, ${env.cityCenter.lng})`);

  const cLat = env.cityCenter.lat;
  const cLng = env.cityCenter.lng;

  // Bounding box ~10km x 10km around city center
  const dLat = 0.045;
  const dLng = 0.05;

  // Clear existing data for repeatable seed
  await Promise.all([
    User.deleteMany({}),
    Department.deleteMany({}),
    Report.deleteMany({}),
    Message.deleteMany({}),
    Alert.deleteMany({}),
    Corridor.deleteMany({}),
    ApiKey.deleteMany({}),
    Webhook.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  // 1. Seed 4 Departments with GeoJSON polygons
  const [policeDept, vigilanceDept, ward1Dept, ward2Dept] = await Department.insertMany([
    {
      name: 'Central Police Station',
      code: 'CPS-01',
      type: 'police',
      emails: ['control@police.cityease.gov'],
      contacts: ['112', '+91-11-23456001'],
      categories: ['crime'],
      wardLabel: 'Central Police Division',
      jurisdiction: rectPolygon(cLng - dLng, cLat - dLat, cLng + dLng, cLat + dLat),
      escalationMinutes: 10, // crime escalates in 10 min
    },
    {
      name: 'State Vigilance Bureau',
      code: 'SVB-01',
      type: 'vigilance',
      emails: ['complaints@vigilance.cityease.gov'],
      contacts: ['+91-11-23456002'],
      categories: ['bribery'],
      wardLabel: 'Citywide Anti-Corruption',
      jurisdiction: rectPolygon(cLng - dLng, cLat - dLat, cLng + dLng, cLat + dLat),
      escalationMinutes: 60,
    },
    {
      name: 'Ward 1 Municipal Office (West)',
      code: 'WARD-1',
      type: 'municipal',
      emails: ['ward1@municipal.cityease.gov'],
      contacts: ['+91-11-23456011'],
      categories: ['garbage', 'grievance'],
      wardLabel: 'Ward 1 (West)',
      jurisdiction: rectPolygon(cLng - dLng, cLat - dLat, cLng, cLat + dLat),
      escalationMinutes: 1440,
    },
    {
      name: 'Ward 2 Public Works & Sanitation (East)',
      code: 'WARD-2',
      type: 'municipal',
      emails: ['ward2@municipal.cityease.gov'],
      contacts: ['+91-11-23456012'],
      categories: ['garbage', 'grievance'],
      wardLabel: 'Ward 2 (East)',
      jurisdiction: rectPolygon(cLng, cLat - dLat, cLng + dLng, cLat + dLat),
      escalationMinutes: 1440,
    },
  ]);

  // 2. Seed Demo Users (every role)
  const adminHash = await hashPassword('CityEase@123');
  const citizenHash = await hashPassword('demo1234');

  const demoUsers = await User.insertMany([
    {
      name: 'Aarav Sharma (Citizen)',
      phone: '+919876543210',
      email: 'citizen@cityease.gov',
      passwordHash: citizenHash,
      role: 'citizen',
      locationConsent: true,
      lastLocation: { type: 'Point', coordinates: [cLng - 0.008, cLat + 0.004] },
      lastLocationAt: new Date(),
    },
    {
      name: 'Priya Nair (Super Admin)',
      email: 'admin@cityease.gov',
      passwordHash: adminHash,
      role: 'super_admin',
    },
    {
      name: 'Insp. Rajesh Verma',
      email: 'police@cityease.gov',
      passwordHash: adminHash,
      role: 'police_officer',
      departmentId: policeDept._id,
    },
    {
      name: 'Meera Kulkarni (Vigilance)',
      email: 'vigilance@cityease.gov',
      passwordHash: adminHash,
      role: 'vigilance_officer',
      departmentId: vigilanceDept._id,
    },
    {
      name: 'Suresh Gupta (Ward 1 Officer)',
      email: 'ward1@cityease.gov',
      passwordHash: adminHash,
      role: 'municipal_officer',
      departmentId: ward1Dept._id,
      ward: 'Ward 1 (West)',
    },
    {
      name: 'Ananya Rao (Ward 2 Officer)',
      email: 'officer@cityease.gov',
      passwordHash: adminHash,
      role: 'department_officer',
      departmentId: ward2Dept._id,
      ward: 'Ward 2 (East)',
    },
    {
      name: 'Vikram Menon (Dispatcher)',
      email: 'dispatcher@cityease.gov',
      passwordHash: adminHash,
      role: 'dispatcher',
    },
    {
      name: 'Ramesh Yadav (Driver AMB-108)',
      email: 'driver@cityease.gov',
      phone: '+919876543299',
      passwordHash: adminHash,
      role: 'ambulance_driver',
    },
  ]);

  const citizenUser = demoUsers[0];
  const policeOfficer = demoUsers[2];
  const vigilanceOfficer = demoUsers[3];
  const ward1Officer = demoUsers[4];
  const ward2Officer = demoUsers[5];
  const dispatcherUser = demoUsers[6];
  const driverUser = demoUsers[7];

  // 3. Build 1 Demo Ambulance Route (West Hospital -> East Trauma Center)
  const routeCoords = [];
  const originLng = cLng - 0.025;
  const originLat = cLat - 0.012;
  const destLng = cLng + 0.025;
  const destLat = cLat + 0.012;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const arch = Math.sin(t * Math.PI) * 0.004;
    routeCoords.push([
      Number((originLng + (destLng - originLng) * t).toFixed(6)),
      Number((originLat + (destLat - originLat) * t + arch).toFixed(6)),
    ]);
  }
  const routeLine = turf.lineString(routeCoords);
  const totalKm = turf.length(routeLine, { units: 'kilometers' });

  // Place 10 simulated nearby citizens:
  // - 5 directly along the route ahead (should be alerted once each!)
  // - 2 far away (should NOT be alerted)
  // - 1 slightly off-corridor > 350 m (should NOT be alerted)
  const simUsersPayload = [
    { name: 'Sim Ahead 1 (0.7 km)', frac: 0.14, offsetDeg: 0.0002 },
    { name: 'Sim Ahead 2 (1.5 km)', frac: 0.28, offsetDeg: -0.0002 },
    { name: 'Sim Ahead 3 (2.4 km)', frac: 0.44, offsetDeg: 0.0003 },
    { name: 'Sim Ahead 4 (3.3 km)', frac: 0.62, offsetDeg: -0.0001 },
    { name: 'Sim Ahead 5 (4.2 km)', frac: 0.78, offsetDeg: 0.0002 },
    { name: 'Sim Side-Road 1 (80 m)', frac: 0.50, offsetDeg: 0.0005 },
    { name: 'Sim Far North', raw: [cLng, cLat + 0.032] },
    { name: 'Sim Far South', raw: [cLng + 0.004, cLat - 0.032] },
    { name: 'Sim Off-Corridor', frac: 0.35, offsetDeg: 0.0065 },
  ];

  await User.insertMany(
    simUsersPayload.map((s, idx) => {
      let coords;
      if (s.raw) {
        coords = s.raw;
      } else {
        const pt = turf.along(routeLine, totalKm * s.frac, { units: 'kilometers' }).geometry.coordinates;
        coords = [pt[0], pt[1] + s.offsetDeg];
      }
      return {
        name: s.name,
        phone: `+91990000010${idx}`,
        role: 'citizen',
        locationConsent: true,
        isSimulated: true,
        lastLocation: { type: 'Point', coordinates: coords },
        lastLocationAt: new Date(),
      };
    })
  );

  // 4. Seed 1 Demo Green Corridor
  const demoCorridor = await Corridor.create({
    name: 'City General → Metro Trauma Center (AMB-108)',
    origin: {
      label: 'City General Hospital',
      location: { type: 'Point', coordinates: [originLng, originLat] },
    },
    destination: {
      label: 'Metro Trauma Center',
      location: { type: 'Point', coordinates: [destLng, destLat] },
    },
    route: { type: 'LineString', coordinates: routeCoords },
    distanceMeters: Math.round(totalKm * 1000),
    estimatedDurationSeconds: Math.round((totalKm * 1000) / 11.1),
    driverId: driverUser._id,
    dispatcherId: dispatcherUser._id,
    departmentId: ward1Dept._id,
    status: 'scheduled',
    currentLocation: { type: 'Point', coordinates: routeCoords[0] },
  });

  // 5. Seed 200 Reports over the last 90 days
  const grievanceCategories = ['Road & Potholes', 'Streetlight Outage', 'Water Supply', 'Drainage & Flooding', 'Parks & Trees', 'Public Transport'];
  const crimeCategories = ['Hit and run', 'Fight', 'Theft', 'Harassment', 'Other'];
  const garbageCategories = ['Overflowing Bin', 'Illegal Dumping', 'Construction Debris', 'Uncollected Waste'];
  const briberyOffices = ['Licensing Office', 'Property Tax Counter', 'Building Permit Desk', 'Transport RTO'];
  const statuses = ['submitted', 'acknowledged', 'in_progress', 'resolved', 'resolved', 'rejected'];

  const sampleTitles = {
    grievance: [
      'Deep pothole blocking left lane near main junction',
      'Non-functional streetlights along residential block',
      'Water pipeline leakage wasting drinking water',
      'Blocked storm drain causing knee-deep waterlogging',
      'Fallen tree branch obstructing pedestrian footpath',
      'Broken railing on overpass pedestrian ramp',
    ],
    garbage: [
      'Overflowing municipal dumpster outside market gate',
      'Construction rubble dumped on roadside corner',
      'Uncollected household waste pile for 3 days',
      'Scattered plastic and food waste near bus stop',
    ],
    crime: [
      'Reckless hit and run reported near signal',
      'Late-night street altercation near metro exit',
      'Parked two-wheeler theft near shopping arcade',
      'Verbal harassment reported near underpass',
    ],
    bribery: [
      'Informal fee demanded to expedite permit approval',
      'Cash requested for routine address verification',
      'Unreceipted charge requested at counter window',
    ],
  };

  const streets = [
    'Gandhi Nagar Main Rd',
    'Raghunath Bazaar',
    'Trikuta Nagar Sector 3',
    'Bikram Chowk',
    'Jewel Chowk',
    'Janipur Colony Rd',
    'Talab Tillo Rd',
    'Channi Himmat Sector 2',
    'Satwari Chowk',
    'Residency Road',
  ];

  // Realistic Jammu City hotspot clusters so multiple 50m hexagons accumulate weights 2..8+
  const jammuHotspots = [
    { name: 'Raghunath Bazaar', lat: 32.7318, lng: 74.8645, spread: 0.00022 },
    { name: 'Jewel Chowk', lat: 32.7262, lng: 74.8535, spread: 0.00022 },
    { name: 'Bikram Chowk', lat: 32.7165, lng: 74.8620, spread: 0.00024 },
    { name: 'Gandhi Nagar Gole Market', lat: 32.7072, lng: 74.8685, spread: 0.00025 },
    { name: 'Trikuta Nagar Market', lat: 32.6952, lng: 74.8780, spread: 0.00025 },
    { name: 'Talab Tillo Crossing', lat: 32.7375, lng: 74.8285, spread: 0.00024 },
    { name: 'Janipur Main Market', lat: 32.7525, lng: 74.8475, spread: 0.00025 },
    { name: 'Channi Himmat Sector 2', lat: 32.6980, lng: 74.8965, spread: 0.00024 },
    { name: 'Satwari Chowk', lat: 32.6915, lng: 74.8470, spread: 0.00025 },
    { name: 'Parade Ground Gate', lat: 32.7345, lng: 74.8688, spread: 0.00022 },
  ];

  const reportsToInsert = [];
  for (let i = 0; i < 240; i++) {
    // Weighted distribution: 42% garbage (rich hex clusters), 32% grievance, 16% crime, 10% bribery
    const roll = Math.random();
    let type = 'garbage';
    if (roll > 0.90) type = 'bribery';
    else if (roll > 0.74) type = 'crime';
    else if (roll > 0.42) type = 'grievance';

    // 78% cluster tightly inside real Jammu hotspot hexagons; 22% spread across Jammu city
    let lat;
    let lng;
    let locality;
    if (Math.random() < 0.78) {
      // Bias slightly toward first few hotspots so there's a clear high-red gradient
      const spot =
        Math.random() < 0.55 ? randomPick(jammuHotspots.slice(0, 4)) : randomPick(jammuHotspots);
      lat = Number((spot.lat + randomBetween(-spot.spread, spot.spread)).toFixed(6));
      lng = Number((spot.lng + randomBetween(-spot.spread, spot.spread)).toFixed(6));
      locality = spot.name;
    } else {
      lat = Number(randomBetween(cLat - 0.032, cLat + 0.034).toFixed(6));
      lng = Number(randomBetween(cLng - 0.036, cLng + 0.038).toFixed(6));
      locality = randomPick(streets);
    }
    const daysAgo = Math.floor(Math.random() * 90);
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - Math.floor(Math.random() * 86400000));

    let dept = lng < cLng ? ward1Dept : ward2Dept;
    let officer = lng < cLng ? ward1Officer : ward2Officer;
    let category = randomPick(grievanceCategories);
    let anonymous = false;
    let briberyOffice = '';
    let amountDemanded = null;

    if (type === 'crime') {
      dept = policeDept;
      officer = policeOfficer;
      category = randomPick(crimeCategories);
    } else if (type === 'bribery') {
      dept = vigilanceDept;
      officer = vigilanceOfficer;
      category = 'Bribery';
      anonymous = Math.random() > 0.35; // 65% anonymous bribery reports
      briberyOffice = randomPick(briberyOffices);
      amountDemanded = randomPick([500, 1000, 2500, 5000, 10000]);
    } else if (type === 'garbage') {
      category = randomPick(garbageCategories);
    }

    const status = daysAgo > 25 ? randomPick(['resolved', 'resolved', 'resolved', 'in_progress', 'rejected']) : randomPick(statuses);
    const ackAt = status !== 'submitted' ? new Date(createdAt.getTime() + randomBetween(1, 12) * 3600000) : null;
    const resAt = status === 'resolved' ? new Date(createdAt.getTime() + randomBetween(6, 72) * 3600000) : null;
    const isOverdue = status === 'submitted' && (Date.now() - createdAt.getTime()) / 60000 > (type === 'crime' ? 10 : 1440);

    reportsToInsert.push({
      trackingId: generateTrackingId(type),
      type,
      category,
      title: randomPick(sampleTitles[type]),
      description: `Citizen report logged near ${randomPick(streets)}. Submitted via CityEase mobile PWA with verified geolocation.`,
      location: { type: 'Point', coordinates: [lng, lat] },
      address: `${locality}, ${lng < cLng ? 'Ward 1 (West)' : 'Ward 2 (East)'}, ${env.cityCenter.name}`,
      citizenId: citizenUser._id,
      anonymous,
      briberyOffice,
      amountDemanded,
      departmentId: dept._id,
      assignedOfficerId: status === 'submitted' ? null : officer._id,
      status,
      rejectionReason: status === 'rejected' ? 'Duplicate issue already addressed by field crew.' : '',
      rating: status === 'resolved' && Math.random() > 0.4 ? randomPick([3, 4, 4, 5, 5]) : null,
      acknowledgedAt: ackAt,
      resolvedAt: resAt,
      escalatedAt: isOverdue ? new Date(createdAt.getTime() + 15 * 60000) : null,
      supporters: type === 'garbage' && Math.random() > 0.6 ? [citizenUser._id] : [],
      history: [
        {
          status: 'submitted',
          note: `Routed automatically to ${dept.name}.`,
          changedByRole: 'system',
          changedAt: createdAt,
        },
        ...(status !== 'submitted'
          ? [
              {
                status,
                note: status === 'resolved' ? 'Field team completed verification and resolved issue.' : `Status updated to ${status.replace('_', ' ')}.`,
                changedBy: officer._id,
                changedByRole: officer.role,
                changedAt: resAt || ackAt || new Date(),
              },
            ]
          : []),
      ],
      createdAt,
      updatedAt: resAt || ackAt || createdAt,
    });
  }

  const insertedReports = await Report.insertMany(reportsToInsert);

  // Add a few sample thread messages on the newest citizen reports
  const recentSample = insertedReports.slice(0, 4);
  for (const rep of recentSample) {
    await Message.create({
      reportId: rep._id,
      senderId: ward1Officer._id,
      senderRole: 'municipal_officer',
      senderName: ward1Officer.name,
      body: 'Thank you for reporting. Our field supervisor has logged this ticket and scheduled inspection.',
      internal: false,
    });
  }

  // 6. Seed 2 Active Alerts
  await Alert.insertMany([
    {
      type: 'power',
      severity: 'warning',
      title: 'Planned Power Maintenance — Ward 1 (West)',
      body: 'Feeder maintenance scheduled between 14:00 and 16:30 today. Essential services remain on backup supply.',
      area: rectPolygon(cLng - 0.03, cLat - 0.02, cLng - 0.005, cLat + 0.02),
      departmentId: ward1Dept._id,
      startsAt: new Date(),
      expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      createdBy: demoUsers[1]._id,
      active: true,
    },
    {
      type: 'weather',
      severity: 'info',
      title: 'Evening Thunderstorm Watch',
      body: 'Moderate showers and gusty winds (up to 40 km/h) expected this evening. Plan commutes accordingly and avoid flooded underpasses.',
      departmentId: ward2Dept._id,
      startsAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdBy: demoUsers[1]._id,
      active: true,
    },
  ]);

  // 7. Seed 2 Department-Scoped API Keys
  const ward1Key = generateApiKey();
  const ward2Key = generateApiKey();
  await ApiKey.insertMany([
    {
      name: 'Ward 1 Integration Key (Demo)',
      departmentId: ward1Dept._id,
      hash: ward1Key.hash,
      prefix: ward1Key.prefix,
      scopes: ['reports:read', 'reports:write', 'alerts:write', 'corridors:write', 'webhooks:write'],
      createdBy: demoUsers[1]._id,
    },
    {
      name: 'Ward 2 Integration Key (Demo)',
      departmentId: ward2Dept._id,
      hash: ward2Key.hash,
      prefix: ward2Key.prefix,
      scopes: ['reports:read', 'reports:write', 'alerts:write'],
      createdBy: demoUsers[1]._id,
    },
  ]);

  console.log('\n✅ Seed complete!');
  console.log(`   Departments: 4 (Police, Vigilance, Ward 1, Ward 2)`);
  console.log(`   Reports:     ${insertedReports.length} over 90 days`);
  console.log(`   Alerts:      2 active (Power Warning, Weather Info)`);
  console.log(`   Corridor:    "${demoCorridor.name}" (ID: ${demoCorridor._id})`);
  console.log(`   Sim Users:   ${simUsersPayload.length} positioned ahead/far from route`);
  console.log('\n   Demo Logins (Password: CityEase@123 for officials):');
  console.log('   - Citizen:           +919876543210  (OTP or demo1234)');
  console.log('   - Super Admin:       admin@cityease.gov');
  console.log('   - Police Officer:    police@cityease.gov');
  console.log('   - Vigilance Officer: vigilance@cityease.gov');
  console.log('   - Ward 1 Municipal:  ward1@cityease.gov');
  console.log('   - Ward 2 Officer:    officer@cityease.gov');
  console.log('   - Dispatcher:        dispatcher@cityease.gov');
  console.log('   - Ambulance Driver:  driver@cityease.gov');
  console.log(`\n   Demo API Keys (store securely; shown once on seed):`);
  console.log(`   - Ward 1 Key: ${ward1Key.rawKey}`);
  console.log(`   - Ward 2 Key: ${ward2Key.rawKey}\n`);

  await disconnectDB();
}

seed().catch((err) => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});
