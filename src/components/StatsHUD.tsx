"use client";

import React from 'react';
import { Shield, Radio } from 'lucide-react';
import { DashboardStats } from '@/types';

interface Props {
    stats: DashboardStats;
}

const StatsHUD: React.FC<Props> = ({ stats }) => {
    return (
        <div className="w-full flex items-center justify-between px-8 py-5 bg-black/80 backdrop-blur-xl border-b border-white/20 pointer-events-none select-none">
            {/* LEFT: BRANDING */}
            <div className="flex flex-col space-y-0.5">
                <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 bg-neon-red/20 border border-neon-red/40 rounded flex items-center justify-center">
                        <Shield className="w-4 h-4 text-neon-red" />
                    </div>
                    <h1 className="text-xl font-black text-white tracking-tighter italic">WARWAVE</h1>
                </div>
                <p className="text-[9px] font-mono text-white/25 tracking-[0.35em] uppercase">GLOBAL_CONFLICT_MONITOR.v4.2</p>
            </div>

            {/* CENTER: MASSIVE COUNTER */}
            <div className="flex flex-col items-center">
                <p className="text-[10px] font-mono font-bold text-white/40 tracking-[0.5em] uppercase mb-1">Live Conflict Map</p>
                <div className="text-5xl font-black text-white tracking-tighter tabular-nums drop-shadow-[0_0_20px_rgba(255,49,49,0.4)]">
                    {stats.totalEvents24h.toLocaleString()}
                </div>
                <div className="flex items-center space-x-2 mt-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-neon-red animate-pulse" />
                    <span className="text-[11px] font-mono font-black text-neon-red tracking-widest uppercase">Conflict Events This Day</span>
                </div>
            </div>

            {/* RIGHT: STATUS */}
            <div className="flex flex-col items-end space-y-3">
                <div className="flex flex-col items-end">
                    <span className="text-[9px] font-mono text-white/25 tracking-widest uppercase">HOTTEST_ZONE</span>
                    <span className="text-sm font-black text-white tracking-tighter uppercase italic">{stats.mostAffectedRegion}</span>
                </div>
                <div className="flex items-center space-x-3 bg-white/5 px-4 py-2 rounded-xl border border-white/5 pointer-events-auto">
                    <button className="flex items-center space-x-2 bg-neon-red/10 border border-neon-red/40 px-3 py-1 rounded-lg hover:bg-neon-red/20 transition-colors cursor-pointer">
                        <Radio className="w-3 h-3 text-neon-red animate-pulse" />
                        <span className="text-[10px] font-bold text-white tracking-widest uppercase">LIVE</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StatsHUD;
