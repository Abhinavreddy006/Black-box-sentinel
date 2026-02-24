
import React from 'react';

interface LogEntry {
  time: string;
  bpm: number;
  spo2: number;
  status: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const HistoryModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  // Simulated 24-hour vital log data
  const vitalHistory: LogEntry[] = [
    { time: "10:45 AM", bpm: 74, spo2: 98, status: "Normal" },
    { time: "10:05 AM", bpm: 78, spo2: 98, status: "Normal" },
    { time: "09:30 AM", bpm: 82, spo2: 97, status: "Normal" },
    { time: "08:55 AM", bpm: 71, spo2: 99, status: "Normal" },
    { time: "08:15 AM", bpm: 68, spo2: 98, status: "Resting" },
    { time: "07:40 AM", bpm: 65, spo2: 98, status: "Resting" },
    { time: "07:00 AM", bpm: 62, spo2: 99, status: "Resting" },
    { time: "06:20 AM", bpm: 60, spo2: 98, status: "Resting" },
    { time: "05:45 AM", bpm: 58, spo2: 99, status: "Deep Sleep" },
    { time: "05:10 AM", bpm: 56, spo2: 99, status: "Deep Sleep" },
  ];

  const handleExportCSV = () => {
    const headers = ["Timestamp", "Heart Rate (BPM)", "SpO2 (%)", "Status"];
    const rows = vitalHistory.map(entry => [
      entry.time,
      entry.bpm,
      entry.spo2,
      entry.status
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const timestamp = new Date().toISOString().split('T')[0];
    
    link.setAttribute("href", url);
    link.setAttribute("download", `Sentinel_Vital_Log_0992X_${timestamp}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div 
      className="fixed inset-0 z-[3000] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300"
      onClick={onClose}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-md" />
      
      {/* Modal Window */}
      <div 
        className="relative w-full max-w-2xl bg-white/80 backdrop-blur-2xl border border-white/40 rounded-[2.5rem] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.15)] overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 slide-in-from-bottom-4 duration-500"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-white/50">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-[0.2em] mb-1">
              Patient 0992-X <span className="text-slate-400 font-normal">| 24-Hour Vital Log</span>
            </h2>
            <div className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Historical Telemetry Stream</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2.5 hover:bg-slate-100 rounded-full transition-all group"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-400 group-hover:text-slate-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content / Data Sheet */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Timestamp</th>
                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">HR (BPM)</th>
                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">SpO2 (%)</th>
                <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {vitalHistory.map((entry, idx) => (
                <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                  <td className="py-4 text-xs font-bold text-slate-500 font-mono tracking-tighter">
                    {entry.time}
                  </td>
                  <td className="py-4 text-center">
                    <span className="text-sm font-black text-slate-900 italic">{entry.bpm}</span>
                  </td>
                  <td className="py-4 text-center">
                    <span className="text-sm font-black text-blue-600">{entry.spo2}%</span>
                  </td>
                  <td className="py-4 text-right">
                    <span className={`text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest border ${
                      entry.status === 'Normal' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                      entry.status === 'Resting' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                      'bg-indigo-50 text-indigo-600 border-indigo-100'
                    }`}>
                      {entry.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-between items-center px-8 space-x-4">
          <div className="text-[8px] font-black text-slate-400 uppercase tracking-[0.3em] flex-1">
            Authentication Code: AE-0992-SECURE
          </div>
          <div className="flex space-x-3">
            <button 
              onClick={handleExportCSV}
              className="px-6 py-2.5 bg-white border border-slate-200 text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all flex items-center space-x-2 active:scale-95 shadow-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Export CSV</span>
            </button>
            <button 
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-95"
            >
              Close Sheet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HistoryModal;
