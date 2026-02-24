
export interface Contact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  email: string;
}

export interface SleepStages {
  deep: number;
  rem: number;
  light: number;
}

export interface VitalData {
  heartRate: number;
  spo2: number;
  steps: number;
  sleep: SleepStages;
  fallDetected: boolean;
  timestamp: number;
  movementIntensity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface Geolocation {
  lat: number;
  lng: number;
}

export interface Hospital {
  name: string;
  address: string;
  distance?: number; // Meters
  location?: Geolocation;
  duration?: string;
  rating?: number;
  openNow?: boolean;
}

export enum SystemStatus {
  OPTIMAL = 'OPTIMAL',
  PREDICTIVE_WARNING = 'PREDICTIVE_WARNING',
  CRITICAL = 'CRITICAL',
  SENSOR_DISPLACEMENT = 'SENSOR_DISPLACEMENT'
}

export interface PredictionModel {
  spo2Trend: 'STABLE' | 'DECREASING' | 'INCREASING';
  fusionMode: 'RESTING' | 'EXERTION' | 'ANOMALY';
  riskScore: number; // 0-100
}
