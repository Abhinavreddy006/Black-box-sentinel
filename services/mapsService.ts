
import { Loader } from '@googlemaps/js-api-loader';
import { Geolocation, Hospital } from '../types';

let mapsPromise: Promise<void> | null = null;
let mapsPermanentlyFailed = false;

// Global handler for Google Maps Auth Failures (InvalidKeyMapError etc)
if (typeof window !== 'undefined') {
  (window as any).gm_authFailure = () => {
    console.error("Google Maps Authentication Failure: The provided API key is invalid or restricted.");
    mapsPermanentlyFailed = true;
    mapsPromise = null;
    // Notify any listening components via a custom event
    window.dispatchEvent(new CustomEvent('google-maps-auth-failure'));
  };
}

/**
 * Validates the API key to ensure it isn't the literal strings 'undefined' or 'null' 
 * and is trimmed properly to avoid InvalidKeyMapError.
 */
const getValidatedKey = (): string | null => {
  const key = process.env.API_KEY;
  if (!key) return null;
  const trimmed = key.trim();
  if (trimmed === 'undefined' || trimmed === 'null' || trimmed === '' || trimmed.length < 10) {
    return null;
  }
  return trimmed;
};

export const initMaps = async () => {
  if (mapsPermanentlyFailed) {
    throw new Error("Google Maps authentication failed. Please check your API key project and restrictions.");
  }
  
  if (mapsPromise) return mapsPromise;

  const apiKey = getValidatedKey();

  if (!apiKey) {
    mapsPermanentlyFailed = true;
    throw new Error("Missing or Malformed Google Maps API Key.");
  }

  const loader = new Loader({
    apiKey: apiKey,
    version: "weekly",
    libraries: ["places"]
  });

  mapsPromise = (loader as any).load().catch(err => {
    mapsPromise = null;
    mapsPermanentlyFailed = true;
    console.error("Google Maps Script Load Failure:", err);
    throw err;
  });
  
  return mapsPromise;
};

export const findNearbyHospitals = async (location: Geolocation, radius: number = 5000): Promise<Hospital[]> => {
  try {
    await initMaps();
    const google = (window as any).google;
    if (!google || !google.maps || !google.maps.places) return [];

    const mapDiv = document.createElement('div');
    const service = new google.maps.places.PlacesService(mapDiv);

    return new Promise((resolve) => {
      const request: any = {
        location: new google.maps.LatLng(location.lat, location.lng),
        radius: radius,
        type: 'hospital'
      };

      service.nearbySearch(request, (results: any[], status: string) => {
        if (status === google.maps.places.PlacesServiceStatus.OK && results) {
          const hospitals: Hospital[] = results.slice(0, 5).map(place => ({
            name: place.name || 'Medical Center',
            address: place.vicinity || 'Address unavailable',
            rating: place.rating,
            openNow: place.opening_hours?.isOpen?.(),
            location: {
              lat: place.geometry?.location?.lat() || 0,
              lng: place.geometry?.location?.lng() || 0
            },
            placeId: place.place_id
          }));
          resolve(hospitals);
        } else if (status === google.maps.places.PlacesServiceStatus.ZERO_RESULTS && radius < 15000) {
          resolve(findNearbyHospitals(location, radius + 5000));
        } else {
          resolve([]);
        }
      });
    });
  } catch (e) {
    return [];
  }
};

export const getTravelTimes = async (origin: Geolocation, destinations: Hospital[]): Promise<Hospital[]> => {
  if (destinations.length === 0) return [];
  
  try {
    await initMaps();
    const google = (window as any).google;
    if (!google || !google.maps) return destinations;

    const service = new google.maps.DistanceMatrixService();

    return new Promise((resolve) => {
      service.getDistanceMatrix({
        origins: [new google.maps.LatLng(origin.lat, origin.lng)],
        destinations: destinations.map(d => new google.maps.LatLng(d.location!.lat, d.location!.lng)),
        travelMode: google.maps.TravelMode.DRIVING,
      }, (response: any, status: string) => {
        if (status === google.maps.DistanceMatrixStatus.OK && response) {
          const updatedDestinations = destinations.map((d, i) => {
            const element = response.rows[0].elements[i];
            return {
              ...d,
              duration: element?.duration?.text || 'N/A',
              distanceText: element?.distance?.text || 'N/A'
            };
          });
          resolve(updatedDestinations);
        } else {
          resolve(destinations);
        }
      });
    });
  } catch (e) {
    return destinations;
  }
};

export const calculateDistance = (p1: Geolocation, p2: Geolocation): number => {
  const R = 6371e3; 
  const φ1 = p1.lat * Math.PI / 180;
  const φ2 = p2.lat * Math.PI / 180;
  const Δφ = (p2.lat - p1.lat) * Math.PI / 180;
  const Δλ = (p2.lng - p1.lng) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; 
};
