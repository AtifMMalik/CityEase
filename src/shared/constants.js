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
  submitted: {
    label: 'Submitted',
    bg: 'bg-[#EFECE4]',
    text: 'text-[#3D3A34]',
    border: 'border-[#D9D3C5]',
    dot: 'bg-[#6F6A5E]',
  },
  acknowledged: {
    label: 'Under Review',
    bg: 'bg-[#EDF2F7]',
    text: 'text-[#162B44]',
    border: 'border-[#C9D6E5]',
    dot: 'bg-[#162B44]',
  },
  in_progress: {
    label: 'In Progress',
    bg: 'bg-[#FEF4DC]',
    text: 'text-[#7A4F02]',
    border: 'border-[#EED192]',
    dot: 'bg-[#D68F0B]',
  },
  resolved: {
    label: 'Resolved',
    bg: 'bg-[#E5F3ED]',
    text: 'text-[#1C5C44]',
    border: 'border-[#B9DACB]',
    dot: 'bg-[#0E7C6B]',
  },
  rejected: {
    label: 'Rejected',
    bg: 'bg-[#FCEBEC]',
    text: 'text-[#8E1F24]',
    border: 'border-[#ECC1BE]',
    dot: 'bg-[#C02E34]',
  },
};

export const REPORT_TYPE_META = {
  grievance: { label: 'Grievance', color: '#A84D31', softBg: 'bg-[#F8EAE4]', softText: 'text-[#853B24]' },
  garbage: { label: 'CleanSpot', color: '#3B6353', softBg: 'bg-[#E7F0EC]', softText: 'text-[#28473B]' },
  crime: { label: 'Crime', color: '#162B44', softBg: 'bg-[#EDF2F7]', softText: 'text-[#162B44]' },
  bribery: { label: 'Bribery', color: '#7A4F02', softBg: 'bg-[#FEF4DC]', softText: 'text-[#7A4F02]' },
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
  info: {
    label: 'Info',
    bg: 'bg-[#EDF2F7]',
    text: 'text-[#162B44]',
    border: 'border-[#C9D6E5]',
    dot: 'bg-[#162B44]',
  },
  warning: {
    label: 'Warning',
    bg: 'bg-[#FEF4DC]',
    text: 'text-[#7A4F02]',
    border: 'border-[#EED192]',
    dot: 'bg-[#D68F0B]',
  },
  emergency: {
    label: 'Emergency',
    bg: 'bg-[#FCEBEC]',
    text: 'text-[#8E1F24]',
    border: 'border-[#ECC1BE]',
    dot: 'bg-[#C02E34]',
  },
};
