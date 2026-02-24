
import React, { useState, useEffect } from 'react';
import { Geolocation, Hospital } from '../types';
import { findNearestHospitalsOSM } from '../services/osmService';

interface Props {
  onLogin: () => void;
}

type AuthView = 'SIGN_IN' | 'SIGN_UP' | 'FORGOT' | 'OTP_VERIFY' | 'RESET' | 'ONBOARDING';

const AuthScreen: React.FC<Props> = ({ onLogin }) => {
  const [view, setView] = useState<AuthView>('SIGN_IN');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Onboarding specific state
  const [onboardingHospitals, setOnboardingHospitals] = useState<Hospital[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);

  // Form State
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const clearError = () => setError(null);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    clearError();

    setTimeout(() => {
      const storedPassword = localStorage.getItem(`sentinel_user_${mobile}`);
      if (storedPassword === password) {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('currentUser', mobile);
        onLogin();
      } else {
        setError('CRITICAL: INVALID CREDENTIALS');
        setIsLoading(false);
      }
    }, 1000);
  };

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('MISMATCH: PASSWORDS DO NOT MATCH');
      return;
    }

    setIsLoading(true);
    
    // Get location and fetch hospitals for onboarding
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        try {
          const hospitals = await findNearestHospitalsOSM(loc, 15000);
          setOnboardingHospitals(hospitals.slice(0, 5));
          
          // Save credentials
          localStorage.setItem(`sentinel_user_${mobile}`, password);
          localStorage.setItem('currentUser', mobile);
          
          setView('ONBOARDING');
          setIsLoading(false);
        } catch (err) {
          setError('REGISTRY ERROR: Failed to scan medical nodes');
          setIsLoading(false);
        }
      },
      (err) => {
        setError('GPS REQUIRED: Localization failed');
        setIsLoading(false);
      }
    );
  };

  const finalizeOnboarding = () => {
    if (!selectedHospital) return;
    localStorage.setItem(`sentinel_priority_node_${mobile}`, JSON.stringify(selectedHospital));
    localStorage.setItem('isLoggedIn', 'true');
    onLogin();
  };

  const triggerOtpFlow = (e: React.FormEvent) => {
    e.preventDefault();
    const userExists = localStorage.getItem(`sentinel_user_${mobile}`);
    if (!userExists) {
      setError('NOT FOUND: MOBILE NOT REGISTERED');
      return;
    }

    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setGeneratedOtp(code);
    alert(`[SIMULATED SMS]\nBLACK BOX SENTINEL\nYour verification code is: ${code}`);
    setView('OTP_VERIFY');
  };

  const verifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp === generatedOtp) {
      setView('RESET');
    } else {
      setError('INVALID: OTP VERIFICATION FAILED');
    }
  };

  const resetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem(`sentinel_user_${mobile}`, newPassword);
    setIsLoading(true);
    setTimeout(() => {
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('currentUser', mobile);
      onLogin();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-50/60 backdrop-blur-2xl flex items-center justify-center p-6 animate-in fade-in duration-700">
      <div className={`w-full ${view === 'ONBOARDING' ? 'max-w-xl' : 'max-w-md'} bg-white/70 backdrop-blur-md border border-white/50 p-10 rounded-[3rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)] flex flex-col items-center transition-all duration-500`}>
        
        {/* Logo Section */}
        <div className="mb-8 text-center">
          <div className="w-12 h-12 bg-black rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl shadow-black/10">
            <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse" />
          </div>
          <h1 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">
            BLACK BOX <span className="text-slate-400 font-normal">Sentinel</span>
          </h1>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.4em] mt-1">Autonomous Health Node</p>
        </div>

        {error && (
          <div className="w-full mb-6 p-3 bg-red-50 border border-red-200 rounded-xl text-center">
            <p className="text-[10px] font-black text-red-600 uppercase tracking-widest">{error}</p>
          </div>
        )}

        {/* View Router */}
        {view === 'SIGN_IN' && (
          <form onSubmit={handleLogin} className="w-full space-y-5 animate-in slide-in-from-bottom-2 duration-300">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">Mobile Identity</label>
              <input 
                type="tel" placeholder="+1 (555) 000-0000" required
                value={mobile} onChange={(e) => setMobile(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">Access Key</label>
              <input 
                type="password" placeholder="••••••••" required
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <button type="submit" disabled={isLoading} className="w-full bg-black text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-800 transition-all shadow-xl shadow-black/10 active:scale-95">
              {isLoading ? 'Decrypting...' : 'Authenticate Node'}
            </button>
            <div className="flex justify-between px-2 pt-2">
              <button type="button" onClick={() => setView('FORGOT')} className="text-[9px] font-bold text-slate-400 uppercase tracking-widest hover:text-blue-500 transition-colors">Forgot Key?</button>
              <button type="button" onClick={() => setView('SIGN_UP')} className="text-[9px] font-bold text-blue-500 uppercase tracking-widest hover:text-blue-700 transition-colors">Register Node</button>
            </div>
          </form>
        )}

        {view === 'SIGN_UP' && (
          <form onSubmit={handleSignup} className="w-full space-y-5 animate-in slide-in-from-right-4 duration-300">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">Registry Mobile</label>
              <input 
                type="tel" placeholder="Mobile Number" required
                value={mobile} onChange={(e) => setMobile(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">New Access Key</label>
              <input 
                type="password" placeholder="Min. 8 characters" required
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">Confirm Key</label>
              <input 
                type="password" placeholder="Repeat key" required
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <button type="submit" disabled={isLoading} className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/10 active:scale-95">
              {isLoading ? 'Scanning Environment...' : 'Initialize Protocol'}
            </button>
            <button type="button" onClick={() => setView('SIGN_IN')} className="w-full text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] text-center mt-2">Existing Node? Sign In</button>
          </form>
        )}

        {view === 'ONBOARDING' && (
          <div className="w-full space-y-6 animate-in zoom-in-95 duration-500">
            <div className="text-center space-y-2 mb-4">
              <h2 className="text-lg font-black text-slate-900 uppercase tracking-tighter italic">Primary Medical Node Setup</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Select your priority provider for standard emergencies</p>
            </div>
            
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {onboardingHospitals.map((h, i) => (
                <div 
                  key={i} 
                  onClick={() => setSelectedHospital(h)}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    selectedHospital?.name === h.name 
                    ? 'border-blue-600 bg-blue-50 shadow-md' 
                    : 'border-slate-100 hover:border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm font-black text-slate-900 uppercase tracking-tight italic">{h.name}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 truncate max-w-[200px]">{h.address}</p>
                    </div>
                    <p className="text-xs font-black text-slate-900">{((h.distance || 0) / 1000).toFixed(1)}km</p>
                  </div>
                </div>
              ))}
            </div>

            <button 
              onClick={finalizeOnboarding}
              disabled={!selectedHospital}
              className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl transition-all active:scale-95 ${
                selectedHospital 
                ? 'bg-black text-white hover:bg-slate-800' 
                : 'bg-slate-100 text-slate-300 cursor-not-allowed'
              }`}
            >
              Confirm Security Registry
            </button>
          </div>
        )}

        {view === 'FORGOT' && (
          <form onSubmit={triggerOtpFlow} className="w-full space-y-5 animate-in slide-in-from-left-4 duration-300">
            <h2 className="text-center text-sm font-black text-slate-900 uppercase tracking-widest mb-2">Key Recovery</h2>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">Linked Mobile</label>
              <input 
                type="tel" placeholder="Your mobile number" required
                value={mobile} onChange={(e) => setMobile(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <button type="submit" className="w-full bg-black text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl active:scale-95">
              Request OTP Packet
            </button>
            <button type="button" onClick={() => setView('SIGN_IN')} className="w-full text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] text-center mt-2">Abort Recovery</button>
          </form>
        )}

        {view === 'OTP_VERIFY' && (
          <form onSubmit={verifyOtp} className="w-full space-y-5 animate-in zoom-in-95 duration-300">
            <div className="text-center mb-4">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Verification Sent</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Check Simulated SMS Log</p>
            </div>
            <div className="space-y-1.5 text-center">
              <input 
                type="text" placeholder="0 0 0 0" required maxLength={4}
                value={otp} onChange={(e) => setOtp(e.target.value)}
                className="w-full text-center text-3xl font-black tracking-[0.5em] px-6 py-6 bg-slate-50 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none"
              />
            </div>
            <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl active:scale-95">
              Verify Packet
            </button>
          </form>
        )}

        {view === 'RESET' && (
          <form onSubmit={resetPassword} className="w-full space-y-5 animate-in fade-in duration-300">
            <h2 className="text-center text-sm font-black text-slate-900 uppercase tracking-widest">Re-Initialize Key</h2>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-4">New Access Key</label>
              <input 
                type="password" placeholder="New Password" required
                value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-6 py-4 bg-white/80 border border-slate-100 rounded-2xl focus:border-blue-500 outline-none transition-all font-bold text-slate-900"
              />
            </div>
            <button type="submit" className="w-full bg-black text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl active:scale-95">
              Update Registry & Enter
            </button>
          </form>
        )}

        <div className="mt-8 flex flex-col items-center space-y-3">
          <div className="flex items-center space-x-2 text-[8px] font-black text-slate-300 uppercase tracking-[0.3em]">
            <span className="w-1 h-1 bg-emerald-400 rounded-full" />
            <span>Secure Verification Hub</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthScreen;
