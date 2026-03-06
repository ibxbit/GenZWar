import { ConflictEvent, DashboardStats } from '../types';

export const generateMockEvents = (count: number): ConflictEvent[] => {
    const types: ConflictEvent['type'][] = ['explosion', 'airstrike', 'heat', 'news'];
    const sources = ['ACLED', 'NASA_FIRMS', 'REUTERS', 'LOCAL_INTEL', 'SENTINEL_2'];
    const regions = ['Ukraine', 'Middle East', 'East Africa', 'South Asia', 'Myanmar'];

    return Array.from({ length: count }).map((_, i) => ({
        id: `evt-${i}-${Math.random().toString(36).substr(2, 9)}`,
        type: types[Math.floor(Math.random() * types.length)],
        latitude: (Math.random() * 60) - 10,
        longitude: (Math.random() * 120) - 20,
        source: sources[Math.floor(Math.random() * sources.length)],
        confidence: Math.floor(Math.random() * 40) + 60,
        description: `Automated detection of kinetic activity in the ${regions[Math.floor(Math.random() * regions.length)]} sector. High thermal signature detected.`,
        timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
        location_name: `${regions[Math.floor(Math.random() * regions.length)]} Sector ${String.fromCharCode(65 + Math.floor(Math.random() * 26))}-${Math.floor(Math.random() * 100)}`
    })).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
};

export const mockStats: DashboardStats = {
    totalEvents24h: 1242,
    activeZones: 14,
    mostAffectedRegion: 'EASTERN_EUROPE_TRANSIT',
    lastUpdate: new Date().toISOString()
};
