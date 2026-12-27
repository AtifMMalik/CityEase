export const CITY_CENTER = {
  lat: Number(import.meta.env.VITE_CITY_CENTER_LAT || 32.7266),
  lng: Number(import.meta.env.VITE_CITY_CENTER_LNG || 74.857),
  name: import.meta.env.VITE_CITY_NAME || 'Jammu',
};

export const API_BASE = import.meta.env.VITE_API_URL || '';

export const ROLE_LABELS = {
  citizen: 'Citizen',
  super_admin: 'Super Admin',
  department_officer: 'Department Officer',
  police_officer: 'Police Officer',
  vigilance_officer: 'Vigilance Officer',
  municipal_officer: 'Municipal Officer',
  dispatcher: 'Dispatcher',
  ambulance_driver: 'Ambulance Driver',
};

export const OFFICIAL_ROLES = [
  'super_admin',
  'department_officer',
  'police_officer',
  'vigilance_officer',
  'municipal_officer',
  'dispatcher',
];

export const STATUS_META = {
  submitted: { label: 'Submitted', bg: 'bg-[#EAE5D9]', text: 'text-[#3D3A34]', border: 'border-[#DBD5C6]' },
  acknowledged: { label: 'Under Review', bg: 'bg-[#EAE5D9]', text: 'text-[#1C294A]', border: 'border-[#D3CDBD]' },
  in_progress: { label: 'In Progress', bg: 'bg-[#F5EBD4]', text: 'text-[#7A520B]', border: 'border-[#E6D4AD]' },
  resolved: { label: 'Resolved', bg: 'bg-[#E3EDE8]', text: 'text-[#2E5445]', border: 'border-[#C5D8CF]' },
  rejected: { label: 'Rejected', bg: 'bg-[#ECEAE4]', text: 'text-[#5C5952]', border: 'border-[#D5D0C5]' },
};

export const REPORT_TYPE_META = {
  grievance: { label: 'Grievance', color: '#BA5E3E' },
  garbage: { label: 'CleanSpot', color: '#4F7566' },
  crime: { label: 'Crime', color: '#1C294A' },
  bribery: { label: 'Bribery', color: '#8C5E04' },
};

export const GRIEVANCE_CATEGORIES = [
  'Road & Potholes',
  'Streetlight Outage',
  'Water Supply',
  'Drainage & Flooding',
  'Parks & Trees',
  'Public Transport',
  'Footpath & Safety',
  'Other Civic Issue',
];

export const SAFEREPORT_TYPES = [
  { id: 'Hit and run', type: 'crime', label: 'Hit and run', desc: 'Vehicle collision or fleeing scene' },
  { id: 'Fight', type: 'crime', label: 'Fight', desc: 'Altercation or physical assault' },
  { id: 'Theft', type: 'crime', label: 'Theft', desc: 'Snatching, burglary, or stolen vehicle' },
  { id: 'Harassment', type: 'crime', label: 'Harassment', desc: 'Unsafe behavior or stalking' },
  { id: 'Other', type: 'crime', label: 'Other', desc: 'Other safety or crime concern' },
  { id: 'Bribery', type: 'bribery', label: 'Bribery', desc: 'Routed ONLY to Vigilance (not police)' },
];

export const GARBAGE_CATEGORIES = [
  'Overflowing Bin',
  'Illegal Dumping',
  'Construction Debris',
  'Uncollected Waste',
];

export const SEVERITY_META = {
  info: { label: 'Info', bg: 'bg-[#EAE5D9]', text: 'text-[#1C294A]', border: 'border-[#D5CFC0]' },
  warning: { label: 'Warning', bg: 'bg-[#F5EBD4]', text: 'text-[#7A520B]', border: 'border-[#E6D4AD]' },
  emergency: { label: 'Emergency', bg: 'bg-[#FBECEA]', text: 'text-[#A8302E]', border: 'border-[#ECC1BE]' },
};
