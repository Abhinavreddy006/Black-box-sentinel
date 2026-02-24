
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { VitalData, Geolocation, Hospital, SystemStatus } from './types';
import { INITIAL_CENTER, SIMULATION_INTERVAL } from './constants';
import VitalsDisplay from './components/VitalsDisplay';
import AuthScreen from './components/AuthScreen';
import HistoryModal from './components/HistoryModal';
import { findNearestHospitalsOSM, calculateHaversine } from './services/osmService';
import { getWellnessAdvice } from './services/geminiService';
import L from 'leaflet';

// Custom Red Icon definition for Hospitals
const redIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [vitalsHistory, setVitalsHistory] = useState<VitalData[]>([]);
  const [currentVitals, setCurrentVitals] = useState<VitalData>({ 
    heartRate: 74, 
    spo2: 98, 
    steps: 1240, 
    sleep: { deep: 120, rem: 90, light: 240 },
    fallDetected: false,
    timestamp: Date.now(),
    movementIntensity: 'LOW'
  });
  const [location, setLocation] = useState<Geolocation>(INITIAL_CENTER);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [status, setStatus] = useState<SystemStatus>(SystemStatus.OPTIMAL);
  const [wellness, setWellness] = useState<string>("Analyzing bio-signatures...");
  const [isDemoMode, setIsDemoMode] = useState<'OFF' | 'NORMAL' | 'CRITICAL'>('OFF');

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const userMarker = useRef<L.LayerGroup | null>(null);
  const hospitalMarkers = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.Polyline | null>(null);
  const lastFetchTime = useRef<number>(0);

  // Check Auth on Mount
  useEffect(() => {
    const loggedIn = localStorage.getItem('isLoggedIn') === 'true';
    setIsAuthenticated(loggedIn);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('isLoggedIn');
    setIsAuthenticated(false);
    if (typeof (window as any).returnToHome === 'function') {
      (window as any).returnToHome();
    }
  };

  const handleDownloadTriage = () => {
    const last5 = vitalsHistory.slice(-5).reverse();
    const timestamp = new Date().toLocaleString();
    const vitalsText = last5.map(v => {
      const time = new Date(v.timestamp).toLocaleTimeString();
      return `${time} - HR: ${v.heartRate} BPM, SpO2: ${v.spo2}%`;
    }).join('\n');
    
    const report = `
BLACK BOX SENTINEL: AUTONOMOUS TRIAGE REPORT
--------------------------------------------
PATIENT ID: 0992-X
TIMESTAMP: ${timestamp}
LOCATION: Lat ${location.lat.toFixed(4)}, Lng ${location.lng.toFixed(4)}
STATUS: ${isDemoMode !== 'OFF' ? `EMERGENCY - ${isDemoMode}` : 'OPTIMAL - MONITORING'}
PROTOCOL: ALPHA-07 ACTIVATED

VITAL SNAPSHOT (LAST 5 READINGS):
${vitalsText || 'No telemetry data recorded.'}

--------------------------------------------
AUTHENTICATION: BIO-SIG SECURE PACKET
[END OF REPORT]
    `;
    
    const blob = new Blob([report.trim()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Triage_Report_Patient_0992X.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleShowFullLog = () => {
    setIsHistoryModalOpen(true);
  };

  // Background Gradient Sync
  useEffect(() => {
    if (isDemoMode === 'CRITICAL') {
      document.body.classList.add('alert-mode');
    } else {
      document.body.classList.remove('alert-mode');
    }
  }, [isDemoMode]);

  // Leaflet Initialization
  useEffect(() => {
    if (!isAuthenticated || !mapContainerRef.current || leafletMap.current) return;

    leafletMap.current = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: false
    }).setView([location.lat, location.lng], 13);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png').addTo(leafletMap.current);
    
    hospitalMarkers.current = L.layerGroup().addTo(leafletMap.current);
    userMarker.current = L.layerGroup().addTo(leafletMap.current);

    updateUserMarker(location.lat, location.lng);
  }, [isAuthenticated]);

  const updateUserMarker = (lat: number, lng: number) => {
    if (!userMarker.current || !leafletMap.current) return;
    userMarker.current.clearLayers();

    const pulseIcon = L.divIcon({
      className: 'custom-user-icon',
      html: `<div class="relative flex items-center justify-center w-8 h-8">
              <div class="pulse-ring" style="background: rgba(0, 123, 255, 0.4)"></div>
            </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    L.marker([lat, lng], { icon: pulseIcon, interactive: false }).addTo(userMarker.current);

    L.circleMarker([lat, lng], {
      radius: 8,
      color: '#007bff',
      fillColor: '#007bff',
      fillOpacity: 0.5,
      weight: 2
    }).addTo(userMarker.current)
      .bindPopup(`<div class="p-1 font-sans text-center">
        <b class="text-sm uppercase tracking-tighter">NODE ID: 0992-X</b>
        <p class="text-[10px] text-emerald-500 font-bold uppercase mt-1">Status: Online</p>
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

  // Location Watcher
  useEffect(() => {
    if (!isAuthenticated || !navigator.geolocation) return;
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
  }, [isAuthenticated]);

  // Hospital Fetcher Logic
  useEffect(() => {
    if (!isAuthenticated) return;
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
            .bindPopup(`<div class="p-2 min-w-[180px] font-sans text-center">
              <b class="text-sm uppercase block border-b border-slate-100 pb-2 mb-2 font-black italic">${h.name}</b>
              <p class="text-[10px] text-slate-500 font-bold uppercase">
                Distance: <span class="text-slate-900">${distanceKm} km</span> | 
                ETA: <span class="text-slate-900">${etaMins} mins</span>
              </p>
              <a href="${directionsUrl}" target="_blank" 
                class="mt-3 block w-full bg-red-600 text-white py-2 rounded-lg text-[9px] font-black uppercase tracking-widest hover:bg-red-700 transition-colors shadow-lg shadow-red-500/20 text-center no-underline">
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
  }, [location.lat, location.lng, isAuthenticated, isDemoMode]);

  // Vitals Logic
  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(() => {
      setCurrentVitals(prev => {
        let targetHR = Math.floor(72 + Math.random() * 6);
        let targetSpO2 = Math.floor(97 + Math.random() * 3);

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
          if (next.spo2 < 90 || next.heartRate > 150) setStatus(SystemStatus.CRITICAL);
          else if (next.spo2 < 95 || next.heartRate > 110) setStatus(SystemStatus.PREDICTIVE_WARNING);
          else setStatus(SystemStatus.OPTIMAL);
          return updated;
        });

        return next;
      });
    }, SIMULATION_INTERVAL);

    return () => clearInterval(interval);
  }, [isDemoMode, isAuthenticated]);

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

  if (!isAuthenticated) {
    return <AuthScreen onLogin={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen flex flex-col p-4 md:p-10 space-y-10 animate-in fade-in zoom-in duration-1000">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <div className="flex items-center space-x-3 mb-2">
            <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">BLACK BOX <span className="text-slate-400 font-normal">Sentinel</span></h1>
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em]">Live Telemetry Status: {isDemoMode !== 'OFF' ? isDemoMode : 'OPTIMAL'}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button 
            onClick={handleSimulateNormal}
            className={`px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 border-2 ${
              isDemoMode === 'NORMAL' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-600 border-amber-100 hover:bg-amber-50'
            }`}
          >
            {isDemoMode === 'NORMAL' ? 'End Simulation' : 'Simulate Normal Emergency'}
          </button>
          <button 
            onClick={handleSimulateCritical}
            className={`px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 border-2 ${
              isDemoMode === 'CRITICAL' ? 'bg-red-600 text-white border-red-600 shadow-red-500/10' : 'bg-red-600 text-white border-red-600 shadow-red-600/20'
            }`}
          >
            {isDemoMode === 'CRITICAL' ? 'Reset Telemetry' : 'Simulate Critical Emergency'}
          </button>
          <button 
            onClick={handleLogout}
            className="p-3.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-2xl transition-all"
            title="Logout"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-10">
          <VitalsDisplay data={vitalsHistory} current={currentVitals} status={status} />
          
          <div className="glass-card rounded-[2.5rem] p-8 h-[550px] flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-[10px] font-extrabold uppercase tracking-[0.4em] text-slate-400">Tactical Medical Radar (15KM Radius)</h3>
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-1.5"><div className="w-2 h-2 bg-blue-500 rounded-full"></div><span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Active Node</span></div>
                <div className="flex items-center space-x-1.5"><div className="w-2 h-2 bg-red-500 rounded-full"></div><span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Medical Hubs</span></div>
              </div>
            </div>
            <div id="map" ref={mapContainerRef} className="flex-1 w-full bg-slate-100" />
          </div>
        </div>

        <div className="lg:col-span-4 space-y-10">
          <section className={`rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden transition-colors duration-500 ${
            isDemoMode === 'CRITICAL' ? 'bg-red-600' : isDemoMode === 'NORMAL' ? 'bg-amber-600' : 'bg-indigo-600'
          }`}>
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
            </div>
            <h3 className="text-[10px] font-black uppercase tracking-[0.4em] opacity-60 mb-8">AI Predictor</h3>
            <p className="text-xl font-serif italic leading-relaxed mb-12 min-h-[5rem]">"{wellness}"</p>
            <div className="flex space-x-3">
              <button 
                id="full-log-btn"
                onClick={handleShowFullLog}
                className="flex-1 bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border border-white/20 transition-all"
              >
                Full Log
              </button>
              <button 
                id="triage-btn"
                onClick={handleDownloadTriage}
                className="flex-1 bg-white text-indigo-700 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg transition-all"
                style={{ color: isDemoMode === 'CRITICAL' ? '#dc2626' : isDemoMode === 'NORMAL' ? '#d97706' : '#4338ca' }}
              >
                Triage Packet
              </button>
            </div>
          </section>

          <section className="glass-card rounded-[2.5rem] p-8">
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 mb-8">Nearby Intercepts</h3>
            <div className="space-y-4 max-h-[350px] overflow-y-auto custom-scrollbar pr-2">
              {hospitals.length > 0 ? hospitals.map((h, i) => (
                <div key={i} className="flex justify-between items-center p-4 hover:bg-white/50 rounded-2xl transition-all group">
                  <div className="max-w-[70%]">
                    <p className="text-sm font-black text-slate-900 truncate uppercase tracking-tighter italic">{h.name}</p>
                    <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 truncate">{h.address}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-black text-slate-900">{((h.distance || 0) / 1000).toFixed(1)}km</p>
                    <p className="text-[8px] text-emerald-500 font-bold uppercase">Ready</p>
                  </div>
                </div>
              )) : (
                <div className="py-10 text-center">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">Scanning 15KM Network...</p>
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

export default App;
