export type EventType = 'explosion' | 'airstrike' | 'heat' | 'news' | 'other';

export interface ConflictEvent {
    id: string;
    type: EventType;
    latitude: number;
    longitude: number;
    origin_latitude?: number;
    origin_longitude?: number;
    source: string;
    sourceScore?: number;
    reliability?: 'high' | 'medium' | 'low';
    confidence: number;
    description: string;
    summary?: string; // High-level tactical digest
    fatalities?: number;
    target_hit?: string; // Specific infrastructure or asset
    timestamp: string;
    location_name?: string;
}

export interface DashboardStats {
    totalEvents24h: number;
    activeZones: number;
    mostAffectedRegion: string;
    lastUpdate: string;
}
