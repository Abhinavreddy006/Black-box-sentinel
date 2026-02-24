
import { Geolocation, Hospital } from '../types';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

/**
 * Uses Overpass API to find hospitals and clinics within a radius.
 * Expanded to 10km and includes 'clinic' for better semi-urban coverage.
 */
export const findNearestHospitalsOSM = async (loc: Geolocation, radiusMeters: number = 10000): Promise<Hospital[]> => {
  // Broadened query to include hospitals and clinics within 10km
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="hospital"](around:${radiusMeters}, ${loc.lat}, ${loc.lng});
      node["amenity"="clinic"](around:${radiusMeters}, ${loc.lat}, ${loc.lng});
      way["amenity"="hospital"](around:${radiusMeters}, ${loc.lat}, ${loc.lng});
      way["amenity"="clinic"](around:${radiusMeters}, ${loc.lat}, ${loc.lng});
    );
    out center;
  `;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const params = new URLSearchParams();
      params.append('data', query);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000); 

      const response = await fetch(endpoint, {
        method: 'POST',
        body: params,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.warn(`OSM Mirror ${endpoint} failed with status ${response.status}. Trying next...`);
        continue;
      }

      const data = await response.json();

      if (!data || !data.elements) {
        return [];
      }

      return data.elements.map((el: any) => ({
        name: el.tags.name || (el.tags.amenity === 'clinic' ? "Medical Clinic" : "Regional Hospital"),
        address: el.tags["addr:street"] ? `${el.tags["addr:street"]} ${el.tags["addr:housenumber"] || ''}` : "Emergency Facility",
        location: {
          lat: el.lat || el.center?.lat || 0,
          lng: el.lon || el.center?.lon || 0
        },
        distance: calculateHaversine(
          loc.lat, 
          loc.lng, 
          el.lat || el.center?.lat || 0, 
          el.lon || el.center?.lon || 0
        )
      })).sort((a: Hospital, b: Hospital) => (a.distance || 0) - (b.distance || 0));
      
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.warn(`OSM Mirror ${endpoint} timed out. Trying next...`);
      } else {
        console.error(`OSM Error on endpoint ${endpoint}:`, error);
      }
      continue;
    }
  }

  console.error("All OSM mirrors exhausted.");
  return [];
};

export const calculateHaversine = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};
