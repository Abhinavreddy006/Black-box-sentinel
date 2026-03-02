import React, { useState, useEffect, useRef } from 'react';
import { VitalData, Geolocation, Hospital, SystemStatus } from '../types';
import { INITIAL_CENTER, SIMULATION_INTERVAL } from '../constants';
import { findNearestHospitalsOSM, calculateHaversine } from '../services/osmService';
import L from 'leaflet';
import HistoryModal from './HistoryModal';

const redIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface Props {
  onLogout: () => void;
}

const Dashboard: React.FC<Props> = ({ onLogout }) => {
  const [vitalsHistory, setVitalsHistory] = useState<VitalData[]>([]);
  const [currentVitals, setCurrentVitals] = useState<VitalData>({
    heartRate: 77,
    spo2: 99,
    steps: 1240,
    sleep: { deep: 120, rem: 90, light: 240 },
    fallDetected: false,
    timestamp: Date.now(),
    movementIntensity: 'LOW'
  });
  const [location, setLocation] = useState<Geolocation>(INITIAL_CENTER);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [wellness, setWellness] = useState<string>("System recovery detected. Returning to standard monitoring.");
  const [isDemoMode, setIsDemoMode] = useState<'OFF' | 'NORMAL' | 'CRITICAL'>('OFF');
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const userMarker = useRef<L.LayerGroup | null>(null);
  const hospitalMarkers = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.Polyline | null>(null);
  const lastFetchTime = useRef<number>(0);

  useEffect(() => {
    if (!mapContainerRef.current || leafletMap.current) return;

    leafletMap.current = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false
    }).setView([location.lat, location.lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(leafletMap.current);

    hospitalMarkers.current = L.layerGroup().addTo(leafletMap.current);
    userMarker.current = L.layerGroup().addTo(leafletMap.current);

    updateUserMarker(location.lat, location.lng);

    // Fix for Leaflet partial rendering issue during CSS transitions
    setTimeout(() => {
      if (leafletMap.current) {
        leafletMap.current.invalidateSize();
      }
    }, 100);
    setTimeout(() => {
      if (leafletMap.current) {
        leafletMap.current.invalidateSize();
      }
    }, 1100);
  }, []);

  const updateUserMarker = (lat: number, lng: number) => {
    if (!userMarker.current || !leafletMap.current) return;
    userMarker.current.clearLayers();

    const pulseIcon = L.divIcon({
      className: 'custom-user-icon',
      html: `<div class="relative flex items-center justify-center w-8 h-8">
              <div class="pulse-ring" style="background: rgba(37, 99, 235, 0.4)"></div>
            </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    L.marker([lat, lng], { icon: pulseIcon, interactive: false }).addTo(userMarker.current);

    L.circleMarker([lat, lng], {
      radius: 8,
      color: '#2563eb',
      fillColor: '#2563eb',
      fillOpacity: 0.5,
      weight: 2
    }).addTo(userMarker.current)
      .bindPopup(`<div class="p-1 font-sans text-center text-slate-800">
        <b class="text-sm uppercase tracking-tighter">NODE ID: 0992-X</b>
        <p class="text-[10px] text-emerald-600 font-bold uppercase mt-1">Status: Online</p>
      </div>`);
  };

  const drawTacticalRoute = (target: Geolocation, severity: 'NORMAL' | 'CRITICAL') => {
    if (!leafletMap.current) return;
    if (routeLayer.current) leafletMap.current.removeLayer(routeLayer.current);

    const color = severity === 'CRITICAL' ? '#ef4444' : '#f59e0b';

    routeLayer.current = L.polyline(
      [[location.lat, location.lng], [target.lat, target.lng]],
      {
        color: color,
        weight: 4,
        dashArray: '10, 10',
        opacity: 0.8
      }
    ).addTo(leafletMap.current);

    const bounds = L.latLngBounds([[location.lat, location.lng], [target.lat, target.lng]]);
    leafletMap.current.fitBounds(bounds, { padding: [100, 100], animate: true });
  };

  const clearTacticalRoute = () => {
    if (leafletMap.current && routeLayer.current) {
      leafletMap.current.removeLayer(routeLayer.current);
      routeLayer.current = null;
    }
  };

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const newLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(newLoc);
        if (leafletMap.current) {
          updateUserMarker(newLoc.lat, newLoc.lng);
        }
      },
      (err) => console.error("Location access denied", err),
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  useEffect(() => {
    const syncHospitals = async () => {
      const now = Date.now();
      if (now - lastFetchTime.current < 30000 && hospitals.length > 0) return;

      lastFetchTime.current = now;
      const results = await findNearestHospitalsOSM(location, 15000);
      setHospitals(results);

      if (hospitalMarkers.current && leafletMap.current) {
        hospitalMarkers.current.clearLayers();
        const bounds = L.latLngBounds([location.lat, location.lng]);

        results.forEach(h => {
          if (!h.location) return;
          const hPos = L.latLng(h.location.lat, h.location.lng);
          bounds.extend(hPos);

          const distanceKm = ((h.distance || 0) / 1000).toFixed(1);
          const etaMins = Math.round(parseFloat(distanceKm) * 2) + 2;
          const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${location.lat},${location.lng}&destination=${h.location.lat},${h.location.lng}`;

          L.marker(hPos, { icon: redIcon }).addTo(hospitalMarkers.current!)
            .bindPopup(`<div class="p-2 min-w-[180px] font-sans text-center text-slate-800">
              <b class="text-sm uppercase block border-b border-slate-200 pb-2 mb-2 font-black italic">${h.name}</b>
              <p class="text-[10px] text-slate-500 font-bold uppercase">
                Distance: <span class="text-slate-900">${distanceKm} km</span> | 
                ETA: <span class="text-slate-900">${etaMins} mins</span>
              </p>
              <a href="${directionsUrl}" target="_blank" 
                class="mt-3 block w-full bg-red-500 text-white py-2 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20 text-center no-underline">
                Dispatch Route
              </a>
            </div>`);
        });

        if (results.length > 0 && isDemoMode === 'OFF') {
          leafletMap.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
        }
      }
    };

    if (location.lat !== INITIAL_CENTER.lat) {
      syncHospitals();
    }
  }, [location.lat, location.lng, isDemoMode]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentVitals(prev => {
        let targetHR = Math.floor(75 + Math.random() * 4);
        let targetSpO2 = Math.floor(98 + Math.random() * 2);

        if (isDemoMode === 'CRITICAL') {
          targetHR = 165 + Math.floor(Math.random() * 10);
          targetSpO2 = 82 + Math.floor(Math.random() * 4);
        } else if (isDemoMode === 'NORMAL') {
          targetHR = 115 + Math.floor(Math.random() * 10);
          targetSpO2 = 93 + Math.floor(Math.random() * 2);
        }

        const next: VitalData = {
          ...prev,
          heartRate: targetHR,
          spo2: targetSpO2,
          timestamp: Date.now()
        };

        setVitalsHistory(h => {
          const updated = [...h.slice(-30), next];
          return updated;
        });

        return next;
      });
    }, SIMULATION_INTERVAL);

    return () => clearInterval(interval);
  }, [isDemoMode]);

  const handleSimulateNormal = () => {
    if (isDemoMode !== 'NORMAL') {
      setIsDemoMode('NORMAL');
      const currentUser = localStorage.getItem('currentUser');
      const priorityNodeRaw = localStorage.getItem(`sentinel_priority_node_${currentUser}`);

      if (priorityNodeRaw) {
        const priorityNode = JSON.parse(priorityNodeRaw) as Hospital;
        setWellness(`⚠️ STABLE ANOMALY DETECTED. REROUTING TO PREFERRED PROVIDER: ${priorityNode.name.toUpperCase()}.`);
        if (priorityNode.location) {
          drawTacticalRoute(priorityNode.location, 'NORMAL');
        }
      } else {
        setWellness("⚠️ STABLE ANOMALY. NO PREFERRED PROVIDER CONFIGURED.");
      }
    } else {
      setIsDemoMode('OFF');
      setWellness("System recovery detected. Returning to standard monitoring.");
      clearTacticalRoute();
    }
  };

  const handleSimulateCritical = () => {
    if (isDemoMode !== 'CRITICAL') {
      setIsDemoMode('CRITICAL');

      let nearestHosp: Hospital | null = null;
      let minDistance = Infinity;

      hospitals.forEach(h => {
        if (!h.location) return;
        const d = calculateHaversine(location.lat, location.lng, h.location.lat, h.location.lng);
        if (d < minDistance) {
          minDistance = d;
          nearestHosp = h;
        }
      });

      const targetName = nearestHosp?.name || "NEAREST TRAUMA CENTER";
      setWellness(`🚨 CRITICAL FAILURE. OVERRIDE: DISPATCHING NEAREST UNIT [${targetName.toUpperCase()}].`);

      if (nearestHosp?.location) {
        drawTacticalRoute(nearestHosp.location, 'CRITICAL');
      }
    } else {
      setIsDemoMode('OFF');
      setWellness("System recovery detected. Returning to standard monitoring.");
      clearTacticalRoute();
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col p-4 md:p-10 font-sans text-slate-800 animate-in fade-in zoom-in duration-1000">

      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            BLACK BOX Sentinel - Predictive Biometric Node ID: 0992-X
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-1">Live Telemetry Status: {isDemoMode !== 'OFF' ? isDemoMode : 'OPTIMAL'}</p>
        </div>
        <button
          onClick={onLogout}
          className="px-6 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg text-sm font-bold shadow-sm hover:bg-slate-50 transition-colors"
        >
          Logout
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">

        {/* Main Content (Vitals + Banner + Map) */}
        <div className="lg:col-span-8 flex flex-col space-y-6">

          {/* AI Predictor Banner */}
          <div className="bg-white rounded-xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.04)] border-l-4 border-l-blue-500 flex items-center">
            <p className="text-lg font-medium text-slate-700">
              {wellness}
            </p>
          </div>

          {/* Vitals Card */}
          <div className="bg-white rounded-xl p-8 shadow-[0_4px_20px_rgba(0,0,0,0.04)] flex justify-around items-center">
            <div className="text-center">
              <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-2">Heart Rate</p>
              <div className="flex items-baseline justify-center space-x-2">
                <span className="text-6xl font-black text-slate-900">{currentVitals.heartRate}</span>
                <span className="text-xl font-bold text-red-500">BPM</span>
              </div>
            </div>
            <div className="w-px h-20 bg-slate-100"></div>
            <div className="text-center">
              <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-2">Blood Oxygen</p>
              <div className="flex items-baseline justify-center space-x-2">
                <span className="text-6xl font-black text-slate-900">{currentVitals.spo2}</span>
                <span className="text-xl font-bold text-blue-500">%</span>
              </div>
            </div>
          </div>

          {/* Map Container */}
          <div className="bg-white rounded-xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.04)] flex-1 flex flex-col min-h-[400px]">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4">Tactical Radar Display</h3>
            <div id="map" ref={mapContainerRef} className="flex-1 w-full min-h-[300px] rounded-lg mix-blend-multiply border border-slate-100 relative z-0" style={{ zIndex: 1 }} />

            <div className="flex space-x-4 mt-6">
              <button
                onClick={handleSimulateNormal}
                className="flex-1 py-3 bg-white border border-yellow-500 text-yellow-600 rounded-lg text-sm font-bold uppercase tracking-widest shadow-sm hover:bg-yellow-50 transition-colors"
              >
                Simulate Warning
              </button>
              <button
                onClick={handleSimulateCritical}
                className="flex-1 py-3 bg-red-500 text-white rounded-lg text-sm font-bold uppercase tracking-widest shadow-sm hover:bg-red-600 transition-colors"
              >
                Simulate Critical
              </button>
            </div>
          </div>

        </div>

        {/* Sidebar */}
        <div className="lg:col-span-4 flex flex-col">
          <section className="bg-white rounded-xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.04)] flex-1 flex flex-col">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-6">Nearby Intercepts</h3>

            <div className="space-y-4 overflow-y-auto custom-scrollbar flex-1 pr-2">
              {hospitals.length > 0 ? hospitals.map((h, i) => (
                <div key={i} className="flex justify-between items-center p-4 border border-slate-100 rounded-xl hover:border-slate-200 hover:shadow-sm transition-all bg-slate-50/50">
                  <div className="max-w-[70%]">
                    <p className="text-sm font-bold text-slate-800 truncate">{h.name}</p>
                    <p className="text-xs text-slate-500 mt-1 truncate">{h.address}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-blue-600">{((h.distance || 0) / 1000).toFixed(1)}km</p>
                    <p className="text-[10px] text-emerald-600 font-bold uppercase mt-1">Ready</p>
                  </div>
                </div>
              )) : (
                <div className="py-10 text-center text-slate-400 font-medium text-sm animate-pulse">
                  Scanning 15KM Medical Network...
                </div>
              )}
            </div>
          </section>
        </div>

      </div>

      <HistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
      />
    </div>
  );
};

export default Dashboard;
