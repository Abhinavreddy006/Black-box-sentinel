
import React, { useEffect, useRef, useState } from 'react';
import { Geolocation, Hospital } from '../types';
import { initMaps } from '../services/mapsService';

interface Props {
  location: Geolocation;
  hospitals: Hospital[];
}

const MapView: React.FC<Props> = ({ location, hospitals }) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuthFailure = () => {
      setLoadError("Invalid Google Maps API Key or restricted project access. Authentication failed.");
    };

    window.addEventListener('google-maps-auth-failure', handleAuthFailure);

    const setupMap = async () => {
      try {
        await initMaps();
        if (!mapRef.current) return;

        const google = (window as any).google;
        if (!google || !google.maps) throw new Error("Google Maps namespace not available");

        googleMapRef.current = new google.maps.Map(mapRef.current, {
          center: { lat: location.lat, lng: location.lng },
          zoom: 14,
          styles: mapStyles,
          disableDefaultUI: true,
          zoomControl: true,
        });

        infoWindowRef.current = new google.maps.InfoWindow();
      } catch (err: any) {
        setLoadError(err.message || "Failed to load maps");
      }
    };

    setupMap();

    return () => {
      window.removeEventListener('google-maps-auth-failure', handleAuthFailure);
    };
  }, []);

  useEffect(() => {
    if (!googleMapRef.current || loadError) return;
    const google = (window as any).google;
    if (!google?.maps) return;

    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];

    const patientMarker = new google.maps.Marker({
      position: { lat: location.lat, lng: location.lng },
      map: googleMapRef.current,
      title: "Your Location",
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: "#3b82f6",
        fillOpacity: 1,
        strokeWeight: 4,
        strokeColor: "#ffffff",
      },
    });
    markersRef.current.push(patientMarker);

    hospitals.forEach(h => {
      if (!h.location) return;
      const marker = new google.maps.Marker({
        position: { lat: h.location.lat, lng: h.location.lng },
        map: googleMapRef.current,
        title: h.name,
        icon: {
          path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
          fillColor: "#ef4444",
          fillOpacity: 1,
          strokeWeight: 1,
          strokeColor: "#ffffff",
          scale: 1.5,
          anchor: new google.maps.Point(12, 24),
        },
      });

      marker.addListener("click", () => {
        const content = `
          <div style="color: #0f172a; padding: 8px;">
            <h3 style="font-weight: 800; margin-bottom: 4px;">${h.name}</h3>
            <p style="font-size: 12px; margin-bottom: 4px;">${h.address}</p>
            <div style="display: flex; gap: 8px; font-size: 11px;">
              <span style="color: #f59e0b;">⭐ ${h.rating || 'N/A'}</span>
              <span style="color: ${h.openNow ? '#10b981' : '#ef4444'}">${h.openNow ? 'Open Now' : 'Closed'}</span>
            </div>
            ${h.duration ? `<p style="font-size: 11px; margin-top: 4px; font-weight: 600;">⏱ Drive: ${h.duration}</p>` : ''}
          </div>
        `;
        infoWindowRef.current?.setContent(content);
        infoWindowRef.current?.open(googleMapRef.current, marker);
      });

      markersRef.current.push(marker);
    });

    googleMapRef.current.panTo({ lat: location.lat, lng: location.lng });
  }, [location, hospitals, loadError]);

  if (loadError) {
    return (
      <div className="relative w-full h-[450px] bg-slate-900 rounded-3xl flex flex-col items-center justify-center border border-slate-800 p-8 text-center transition-all animate-in fade-in">
        <div className="p-4 bg-red-500/10 rounded-full mb-4 ring-1 ring-red-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h4 className="text-white font-black uppercase tracking-tighter text-xl mb-2 leading-none">Maps Authorization Failed</h4>
        <p className="text-slate-500 text-sm max-w-sm leading-relaxed">
          The API key provided is invalid, restricted, or unauthorized for the Maps JavaScript API. 
          <span className="block mt-2 font-mono text-[10px] text-red-400 opacity-60 uppercase">{loadError}</span>
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[450px] bg-slate-800 rounded-3xl overflow-hidden border border-slate-700 shadow-2xl group">
      <div ref={mapRef} className="w-full h-full grayscale-[0.2] hover:grayscale-0 transition-all duration-500" />
      <div className="absolute top-4 right-4 z-10 pointer-events-none">
        <div className="bg-slate-900/90 backdrop-blur border border-slate-700 p-3 rounded-2xl shadow-lg">
           <div className="flex items-center space-x-2">
             <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
             <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">Live Engine Active</p>
           </div>
        </div>
      </div>
    </div>
  );
};

const mapStyles = [
  { elementType: "geometry", stylers: [{ color: "#1e293b" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1e293b" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#334155" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f172a" }] },
];

export default MapView;
