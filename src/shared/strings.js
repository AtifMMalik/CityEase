/**
 * Centralized UI copy so multiple languages can be added cleanly later.
 */
export const STRINGS = {
  appName: 'CityEase',
  appTagline: 'Good Citizen Platform',
  emergencyDisclaimer: 'CityEase does not replace emergency services. In immediate danger, call 112.',
  call112: 'Call 112',
  nav: {
    home: 'Home',
    reports: 'My Reports',
    alerts: 'Alerts',
    profile: 'Profile',
    searchPlaceholder: 'Search services, report ID, or alerts...',
  },
  offline: {
    banner: 'You are offline. New reports will be saved locally and sent automatically when back online.',
    notSentYet: 'Not sent yet',
    retry: 'Retry send',
    syncing: 'Syncing offline reports...',
  },
  services: {
    grievance: {
      title: 'Grievance',
      subtitle: 'Roads, lights, water, drains',
    },
    safereport: {
      title: 'SafeReport',
      subtitle: 'Crime & bribery (protected)',
    },
    cleanspot: {
      title: 'CleanSpot',
      subtitle: 'Garbage & illegal dumping',
    },
    corridor: {
      title: 'Green Corridor',
      subtitle: 'Live ambulance alerts',
    },
  },
  pwaLimits: {
    title: 'Browser & PWA Limitations',
    body: 'A web app (PWA) cannot reliably track GPS in the background when closed, so your location may be stale if the app is not open. Web Push delivery is best-effort. On iOS, push alerts require adding CityEase to your Home Screen. Universal emergency coverage would require a native app or cell broadcast.',
  },
  locationConsent: {
    reason: 'We use your location only to route your report to the right ward or police station and to send nearby Green Corridor ambulance alerts. Only your latest location is kept, and it expires after 1 hour unless you are an on-duty ambulance driver.',
  },
};
