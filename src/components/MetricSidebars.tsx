"use client";

import React from 'react';
import { Globe, Crosshair, AlertTriangle } from 'lucide-react';

export const TargetedCountries = () => {
    const countries = [
        { name: 'Ukraine', flag: '🇺🇦', status: 'ACTIVE FRONT', color: '#FF3131' },
        { name: 'Israel', flag: '🇮🇱', status: 'MULTI-VECTOR', color: '#FF5E00' },
        { name: 'Taiwan', flag: '🇹🇼', status: 'ELEVATED', color: '#FF5E00' },
        { name: 'South Korea', flag: '🇰🇷', status: 'MONITORING', color: '#FF00D4' },
        { name: 'Saudi Arabia', flag: '🇸🇦', status: 'INCOMING', color: '#FF3131' },
    ];

    return (
        <div className="flex flex-col space-y-3 p-4 rounded-xl border border-white/20 bg-white/[0.02]">
            <h3 className="text-[10px] font-mono font-black text-white/40 tracking-[0.2em] uppercase flex items-center gap-2">
                <Crosshair className="w-3 h-3 text-neon-red" /> ACTIVE_CONFLICT_ZONES
            </h3>
            <div className="space-y-2">
                {countries.map((c, i) => (
                    <div key={i} className="flex items-center justify-between group cursor-default hover:bg-white/5 p-1.5 rounded-lg transition-colors">
                        <div className="flex items-center space-x-3">
                            <span className="text-base">{c.flag}</span>
                            <span className="text-[11px] font-bold text-white/80 group-hover:text-white tracking-tight">{c.name}</span>
                        </div>
                        <span className="text-[8px] font-mono font-black uppercase tracking-widest" style={{ color: c.color }}>
                            {c.status}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export const TargetedIndustries = () => {
    const sectors = [
        { name: 'Military Infrastructure', percentage: 92, color: '#FF3131' },
        { name: 'Power Grid / Civilian', percentage: 71, color: '#FF5E00' },
        { name: 'Supply Chain Routes', percentage: 54, color: '#FF00D4' },
    ];

    return (
        <div className="flex flex-col space-y-3 p-4 rounded-xl border border-white/20 bg-white/[0.02]">
            <h3 className="text-[10px] font-mono font-black text-white/40 tracking-[0.2em] uppercase flex items-center gap-2">
                <AlertTriangle className="w-3 h-3 text-neon-orange" /> TARGET_SECTOR_ANALYSIS
            </h3>
            <div className="space-y-4 pt-1">
                {sectors.map((s, i) => (
                    <div key={i} className="flex flex-col space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-white/70 tracking-tight">{s.name}</span>
                            <span className="text-[9px] font-mono" style={{ color: s.color }}>{s.percentage}%</span>
                        </div>
                        <div className="w-full h-[3px] bg-white/5 rounded-full overflow-hidden">
                            <div
                                className="h-full rounded-full transition-all duration-1000"
                                style={{ width: `${s.percentage}%`, backgroundColor: s.color }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export const MalwareTypes = () => {
    const attacks = [
        { name: 'Ballistic Missile', count: '24 strikes', color: '#FF3131' },
        { name: 'Drone / UAV', count: '183 confirmed', color: '#FF5E00' },
        { name: 'Artillery Barrage', count: '412 events', color: '#FF00D4' },
    ];

    return (
        <div className="flex flex-col space-y-3 p-4 rounded-xl border border-white/20 bg-white/[0.02]">
            <h3 className="text-[10px] font-mono font-black text-white/40 tracking-[0.2em] uppercase flex items-center gap-2">
                <Globe className="w-3 h-3 text-neon-cyan" /> WEAPON_CLASSIFICATION
            </h3>
            <div className="space-y-3">
                {attacks.map((a, i) => (
                    <div key={i} className="flex items-center justify-between border-b border-white/20 pb-2 last:border-0">
                        <div className="flex items-center space-x-2">
                            <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: a.color }} />
                            <span className="text-[10px] font-black uppercase tracking-tight" style={{ color: a.color }}>
                                {a.name}
                            </span>
                        </div>
                        <span className="text-[9px] font-mono text-white/40">{a.count}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};
