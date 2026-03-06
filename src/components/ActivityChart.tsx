"use client";

import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const data = [
    { name: '00:00', val: 320 },
    { name: '04:00', val: 580 },
    { name: '08:00', val: 410 },
    { name: '12:00', val: 820 },
    { name: '16:00', val: 600 },
    { name: '20:00', val: 910 },
    { name: '23:59', val: 1140 },
];

export const ActivityChart = () => {
    return (
        <div className="w-full glass-card rounded-xl p-4 border border-white/40 overflow-hidden">
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-[9px] font-mono font-bold text-white/40 uppercase tracking-[0.2em]">RECENT_DAILY_STRIKES</h3>
                <span className="text-[9px] font-mono text-neon-red animate-pulse uppercase tracking-widest">● Live</span>
            </div>
            <div className="h-24">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data} margin={{ top: 0, right: 0, left: -40, bottom: 0 }}>
                        <defs>
                            <linearGradient id="strikeGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#FF3131" stopOpacity={0.4} />
                                <stop offset="95%" stopColor="#FF3131" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <XAxis dataKey="name" hide />
                        <YAxis hide />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#000000', border: '1px solid rgba(255,255,255,0.2)', fontSize: '10px', borderRadius: '8px' }}
                            itemStyle={{ color: '#FF3131' }}
                            labelStyle={{ color: 'rgba(255,255,255,0.4)' }}
                        />
                        <Area
                            type="monotone"
                            dataKey="val"
                            stroke="#FF3131"
                            fillOpacity={1}
                            fill="url(#strikeGrad)"
                            strokeWidth={2}
                            animationDuration={1500}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};
