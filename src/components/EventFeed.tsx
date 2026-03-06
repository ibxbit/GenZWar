"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { Cpu, Info } from 'lucide-react';
import { ConflictEvent } from '@/types';

// War-themed label maps
const TYPE_LABELS: Record<string, string> = {
    explosion: 'KINETIC_EVENT',
    airstrike: 'KE_STRIKE',
    heat: 'THERMAL_SIG',
    news: 'FIELD_REPORT',
    other: 'SIGNAL_INTEL',
};

const SOURCE_LABELS: Record<string, string> = {
    USGS_SEISMIC: 'SEISMIC_DETECTION',
    GDELT_INTEL: 'OSINT_WORLD_NEWS',
    NASA_FIRMS_VIIRS: 'SAT_THERMAL_ARRAY',
    UN_RELIEFWEB: 'UN_HUMANITARIAN',
    ACLED: 'ACLED_OSINT',
};

interface EventFeedProps {
    events: ConflictEvent[];
    onEventClick: (event: ConflictEvent) => void;
}

const EventFeed: React.FC<EventFeedProps> = ({ events, onEventClick }) => {
    return (
        <div className="flex flex-col h-full overflow-y-auto custom-scrollbar pr-1 space-y-2">
            {events.map((event, index) => (
                <EventCard
                    key={event.id}
                    event={event}
                    index={index}
                    onClick={() => onEventClick(event)}
                />
            ))}

            {events.length === 0 && (
                <div className="flex flex-col items-center justify-center py-20 opacity-20">
                    <Cpu className="w-8 h-8 mb-2 animate-pulse" />
                    <p className="text-[10px] font-mono tracking-widest uppercase">Scanning Intel Grid...</p>
                </div>
            )}
        </div>
    );
};

const EventCard = ({ event, index, onClick }: { event: ConflictEvent; index: number; onClick: () => void }) => {
    const isKinetic = event.type === 'explosion' || event.type === 'airstrike';
    const isField = event.type === 'news';
    const hasFatalities = (event.fatalities || 0) > 0;

    const color = isKinetic ? '#FF3131' : isField ? '#FF5E00' : '#FF00D4';
    const borderCls = hasFatalities ? 'border-red-500/80 shadow-[0_0_15px_rgba(255,49,49,0.2)]' : (isKinetic ? 'border-red-500/40' : isField ? 'border-orange-500/40' : 'border-fuchsia-500/40');
    const bgCls = hasFatalities ? 'bg-red-500/10' : (isKinetic ? 'bg-red-500/5' : isField ? 'bg-orange-500/5' : 'bg-fuchsia-500/5');

    const reliability = event.reliability || 'low';
    const reliabilityColor = reliability === 'high'
        ? 'text-green-400 border-green-500/40 bg-green-500/10'
        : reliability === 'medium'
            ? 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10'
            : 'text-red-400 border-red-500/40 bg-red-500/10';

    return (
        <motion.div
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(index * 0.02, 0.5) }}
            onClick={onClick}
            className={`group flex flex-col p-4 rounded-xl border-2 ${borderCls} ${bgCls} hover:bg-white/5 transition-all cursor-pointer overflow-hidden mb-1`}
        >
            <div className="flex items-start justify-between mb-1.5">
                <div className="flex items-center space-x-2">
                    <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: color }} />
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color }}>
                        {TYPE_LABELS[event.type] ?? event.type} // {SOURCE_LABELS[event.source] ?? event.source}
                    </span>
                </div>
                {hasFatalities && (
                    <span className="text-[10px] font-black text-red-500 animate-pulse flex items-center bg-red-500/10 px-1.5 rounded">
                        💀 {event.fatalities} DEAD
                    </span>
                )}
            </div>

            <h4 className="text-[12px] font-black text-white uppercase tracking-tighter leading-tight italic truncate">
                {event.target_hit ? `TARGET [${event.target_hit}]` : (event.location_name || 'UNKNOWN_SECTOR')}
            </h4>

            <p className="text-[10px] text-white/60 mt-2 line-clamp-2 leading-relaxed font-medium">
                {event.description}
            </p>

            <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/20">
                <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-1">
                        <span className="text-[8px] font-mono text-white/20 tracking-tighter uppercase font-bold">Conf:</span>
                        <span className="text-[9px] font-mono font-bold text-white/40">{event.confidence}%</span>
                    </div>
                    <span className={`text-[8px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border ${reliabilityColor}`}>
                        {reliability}_REL ({event.sourceScore ?? 0})
                    </span>
                    <span className="text-[8px] font-mono text-white/20">
                        {(() => {
                            try {
                                const d = new Date(event.timestamp);
                                return !isNaN(d.getTime()) ? formatDistanceToNow(d, { addSuffix: true }) : 'recent';
                            } catch {
                                return 'recent';
                            }
                        })()}
                    </span>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <Info size={12} className="text-white/40" />
                </div>
            </div>
        </motion.div>
    );
};

export default EventFeed;
