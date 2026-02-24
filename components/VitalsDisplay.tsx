
import React from 'react';
import { VitalData, SystemStatus } from '../types';
import { AreaChart, Area, ResponsiveContainer, YAxis, Tooltip } from 'recharts';

interface Props {
  data: VitalData[];
  current: VitalData;
  status: SystemStatus;
}

const VitalsDisplay: React.FC<Props> = ({ data, current, status }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Primary Biometric Card */}
      <div className="lg:col-span-2 glass-card rounded-[2.5rem] p-8 relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
          <svg className="w-32 h-32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        </div>
        
        <div className="flex justify-between items-start mb-10">
          <div>
            <h3 className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-slate-400 mb-2">Live Vital Stream</h3>
            <div className="flex items-baseline space-x-2">
              <span className="text-6xl font-black tracking-tighter text-slate-900">{current.heartRate}</span>
              <span className="text-xl font-bold text-slate-400">BPM</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-slate-400 mb-2">Saturation</p>
            <div className="flex items-baseline justify-end space-x-2">
              <span className="text-4xl font-black text-slate-900">{current.spo2}%</span>
            </div>
          </div>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="colorPulse" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0575E6" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#0575E6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Tooltip 
                contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                cursor={{ stroke: '#0575E6', strokeWidth: 1 }}
              />
              <Area 
                type="monotone" 
                dataKey="heartRate" 
                stroke="#0575E6" 
                strokeWidth={3} 
                fillOpacity={1} 
                fill="url(#colorPulse)" 
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sensor Fusion Context Card */}
      <div className="space-y-6">
        <div className="glass-card rounded-[2.5rem] p-8 h-full flex flex-col justify-between">
          <div>
            <h3 className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-slate-400 mb-6">Activity Fusion</h3>
            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <span className="text-xs font-bold text-slate-500">Steps</span>
                <span className="text-2xl font-black text-slate-900">{current.steps.toLocaleString()}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-1000" 
                  style={{ width: `${Math.min((current.steps / 10000) * 100, 100)}%` }}
                />
              </div>
              
              <div className="pt-4 border-t border-slate-100">
                <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-3">System Context</p>
                <div className={`inline-flex items-center px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest ${
                  status === SystemStatus.OPTIMAL ? 'bg-emerald-50 text-emerald-600' :
                  status === SystemStatus.PREDICTIVE_WARNING ? 'bg-orange-50 text-orange-600' : 'bg-red-50 text-red-600'
                }`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current mr-2 animate-pulse" />
                  {status.replace('_', ' ')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VitalsDisplay;
