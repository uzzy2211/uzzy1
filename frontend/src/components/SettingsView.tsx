import React from 'react';
import { Radio, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { User } from '../types';

interface SettingsViewProps {
  user: User;
  liveMode: boolean;
  onToggleLive: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  liveMode,
  onToggleLive,
  onLogout,
}) => {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Settings & Profile</h2>
        <p className="text-sm text-[#A3A5A8]">Manage your workspace, live stream, and session</p>
      </div>

      <div className="white-panel p-6 space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl navy-gradient-card flex items-center justify-center text-lg font-bold text-white">
            <UserIcon className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#060A1C]">{user.full_name}</h3>
            <p className="text-sm text-[#3D4254]">{user.email}</p>
            <p className="text-xs text-[#265196] font-semibold mt-0.5">{user.business_name}</p>
          </div>
        </div>
      </div>

      <div className="glass-surface rounded-3xl p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Radio className={`w-5 h-5 ${liveMode ? 'text-emerald-400 animate-pulse' : 'text-[#A3A5A8]'}`} />
          <div>
            <div className="text-sm font-semibold text-white">WebSocket Live Transaction Stream</div>
            <div className="text-xs text-[#A3A5A8]">
              Receive real-time simulated transactions from /ws/transactions
            </div>
          </div>
        </div>
        <button
          onClick={onToggleLive}
          className={`px-4 py-2 rounded-2xl text-xs font-semibold transition ${
            liveMode ? 'bg-emerald-500 text-white' : 'bg-white/10 text-white hover:bg-white/20'
          }`}
        >
          {liveMode ? 'Enabled' : 'Disabled'}
        </button>
      </div>

      <div className="glass-surface rounded-3xl p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-sky-300" />
          <div>
            <div className="text-sm font-semibold text-white">Session & Security</div>
            <div className="text-xs text-[#A3A5A8]">JWT-authenticated FastAPI session</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="px-4 py-2 rounded-2xl bg-rose-500/20 text-rose-200 hover:bg-rose-500/30 text-xs font-semibold flex items-center gap-2 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};
