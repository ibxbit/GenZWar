"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { X, ShieldAlert, Zap, Globe, Info } from 'lucide-react';
import { ConflictEvent } from '@/types';

interface Props {
    event: ConflictEvent;
    onClose: () => void;
}

export default function EventDetailModal({ event, onClose }: Props) {
    return (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
            <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="w-full max-w-lg glass-panel p-8 rounded-3xl border border-white/20 shadow-[0_0_100px_rgba(255,49,49,0.15)] relative overflow-hidden"
            >
                {/* Scanline effect inside modal */}
                <div className="absolute inset-0 pointer-events-none opacity-5 animate-scanline bg-linear-to-b from-transparent via-white to-transparent h-1" />

                <button
                    onClick={onClose}
                    className="absolute top-6 right-6 text-white/20 hover:text-white transition-colors"
                >
                    <X className="w-6 h-6" />
                </button>

                <div className="flex items-start space-x-6">
                    <div className={`p-4 ${event.fatalities ? 'bg-red-500/20 border-red-500/50' : 'bg-neon-red/10 border-neon-red/30'} border rounded-2xl`}>
                        {event.fatalities ? <ShieldAlert className="w-10 h-10 text-red-500 animate-pulse" /> :
                            event.type === 'explosion' ? <ShieldAlert className="w-8 h-8 text-neon-red" /> :
                                event.type === 'heat' ? <Zap className="w-8 h-8 text-neon-orange" /> :
                                    <Globe className="w-8 h-8 text-neon-cyan" />}
                    </div>

                    <div className="space-y-4 flex-1">
                        <div>
                            <h2 className="text-2xl font-black text-white uppercase tracking-tighter italic">
                                {event.fatalities ? 'LETHAL_STRIKE_CONFIRMED' : `${event.type}_SIGNAL_DETECTED`}
                            </h2>
                            <p className="text-xs font-mono text-white/40 tracking-widest mt-1 uppercase">
                                THEATER: {event.location_name}
                            </p>
                        </div>

                        <div className="p-5 bg-black border border-white/20 rounded-xl shadow-inner">
                            <p className="text-[13px] text-white/90 leading-relaxed font-bold italic">
                                {event.description}
                            </p>
                        </div>

                        {/* BATTLE_DAMAGE_ASSESSMENT */}
                        <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-xl">
                            <p className="text-[9px] font-mono font-bold text-red-500/60 uppercase tracking-[0.3em] mb-3">BATTLE_DAMAGE_ASSESSMENT</p>
                            <div className="grid grid-cols-2 gap-6">
                                <MetaItem label="CASUALTIES" value={event.fatalities ? `${event.fatalities} FATALITIES` : 'ZERO_CONFIRMED'} highlight={!!event.fatalities} />
                                <MetaItem label="OBJECTIVE" value={event.target_hit || 'INFRASTRUCTURE'} highlight />
                                <MetaItem label="SOURCE" value={event.source} />
                                <MetaItem label="RELIABILITY" value={`${(event.reliability || 'low').toUpperCase()} (${event.sourceScore ?? 0})`} />
                                <MetaItem label="TARGET_COORDS" value={`${event.latitude.toFixed(3)}, ${event.longitude.toFixed(3)}`} />
                            </div>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

const MetaItem = ({ label, value, highlight = false }: { label: string, value: string, highlight?: boolean }) => (
    <div className="flex flex-col space-y-1">
        <span className="text-[9px] font-mono text-white/20 tracking-widest uppercase">{label}</span>
        <span className={`text-[11px] font-bold font-mono tracking-tighter ${highlight ? 'text-neon-red' : 'text-white/60'}`}>
            {value}
        </span>
    </div>
);
