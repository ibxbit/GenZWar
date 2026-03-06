"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ComposableMap, Geographies, Geography, Marker } from 'react-simple-maps';
import { geoNaturalEarth1, GeoProjection } from 'd3-geo';
import { ConflictEvent } from '@/types';

const GEO_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

// The ComposableMap internal SVG viewport
const MAP_W = 800;
const MAP_H = 450;

// Match react-simple-maps' internal projection exactly
const PROJ: GeoProjection = geoNaturalEarth1()
    .scale(153)
    .translate([MAP_W / 2, MAP_H / 2]);

function geo2svg(lon: number, lat: number): [number, number] {
    const p = PROJ([lon, lat]);
    return p ? [p[0], p[1]] : [0, 0];
}

// CONFLICT CORRIDORS (current theater)
const CORRIDORS = [
    { id: 'ir-il', from: [53.7, 32.4], to: [34.8, 31.5], label: 'Iran → Israel', color: '#FF3131', type: 'Ballistic Missile' },
    { id: 'il-ir', from: [34.8, 31.5], to: [53.7, 32.4], label: 'Israel → Iran', color: '#FF5E00', type: 'Airstrike' },
    { id: 'ir-uae', from: [53.7, 32.4], to: [54.4, 24.5], label: 'Iran → UAE', color: '#FF3131', type: 'Drone Strike' },
    { id: 'us-il', from: [-40.0, 36.0], to: [34.8, 31.5], label: 'USA → Israel', color: '#00D1FF', type: 'Military Aid' },
    { id: 'us-ir', from: [-40.0, 36.0], to: [53.7, 32.4], label: 'USA → Iran', color: '#FF00D4', type: 'Strike' },
    { id: 'ye-il', from: [45.0, 15.5], to: [34.8, 31.5], label: 'Yemen → Israel', color: '#FF3131', type: 'Cruise Missile' },
    { id: 'ye-uae', from: [45.0, 15.5], to: [54.4, 24.5], label: 'Yemen → UAE', color: '#FF5E00', type: 'Ballistic' },
    { id: 'ru-ua', from: [37.6, 55.7], to: [30.5, 50.4], label: 'Russia → Ukraine', color: '#FF3131', type: 'Missile' },
    { id: 'ua-ru', from: [30.5, 50.4], to: [37.6, 55.7], label: 'Ukraine → Russia', color: '#FF5E00', type: 'Drone Strike' },
    { id: 'cn-tw', from: [116.4, 39.9], to: [121.5, 25.0], label: 'China → Taiwan', color: '#FF3131', type: 'Naval' },
    { id: 'nk-sk', from: [125.8, 39.0], to: [127.0, 37.6], label: 'N.Korea → S.Korea', color: '#FF00D4', type: 'ICBM Test' },
];

interface ArcState {
    id: string;
    svg_from: [number, number];
    svg_to: [number, number];
    svg_ctrl: [number, number];
    color: string;
    label: string;
    t: number;
    speed: number;
}

// Quadratic bezier: P(t) for control point lifted above midpoint
function ctrlPoint(a: [number, number], b: [number, number]): [number, number] {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.sqrt(dx * dx + dy * dy);
    const lift = Math.min(dist * 0.35, 70);
    return [mx, my - lift]; // Simply lift straight up in SVG space
}

function bezierAt(p0: [number, number], p1: [number, number], p2: [number, number], t: number): [number, number] {
    const m = 1 - t;
    return [
        m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0],
        m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1],
    ];
}

interface MapProps {
    events: ConflictEvent[];
    onEventClick: (event: ConflictEvent) => void;
}

export default function WarMap({ events, onEventClick }: MapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const arcsRef = useRef<ArcState[]>([]);
    const rafRef = useRef<number | null>(null);
    const [tooltip, setTooltip] = useState<{ name: string } | null>(null);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

    // Build arcs
    useEffect(() => {
        arcsRef.current = CORRIDORS.map(c => {
            const sf = geo2svg(c.from[0], c.from[1]);
            const st = geo2svg(c.to[0], c.to[1]);
            return {
                id: c.id,
                svg_from: sf,
                svg_to: st,
                svg_ctrl: ctrlPoint(sf, st),
                color: c.color,
                label: c.label,
                t: Math.random(),
                speed: 0.004 + Math.random() * 0.004,
            };
        });
    }, []);

    // Add live event arcs whenever events change
    useEffect(() => {
        const evtArcs: ArcState[] = events
            .filter(e => e.origin_latitude != null && e.origin_longitude != null)
            .slice(0, 12)
            .map(e => {
                const sf = geo2svg(e.origin_longitude!, e.origin_latitude!);
                const st = geo2svg(e.longitude, e.latitude);
                return {
                    id: `e-${e.id}`,
                    svg_from: sf, svg_to: st,
                    svg_ctrl: ctrlPoint(sf, st),
                    color: e.type === 'explosion' ? '#FF3131' : '#FF5E00',
                    label: e.location_name || '',
                    t: Math.random(),
                    speed: 0.005 + Math.random() * 0.005,
                };
            });

        // Keep static arcs, replace event arcs
        const statics = arcsRef.current.filter(a => !a.id.startsWith('e-'));
        arcsRef.current = [...statics, ...evtArcs];
    }, [events]);

    // Draw loop on canvas
    useEffect(() => {
        const draw = () => {
            const canvas = canvasRef.current;
            const container = containerRef.current;
            if (!canvas || !container) { rafRef.current = requestAnimationFrame(draw); return; }

            const cw = container.clientWidth;
            const ch = container.clientHeight;
            if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw;
                canvas.height = ch;
            }

            const ctx = canvas.getContext('2d')!;
            ctx.clearRect(0, 0, cw, ch);

            // Scale factor: SVG coords → canvas px
            const sx = cw / MAP_W;
            const sy = ch / MAP_H;

            arcsRef.current = arcsRef.current.map(arc => ({
                ...arc,
                t: arc.t >= 1 ? 0 : arc.t + arc.speed,
            }));

            for (const arc of arcsRef.current) {
                const { svg_from: f, svg_to: to, svg_ctrl: c, color, t } = arc;

                // Scale all points to canvas pixel space
                const F: [number, number] = [f[0] * sx, f[1] * sy];
                const T: [number, number] = [to[0] * sx, to[1] * sy];
                const C: [number, number] = [c[0] * sx, c[1] * sy];

                const head = bezierAt(F, C, T, t);
                const tail = bezierAt(F, C, T, Math.max(0, t - 0.13));

                // Full dim trail
                ctx.beginPath();
                ctx.moveTo(F[0], F[1]);
                ctx.quadraticCurveTo(C[0], C[1], T[0], T[1]);
                ctx.strokeStyle = color;
                ctx.lineWidth = 0.7;
                ctx.globalAlpha = 0.2;
                ctx.stroke();

                // Moving streak
                ctx.beginPath();
                ctx.moveTo(tail[0], tail[1]);
                ctx.lineTo(head[0], head[1]);
                ctx.strokeStyle = color;
                ctx.lineWidth = 2.5;
                ctx.lineCap = 'round';
                ctx.globalAlpha = 0.95;
                ctx.stroke();

                // Glow around head
                const grad = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 8);
                grad.addColorStop(0, color + 'FF');
                grad.addColorStop(1, color + '00');
                ctx.beginPath();
                ctx.arc(head[0], head[1], 8, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.globalAlpha = 0.5;
                ctx.fill();

                // Bright core
                ctx.beginPath();
                ctx.arc(head[0], head[1], 3, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.globalAlpha = 1;
                ctx.fill();

                ctx.beginPath();
                ctx.arc(head[0], head[1], 1.2, 0, Math.PI * 2);
                ctx.fillStyle = 'white';
                ctx.globalAlpha = 0.9;
                ctx.fill();

                // Target ring (pulsing impact zone)
                ctx.beginPath();
                ctx.arc(T[0], T[1], 6, 0, Math.PI * 2);
                ctx.strokeStyle = color;
                ctx.lineWidth = 1;
                ctx.globalAlpha = 0.4;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(T[0], T[1], 2.5, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.globalAlpha = 0.8;
                ctx.fill();

                ctx.globalAlpha = 1;
            }

            rafRef.current = requestAnimationFrame(draw);
        };

        rafRef.current = requestAnimationFrame(draw);
        return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    }, []);

    // Country click tooltip
    const handleCountryClick = useCallback((geo: any, evt: React.MouseEvent) => {
        const name = geo.properties?.name || 'Unknown';
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
            setTooltipPos({ x: evt.clientX - rect.left, y: evt.clientY - rect.top });
            setTooltip({ name });
            setTimeout(() => setTooltip(null), 2800);
        }
    }, []);

    return (
        <div ref={containerRef} className="relative w-full h-full bg-black overflow-hidden">

            {/* SVG World Map */}
            <ComposableMap
                width={MAP_W}
                height={MAP_H}
                projection="geoNaturalEarth1"
                projectionConfig={{ scale: 153 }}
                style={{ width: '100%', height: '100%', display: 'block' }}
            >
                <Geographies geography={GEO_URL}>
                    {({ geographies }) =>
                        geographies.map(geo => (
                            <Geography
                                key={geo.rsmKey}
                                geography={geo}
                                onClick={(e: any) => handleCountryClick(geo, e)}
                                fill="#0A1520"
                                stroke="#1a2535"
                                strokeWidth={0.5}
                                style={{
                                    default: { outline: 'none', cursor: 'pointer' },
                                    hover: { fill: '#112233', outline: 'none', cursor: 'pointer' },
                                    pressed: { fill: '#1a2a40', outline: 'none' },
                                }}
                            />
                        ))
                    }
                </Geographies>

                {/* Live event markers */}
                {events.slice(0, 60).map(e => {
                    const col = e.type === 'explosion' ? '#FF3131' : '#FF5E00';
                    return (
                        <Marker key={e.id} coordinates={[e.longitude, e.latitude]} onClick={() => onEventClick(e)}>
                            <circle r={3.5} fill={col} opacity={0.9} style={{ cursor: 'pointer' }} />
                            <circle r={7} fill={col} opacity={0.12} style={{ cursor: 'pointer' }} />
                        </Marker>
                    );
                })}
            </ComposableMap>

            {/* Canvas arc overlay (absolutely over the SVG) */}
            <canvas
                ref={canvasRef}
                className="absolute inset-0 pointer-events-none"
                style={{ width: '100%', height: '100%' }}
            />

            {/* Country tooltip */}
            {tooltip && (
                <div
                    className="absolute z-50 px-3 py-1.5 bg-[#050A14]/90 border border-neon-red/40 rounded-lg pointer-events-none"
                    style={{ left: tooltipPos.x + 8, top: tooltipPos.y - 36 }}
                >
                    <span className="text-[11px] font-mono font-bold text-white tracking-wider">{tooltip.name}</span>
                </div>
            )}

            {/* Live corridor list */}
            <div className="absolute bottom-16 left-4 flex flex-col space-y-1.5 pointer-events-none">
                {CORRIDORS.slice(0, 5).map(c => (
                    <div key={c.id} className="flex items-center space-x-2">
                        <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: c.color }} />
                        <span className="text-[9px] font-mono text-white/40 uppercase tracking-wider">
                            {c.label.replace(' → ', ' -> ').toUpperCase()} - {c.type.toUpperCase()}
                        </span>
                    </div>
                ))}
            </div>

            {/* Legend */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center space-x-6 px-6 py-2 bg-black/60 backdrop-blur-sm border border-white/10 rounded-full pointer-events-none">
                <LegendDot color="#FF3131" label="Missile / Strike" />
                <LegendDot color="#FF5E00" label="Drone / Ballistic" />
                <LegendDot color="#FF00D4" label="ICBM / Test" />
                <LegendDot color="#00D1FF" label="Allied Support" />
            </div>
        </div>
    );
}

const LegendDot = ({ color, label }: { color: string; label: string }) => (
    <div className="flex items-center space-x-2">
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }} />
        <span className="text-[9px] font-mono font-bold text-white/50 tracking-widest uppercase">{label}</span>
    </div>
);
