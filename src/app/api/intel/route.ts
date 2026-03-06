import { NextResponse } from 'next/server';
import { ConflictEvent } from '@/types';

// CONFIGURATION
const BROWSER_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': 'https://acleddata.com/',
    'Origin': 'https://acleddata.com'
};

const ACLED_BACKOFF_MS = 60 * 60 * 1000;
let acledFailCount = 0;
let acledBlockedUntil = 0;
const INTEL_CACHE_TTL_MS = 30_000;
let intelCache: { expiresAt: number; payload: any } | null = null;
let intelInFlight: Promise<any> | null = null;

const SOURCE_PRIORITY: Record<string, number> = {
    ACLED_LIVE: 100,
    ACLED: 100,
    GDELT_WORLD_NEWS: 75,
    GOOGLE_NEWS: 60,
    LOCAL_INTEL_FALLBACK: 10,
};

// UTILITIES


//  Enhanced fetch with timeout to prevent hanging requests.

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeout = 25000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        throw error;
    }
}

function normalizeEvent(event: ConflictEvent): ConflictEvent {
    const sourceScore = getSourcePriority(event.source);
    const reliability: 'high' | 'medium' | 'low' = sourceScore >= 85
        ? 'high'
        : sourceScore >= 55
            ? 'medium'
            : 'low';

    return {
        ...event,
        description: (event.description || 'Conflict update').trim(),
        source: event.source || 'UNKNOWN',
        sourceScore,
        reliability,
        confidence: Number.isFinite(event.confidence) ? event.confidence : 50,
        timestamp: event.timestamp || new Date().toISOString(),
    };
}

function getSourcePriority(source: string | undefined): number {
    if (!source) return 0;
    const normalized = source.toUpperCase();
    for (const [key, value] of Object.entries(SOURCE_PRIORITY)) {
        if (normalized.includes(key)) return value;
    }
    return 30;
}

//   Extracts potential lethal impact and target information from text.

function extractLethalImpact(text: string): { fatalities: number; target_hit: string; theater: string } {
    const fatalitiesMatch = text.match(/(\d+)\s*(?:killed|dead|fatalities|casualties|neutralized)/);
    const fatalities = fatalitiesMatch ? parseInt(fatalitiesMatch[1]) : 0;

    const targets = ['COMMAND CENTER', 'POWER GRID', 'AIRPORT', 'AMMO DEPOT', 'BASE', 'REFUGEE CAMP', 'HOSPITAL'];
    const target_hit = targets.find(t => text.toUpperCase().includes(t)) || 'INFRASTRUCTURE';

    let theater = 'GLOBAL';
    if (text.includes('ukraine') || text.includes('kyiv')) theater = 'UKRAINE';
    else if (text.includes('israel') || text.includes('gaza') || text.includes('tel aviv')) theater = 'MIDDLE_EAST';
    else if (text.includes('iran')) theater = 'IRAN';
    else if (text.includes('yemen') || text.includes('houthi')) theater = 'YEMEN';

    return { fatalities, target_hit, theater };
}


//   Normalizes GDELT's compact ISO format (YYYYMMDDTHHMMSSZ) to standard ISO.
 
function normalizeGdeltDate(dateStr: string): string {
    if (!dateStr || dateStr.length < 15) return new Date().toISOString();
    // Format: 20260302T134213Z -> 2026-03-02T13:42:13Z
    try {
        const y = dateStr.slice(0, 4);
        const m = dateStr.slice(4, 6);
        const d = dateStr.slice(6, 8);
        const t = dateStr.includes('T') ? 'T' : '';
        const offset = dateStr.includes('T') ? 1 : 0;
        const hh = dateStr.slice(8 + offset, 10 + offset);
        const mm = dateStr.slice(10 + offset, 12 + offset);
        const ss = dateStr.slice(12 + offset, 14 + offset);
        return `${y}-${m}-${d}T${hh}:${mm}:${ss}Z`;
    } catch {
        return new Date().toISOString();
    }
}

//  Infers origin coordinates based on theater keywords.
 
function inferOrigin(text: string): { lat: number; lon: number } | null {
    if (text.includes('iran')) return { lat: 32.4279, lon: 53.6880 };
    if (text.includes('russia')) return { lat: 55.7558, lon: 37.6173 };
    if (text.includes('houthi') || text.includes('yemen')) return { lat: 15.3694, lon: 44.1910 };
    return null;
}

// FETCHERS

async function fetchGDELT(): Promise<ConflictEvent[]> {
    const geo = '(Israel OR Iran OR Ukraine OR Yemen OR Russia OR Sudan)';
    const query = encodeURIComponent(geo);
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${query}&mode=artlist&format=json&maxrecords=25&timespan=24h`;

    try {
        const res = await fetchWithTimeout(url, { next: { revalidate: 300 } }, 5000);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: any = await res.json();

        console.log(`[INTEL] GDELT Doc Sync: ${data.articles?.length || 0} theater news items.`);

        return (data.articles || []).map((art: any, i: number): ConflictEvent => {
            const text = (art.title + " " + (art.sourcecountry || "")).toLowerCase();
            const { fatalities, target_hit } = extractLethalImpact(text);

            // Approximate coordinates based on theater or source
            let lat = 32, lon = 34; // Israel/MidEast center
            if (text.includes('ukraine') || text.includes('russia')) { lat = 50; lon = 30; }
            if (text.includes('yemen') || text.includes('houthi')) { lat = 15; lon = 44; }
            if (text.includes('sudan')) { lat = 15; lon = 30; }

            // Jitter to separate events on map
            const j1 = (Math.random() - 0.5) * 4;
            const j2 = (Math.random() - 0.5) * 4;

            return {
                id: `gdelt-doc-${i}-${Date.now()}`,
                type: 'news',
                latitude: lat + j1,
                longitude: lon + j2,
                origin_latitude: lat + j1 + 3,
                origin_longitude: lon + j2 - 3,
                source: 'GDELT_WORLD_NEWS',
                confidence: 80,
                description: art.title || 'Regional conflict update.',
                fatalities,
                target_hit,
                timestamp: art.seendate ? normalizeGdeltDate(art.seendate) : new Date().toISOString(),
                location_name: art.sourcecountry || 'CONFLICT_ZONE',
            };
        }).map(normalizeEvent);
    } catch (err: any) {
        console.error('[INTEL] GDELT failure:', err.message);
        return [];
    }
}

async function fetchGoogleNewsFeed(): Promise<ConflictEvent[]> {
    const q = encodeURIComponent('war OR conflict OR airstrike OR missile OR invasion');
    const url = `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`;

    try {
        const res = await fetchWithTimeout(url, { next: { revalidate: 300 } }, 5000);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const xml = await res.text();

        const items = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g)).slice(0, 20);
        console.log(`[INTEL] Google News RSS Sync: ${items.length} items.`);

        return items.map((match, i) => {
            const item = match[1] || '';
            const title = item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1]
                || item.match(/<title>([\s\S]*?)<\/title>/)?.[1]
                || 'Conflict update';
            const pubDate = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1];
            const source = item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || 'Google News';
            const lower = title.toLowerCase();

            let lat = 20;
            let lon = 20;
            if (lower.includes('ukraine') || lower.includes('russia')) { lat = 50; lon = 30; }
            else if (lower.includes('gaza') || lower.includes('israel')) { lat = 31.5; lon = 34.8; }
            else if (lower.includes('yemen')) { lat = 15.3; lon = 44.2; }
            else if (lower.includes('sudan')) { lat = 15.5; lon = 32.5; }
            else if (lower.includes('iran')) { lat = 32.4; lon = 53.7; }

            return normalizeEvent({
                id: `google-news-${i}-${Date.now()}`,
                type: 'news',
                latitude: lat + (Math.random() - 0.5) * 3,
                longitude: lon + (Math.random() - 0.5) * 3,
                source: `GOOGLE_NEWS:${source.toUpperCase().replace(/\s+/g, '_').slice(0, 32)}`,
                confidence: 75,
                description: title,
                timestamp: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
                location_name: 'CONFLICT_ZONE',
            });
        });
    } catch (err: any) {
        console.error('[INTEL] Google News RSS failure:', err.message);
        return [];
    }
}

function mapAcledEvent(ev: any): ConflictEvent {
    return normalizeEvent({
        id: `acled-${ev.event_id_no || ev.data_id || Date.now()}`,
        type: ev.event_type?.toLowerCase().includes('explosion') ? 'explosion' : 'news',
        latitude: parseFloat(ev.latitude),
        longitude: parseFloat(ev.longitude),
        origin_latitude: parseFloat(ev.latitude) + 2,
        origin_longitude: parseFloat(ev.longitude) - 2,
        source: 'ACLED_LIVE',
        confidence: 95,
        description: ev.notes || 'Conflict event reported.',
        fatalities: parseInt(ev.fatalities) || 0,
        target_hit: ev.sub_event_type || 'INFRASTRUCTURE',
        timestamp: ev.timestamp || ev.event_date || new Date().toISOString(),
        location_name: ev.location || ev.country || 'UNKNOWN',
    });
}

async function fetchACLEDOfficialApi(): Promise<ConflictEvent[]> {
    const email = process.env.ACLED_EMAIL;
    const apiKey = process.env.ACLED_API_KEY;
    if (!email || !apiKey) return [];

    const countries = encodeURIComponent('Israel|Iran|Ukraine|Yemen|Sudan|Syria|Iraq|Russia|USA');
    const eventType = encodeURIComponent('Explosions/Remote violence');
    const baseUrl = 'https://api.acleddata.com/acled/read';
    const url = `${baseUrl}?key=${encodeURIComponent(apiKey)}&email=${encodeURIComponent(email)}&event_type=${eventType}&country=${countries}&limit=60`;

    try {
        const res = await fetchWithTimeout(url, { next: { revalidate: 300 } }, 6000);
        if (!res.ok) {
            console.error('[INTEL] ACLED Official API Error:', res.status);
            return [];
        }

        const body: any = await res.json();
        const raw = body?.data || [];
        console.log(`[INTEL] ACLED Official API Sync: ${raw.length} events.`);
        return raw.map(mapAcledEvent);
    } catch (err: any) {
        console.error('[INTEL] ACLED Official API failure:', err.message);
        return [];
    }
}

async function fetchACLEDWebFallback(): Promise<ConflictEvent[]> {
    const email = process.env.ACLED_EMAIL;
    const password = process.env.ACLED_PASSWORD;
    if (!email || !password) return [];

    if (Date.now() < acledBlockedUntil) {
        return [];
    }

    try {
        console.log('[INTEL] Logging into ACLED OAuth...');
        const loginUrl = 'https://acleddata.com/user/login?_format=json';

        const tokenRes = await fetchWithTimeout(loginUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...BROWSER_HEADERS },
            body: JSON.stringify({ name: email, pass: password }),
        }, 6000);

        if (!tokenRes.ok) {
            acledFailCount += 1;
            if (acledFailCount >= 2) {
                acledBlockedUntil = Date.now() + ACLED_BACKOFF_MS;
            }
            console.error('[INTEL] ACLED Auth Failed:', tokenRes.status);
            return [];
        }

        acledFailCount = 0;
        acledBlockedUntil = 0;

        const loginBody: any = await tokenRes.json();
        const rawCookies = tokenRes.headers.getSetCookie();
        const cookieString = rawCookies.map(c => c.split(';')[0]).join('; ');
        console.log('[INTEL] ACLED Session Active. Syncing stream...');

        const countries = encodeURIComponent('Israel|Iran|Ukraine|Yemen|Sudan|Syria|Iraq|Russia|UAE|USA');
        const url = `https://acleddata.com/api/acled/read?event_type=Explosions%2FRemote+violence&country=${countries}&limit=50&_format=json`;

        const dataRes = await fetchWithTimeout(url, {
            headers: {
                'Cookie': cookieString,
                'X-CSRF-Token': loginBody?.csrf_token || '',
                'Content-Type': 'application/json',
                ...BROWSER_HEADERS
            },
            next: { revalidate: 300 }
        }, 6000);

        if (!dataRes.ok) {
            if (dataRes.status === 403) {
                acledFailCount += 1;
                if (acledFailCount >= 2) {
                    acledBlockedUntil = Date.now() + ACLED_BACKOFF_MS;
                }
            }
            console.error('[INTEL] ACLED Data Stream Error:', dataRes.status, '- Permissions Pending at acleddata.com');
            return [];
        }

        const raw = await dataRes.json();
        return (raw.data || []).map(mapAcledEvent);
    } catch (err: any) {
        acledFailCount += 1;
        if (acledFailCount >= 2) {
            acledBlockedUntil = Date.now() + ACLED_BACKOFF_MS;
        }
        console.error('[INTEL] ACLED Sync Error:', err.message);
        return [];
    }
}

//  HANDLER

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const useMock = searchParams.get('mock') === 'true';

    if (useMock) {
        const { generateMockEvents } = await import('@/lib/mockData');
        return NextResponse.json({ events: generateMockEvents(20).map((ev: any) => normalizeEvent(ev)) });
    }

    if (intelCache && Date.now() < intelCache.expiresAt) {
        return NextResponse.json(intelCache.payload);
    }

    if (intelInFlight) {
        const payload = await intelInFlight;
        return NextResponse.json(payload);
    }

    intelInFlight = (async () => {
        try {
            const acledOfficial = await fetchACLEDOfficialApi();

            const results = await Promise.allSettled([
                acledOfficial.length ? Promise.resolve(acledOfficial) : fetchACLEDWebFallback(),
                fetchGDELT(),
                fetchGoogleNewsFeed()
            ]);

            const events = results.flatMap(result =>
                result.status === 'fulfilled' ? result.value : []
            );

            // Deduplication and Prioritization
            const uniqueEvents = Array.from(new Map(events.map(ev => [
                `${(ev.description || '').slice(0, 50)}-${ev.location_name || ''}-${(ev.timestamp || '').slice(0, 10)}`,
                normalizeEvent(ev)
            ])).values());

            const prioritizedEvents = uniqueEvents.sort((a, b) => {
                const sourceDelta = getSourcePriority(b.source) - getSourcePriority(a.source);
                if (sourceDelta !== 0) return sourceDelta;

                const confidenceDelta = (b.confidence || 0) - (a.confidence || 0);
                if (confidenceDelta !== 0) return confidenceDelta;

                const timeA = new Date(a.timestamp || 0).getTime();
                const timeB = new Date(b.timestamp || 0).getTime();
                return timeB - timeA;
            });

            // fallback if both dry
            if (prioritizedEvents.length === 0) {
                const { generateMockEvents } = await import('@/lib/mockData');
                return {
                    events: generateMockEvents(10).map((ev: any) => normalizeEvent({ ...ev, source: 'LOCAL_INTEL_FALLBACK' }))
                };
            }

            return {
                events: prioritizedEvents.slice(0, 40),
                status: {
                    acled: results[0].status,
                    gdelt: results[1].status,
                    googleNews: results[2].status,
                }
            };
        } catch (err) {
            console.error('[INTEL] API Route Critical Failure:', err);
            const { generateMockEvents } = await import('@/lib/mockData');
            return {
                events: generateMockEvents(8).map((ev: any) => normalizeEvent({ ...ev, source: 'LOCAL_INTEL_FALLBACK' })),
                error: 'Intel sync degraded'
            };
        }
    })();

    const payload = await intelInFlight;
    intelInFlight = null;
    intelCache = {
        payload,
        expiresAt: Date.now() + INTEL_CACHE_TTL_MS,
    };

    return NextResponse.json(payload);
}
