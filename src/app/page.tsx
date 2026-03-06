"use client";

import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import WarMap from '@/components/Map';
import StatsHUD from '@/components/StatsHUD';
import EventFeed from '@/components/EventFeed';
import EventDetailModal from '@/components/EventDetailModal';
import { ActivityChart } from '@/components/ActivityChart';
import { TargetedCountries, TargetedIndustries, MalwareTypes } from '@/components/MetricSidebars';
import { ConflictEvent, DashboardStats } from '@/types';
import { getRealTimeIntelligence } from '@/lib/dataFetcher';

export default function Home() {
  const [events, setEvents] = useState<ConflictEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<ConflictEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedStatus, setFeedStatus] = useState({
    acled: 'SYNCHRONIZING',
    gdelt: 'SYNCHRONIZING',
    googleNews: 'SYNCHRONIZING'
  });
  const [stats, setStats] = useState<DashboardStats>({
    totalEvents24h: 0,
    activeZones: 0,
    mostAffectedRegion: '---',
    lastUpdate: new Date().toISOString()
  });

  const refresh = async () => {
    try {
      const intel = await getRealTimeIntelligence();
      const data = intel.events;
      setEvents(data);

      if (intel.status) {
        setFeedStatus({
          acled: intel.status.acled === 'fulfilled' ? 'ACTIVE' : 'DEGRADED',
          gdelt: intel.status.gdelt === 'fulfilled' ? 'ACTIVE' : 'DEGRADED',
          googleNews: intel.status.googleNews === 'fulfilled' ? 'ACTIVE' : 'DEGRADED',
        });
      }

      // Calculate real-time metrics
      const eventCount = data.length;
      const zoneCount = new Set(data.map(e => e.location_name)).size;

      // Determine hottest zone by frequency
      const counts: Record<string, number> = {};
      data.forEach(e => {
        const region = e.location_name?.split(',').pop()?.trim() || 'GLOBAL';
        counts[region] = (counts[region] || 0) + 1;
      });
      const hottest = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'NEUTRAL';

      setStats({
        totalEvents24h: eventCount,
        activeZones: zoneCount,
        mostAffectedRegion: hottest.toUpperCase().replace(/ /g, '_'),
        lastUpdate: new Date().toISOString()
      });
    } catch (err) {
      console.error('Intel synchronization failed:', err);
    }
  };

  useEffect(() => {
    refresh().finally(() => setLoading(false));
    const interval = setInterval(refresh, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen bg-black flex flex-col items-center justify-center space-y-6">
        <div className="w-16 h-16 border-2 border-red-500/20 border-t-red-500 rounded-full animate-spin" />
        <div className="flex flex-col items-center space-y-2">
          <p className="text-red-500 font-mono text-xs tracking-[0.3em] animate-pulse uppercase">
            Initialising_Global_Intel_Grid
          </p>
          <div className="w-48 h-0.5 bg-white/5 rounded-full overflow-hidden">
            <div className="h-full w-1/2 bg-red-500 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const feeds = [
    {
      name: 'ACLED_OSINT_GATEWAY',
      status: feedStatus.acled,
      color: feedStatus.acled === 'ACTIVE' ? 'text-green-500' : feedStatus.acled === 'DEGRADED' ? 'text-red-500' : 'text-blue-500'
    },
    {
      name: 'GDELT_REALTIME_NEWS',
      status: feedStatus.gdelt,
      color: feedStatus.gdelt === 'ACTIVE' ? 'text-green-500' : feedStatus.gdelt === 'DEGRADED' ? 'text-red-500' : 'text-blue-500'
    },
    {
      name: 'GOOGLE_NEWS_RSS',
      status: feedStatus.googleNews,
      color: feedStatus.googleNews === 'ACTIVE' ? 'text-green-500' : feedStatus.googleNews === 'DEGRADED' ? 'text-red-500' : 'text-blue-500'
    },
  ];

  return (
    <main className="scanlines h-screen w-screen bg-black overflow-hidden flex flex-col font-sans">

      {/* ── TOP HUD ── fixed height so sidebars start below it */}
      <div className="flex-none z-50">
        <StatsHUD stats={stats} />
      </div>

      {/* ── BODY: 3-column layout, fills remaining height ── */}
      <div className="flex-1 grid grid-cols-[240px_minmax(0,1fr)_200px] 2xl:grid-cols-[280px_minmax(0,1fr)_240px] overflow-hidden min-h-0">

        {/* ── LEFT SIDEBAR ── */}
        <div
          className="flex flex-col bg-black/80 backdrop-blur-xl border-r border-white/20 overflow-hidden"
          style={{ minHeight: 0 }}
        >
          {/* Chart — fixed height */}
          <div className="flex-none p-4 pb-0">
            <ActivityChart />
          </div>

          {/* Event feed — scrollable, fills rest */}
          <div className="flex-1 flex flex-col overflow-hidden p-4 pt-3 min-h-0 border-t border-white/20 mt-4">
            <p className="flex-none text-[9px] font-mono font-bold text-white/30 uppercase tracking-[0.2em] mb-2">
              Live_Attack_Stream
            </p>
            <div className="flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
              <EventFeed events={events} onEventClick={setSelectedEvent} />
            </div>
          </div>
        </div>

        {/* ── CENTER MAP ── */}
        <div className="relative min-w-0 flex items-stretch justify-center">
          <div className="w-full h-full max-w-300">
            <WarMap events={events} onEventClick={setSelectedEvent} />
          </div>
        </div>

        {/* ── RIGHT SIDEBAR ── */}
        <div
          className="flex flex-col bg-black/80 backdrop-blur-xl border-l border-white/20 overflow-y-auto"
          style={{ minHeight: 0 }}
        >
          <div className="p-4 space-y-6">

            {/* System Status Panel */}
            <div className="bg-white/5 border border-white/20 rounded-lg p-3 space-y-2">
              <p className="text-[8px] font-mono font-bold text-white/20 uppercase tracking-[0.2em]">INTELLIGENCE_FEEDS</p>
              {feeds.map(f => (
                <div key={f.name} className="flex items-center justify-between">
                  <span className="text-[9px] font-mono text-white/60">{f.name}</span>
                  <span className={`text-[8px] font-bold ${f.color} tracking-tighter`}>{f.status}</span>
                </div>
              ))}
            </div>

            <TargetedCountries />
            <TargetedIndustries />
            <MalwareTypes />
            <p className="text-[8px] font-mono text-white/15 text-center tracking-[0.4em] uppercase pt-4">
              WarWave_OSINT_v4.2
            </p>
          </div>
        </div>
      </div>

      {/* ── EVENT DETAIL MODAL ── */}
      <AnimatePresence>
        {selectedEvent && (
          <EventDetailModal
            event={selectedEvent}
            onClose={() => setSelectedEvent(null)}
          />
        )}
      </AnimatePresence>

      {/* scanline effect */}
      <div className="fixed inset-0 pointer-events-none z-100 opacity-[0.025] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,255,255,0.03)_2px,rgba(255,255,255,0.03)_4px)]" />
    </main>
  );
}
