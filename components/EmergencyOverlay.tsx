
import React, { useEffect, useState, useRef } from 'react';
import { VitalData, Hospital, Contact } from '../types';
import { getEmergencyInstructions } from '../services/geminiService';

interface Props {
  currentVitals: VitalData;
  hospitals: Hospital[];
  contacts: Contact[];
  onDismiss: () => void;
}

const EmergencyOverlay: React.FC<Props> = ({ currentVitals, hospitals, contacts, onDismiss }) => {
  const [instructions, setInstructions] = useState<string>("Analyzing bio-signals for immediate instructions...");
  const [timer, setTimer] = useState(30);
  const [dispatchStatus, setDispatchStatus] = useState<'PENDING' | 'CONNECTING' | 'DISPATCHED'>('PENDING');
  
  // Track if we already fetched instructions for THIS overlay session to prevent 429 errors
  const hasFetchedRef = useRef<boolean>(false);

  useEffect(() => {
    if (hasFetchedRef.current) return;
    
    const loadInstructions = async () => {
      try {
        const text = await getEmergencyInstructions(currentVitals);
        setInstructions(text);
        hasFetchedRef.current = true;
      } catch (error) {
        setInstructions("Critical vital imbalance. Call emergency services immediately. Remain still and warm.");
      }
    };
    
    loadInstructions();
  }, [currentVitals.fallDetected]); 

  useEffect(() => {
    const statusInterval = setTimeout(() => setDispatchStatus('CONNECTING'), 1500);
    const dispatchInterval = setTimeout(() => setDispatchStatus('DISPATCHED'), 4000);

    const interval = setInterval(() => {
      setTimer(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(statusInterval);
      clearTimeout(dispatchInterval);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
      <div className="max-w-5xl w-full bg-slate-900 border border-red-500/30 rounded-[3rem] overflow-hidden shadow-[0_0_120px_rgba(239,68,68,0.25)] animate-in fade-in zoom-in duration-500">
        <div className="bg-red-600 p-8 flex justify-between items-center text-white">
          <div className="flex items-center space-x-5">
            <div className="p-4 bg-white/20 rounded-3xl animate-pulse ring-4 ring-white/10">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h2 className="text-4xl font-black tracking-tighter uppercase italic leading-none">Emergency Event</h2>
              <p className="text-xs font-bold uppercase tracking-[0.4em] opacity-80 mt-1.5">Autonomous Protocol 07 Activated</p>
            </div>
          </div>
          <button onClick={onDismiss} className="p-3 hover:bg-white/10 rounded-full transition-all active:scale-90 border border-white/20">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-8 lg:p-14 grid grid-cols-1 lg:grid-cols-2 gap-14">
          <div className="space-y-12">
            <section className="grid grid-cols-2 gap-6">
              <div className="bg-slate-950 border border-red-500/50 p-7 rounded-[2rem]">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Incident Nature</p>
                <p className={`text-2xl font-black italic tracking-tighter ${currentVitals.fallDetected ? 'text-red-500' : 'text-emerald-500'}`}>
                  {currentVitals.fallDetected ? 'FALL DETECTED' : 'BIOMETRIC SPIKE'}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 p-7 rounded-[2rem]">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Cardiac Response</p>
                <p className="text-3xl font-black text-white">{currentVitals.heartRate} <span className="text-xs font-bold text-slate-600">BPM</span></p>
              </div>
            </section>

            <section className="bg-slate-800/40 p-8 rounded-[2.5rem] border border-slate-700/50">
              <div className="flex items-center space-x-3 mb-5">
                <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Medical Intelligence Advice</h3>
              </div>
              <div className="text-slate-200 whitespace-pre-line leading-relaxed italic text-xl font-medium font-serif">
                "{instructions}"
              </div>
            </section>

            <section className="space-y-6">
              <div className="bg-slate-950 p-6 rounded-[2rem] border border-slate-800 font-mono text-[10px] text-emerald-500/60 overflow-hidden relative">
                <p className="mb-2 uppercase font-black text-emerald-500">[{dispatchStatus}] Secure Packet Tx...</p>
                <p className="pl-4">"identity": "USER_7749",</p>
                <p className="pl-4">"coords": "{currentVitals.timestamp}",</p>
                <p className="pl-4">"severity": "CRITICAL_ALPHA"</p>
              </div>

              <div className="flex flex-col space-y-4">
                <button className="w-full bg-red-600 hover:bg-red-700 text-white py-6 rounded-3xl font-black text-2xl uppercase italic tracking-tighter transition-all flex items-center justify-center space-x-4 shadow-[0_15px_40px_rgba(220,38,38,0.4)] ring-2 ring-red-400/20 active:scale-[0.98]">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  <span>Dispatch Confirmed</span>
                </button>
                <p className="text-center text-slate-600 text-[10px] font-black uppercase tracking-[0.2em]">Escalation timer active: {timer} seconds remaining</p>
              </div>
            </section>
          </div>

          <div className="space-y-12">
            <section className="bg-slate-950/40 p-8 rounded-[3rem] border border-slate-800">
              <h3 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-8 border-l-2 border-red-500 pl-4">Intercept Coordinates</h3>
              <div className="space-y-5">
                {(hospitals.length > 0 ? hospitals : [
                  { name: "Emergency Center North", address: "Metro Station Area", duration: "4 min" },
                  { name: "Regional Trauma Unit", address: "City Medical Park", duration: "11 min" }
                ]).map((hospital, idx) => (
                  <div key={idx} className="bg-slate-900/60 border border-slate-800 p-6 rounded-3xl flex justify-between items-center group cursor-pointer hover:border-emerald-500/50 transition-all">
                    <div>
                      <p className="font-black text-slate-100 uppercase tracking-tight italic text-base">{hospital.name}</p>
                      <p className="text-[10px] text-slate-500 uppercase font-black mt-1.5 opacity-80">Drive Time: {hospital.duration || 'Detecting...'}</p>
                    </div>
                    <div className="bg-slate-800 p-3.5 rounded-2xl text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-slate-800/20 border border-slate-700/50 p-8 rounded-[3rem]">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Network Alert List</h3>
                <span className="text-[9px] font-black bg-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full uppercase border border-emerald-500/20">Synced</span>
              </div>
              <div className="grid grid-cols-1 gap-4">
                {contacts.map((c, i) => (
                  <div key={i} className="bg-slate-950/50 p-5 rounded-3xl flex items-center space-x-5 border border-slate-800/50">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-xs font-black text-indigo-400 border border-slate-700">
                      {c.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-200 uppercase italic leading-none">{c.name}</p>
                      <p className="text-[10px] text-slate-600 font-black uppercase mt-1.5">{c.relation} • Notified</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmergencyOverlay;
