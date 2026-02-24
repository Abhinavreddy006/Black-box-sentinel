
export const VITAL_THRESHOLDS = {
  SPO2_MIN: 90,
  HR_MAX: 120,
  HR_MIN: 40,
};

export const SIMULATION_INTERVAL = 2000; // 2 seconds update

export const DEFAULT_CONTACTS = [
  {
    id: '1',
    name: 'Sarah Miller',
    relation: 'Spouse',
    phone: '+1 (555) 123-4567',
    email: 'sarah.m@example.com'
  },
  {
    id: '2',
    name: 'Dr. James Chen',
    relation: 'Primary Physician',
    phone: '+1 (555) 987-6543',
    email: 'dr.chen@clinic.med'
  }
];

export const INITIAL_CENTER = {
  lat: 37.7749,
  lng: -122.4194 // San Francisco
};

// User Preference: Preferred Healthcare Provider
export const PREFERRED_HOSPITAL = {
  name: "Saint Francis Memorial Hospital",
  lat: 37.7895,
  lng: -122.4116
};
