import { ConflictEvent } from '../types';

export interface IntelStatus {
    acled?: 'fulfilled' | 'rejected';
    gdelt?: 'fulfilled' | 'rejected';
    googleNews?: 'fulfilled' | 'rejected';
}

export interface IntelResponse {
    events: ConflictEvent[];
    status?: IntelStatus;
}

export async function getRealTimeIntelligence(): Promise<IntelResponse> {
    try {
        const res = await fetch('/api/intel', {
            // Aggressive cache revalidation handled server-side
            cache: 'no-store'
        });

        if (!res.ok) {
            console.error('Intel Gateway returned error status:', res.status);
            return { events: [] };
        }

        const data = await res.json();
        return {
            events: Array.isArray(data.events) ? data.events : [],
            status: data.status
        };
    } catch (err) {
        console.error('Intel synchronization failed:', err);
        return { events: [] };
    }
}

// RE EXPORTS for backward compat with components
export async function fetchFirmsData(): Promise<ConflictEvent[]> {
    const result = await getRealTimeIntelligence();
    return result.events;
}

export async function fetchNewsData(): Promise<ConflictEvent[]> {
    const result = await getRealTimeIntelligence();
    return result.events;
}

export async function fetchSeismicData(): Promise<ConflictEvent[]> {
    const result = await getRealTimeIntelligence();
    return result.events;
}

export async function fetchACLEDData(): Promise<ConflictEvent[]> {
    const result = await getRealTimeIntelligence();
    return result.events;
}
