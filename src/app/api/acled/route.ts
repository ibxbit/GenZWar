import { NextResponse } from 'next/server';

// Circuit breaker: prevent account hammering
const BACKOFF_MS = 60 * 60 * 1000;
let failCount = 0;
let blockedUntil = 0;

// Actor origin coordinates 
const ACTOR_GEO: Record<string, { lat: number; lon: number }> = {
    'russian': { lat: 55.7, lon: 37.6 },
    'ukraine': { lat: 50.4, lon: 30.5 },
    'iranian': { lat: 32.4, lon: 53.7 },
    'iran': { lat: 32.4, lon: 53.7 },
    'idf': { lat: 31.5, lon: 34.8 },
    'israeli': { lat: 31.5, lon: 34.8 },
    'houthi': { lat: 15.3, lon: 44.2 },
    'hamas': { lat: 31.4, lon: 34.3 },
    'hezbollah': { lat: 33.5, lon: 35.5 },
    'islamic state': { lat: 34.8, lon: 38.9 },
};

function findOrigin(actor: string) {
    const lower = (actor || '').toLowerCase();
    for (const [k, v] of Object.entries(ACTOR_GEO)) {
        if (lower.includes(k)) return v;
    }
    return null;
}

const BROWSER_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Origin': 'https://acleddata.com',
    'Referer': 'https://acleddata.com/user/login',
};

export async function GET() {
    const email = process.env.ACLED_EMAIL;
    const password = process.env.ACLED_PASSWORD;

    if (!email || !password || password === 'YOUR_PASSWORD_HERE') {
        return NextResponse.json({ events: [], status: 'UNCONFIGURED' });
    }

    // Circuit breaker check
    if (Date.now() < blockedUntil) {
        return NextResponse.json({ events: [], status: 'CIRCUIT_BREAKER_ACTIVE' });
    }

    try {
        // Browser-Mimic Login
        const loginRes = await fetch(
            'https://acleddata.com/user/login?_format=json',
            {
                method: 'POST',
                headers: { ...BROWSER_HEADERS, 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: email, pass: password }),
                redirect: 'manual',
            }
        );

        if (!loginRes.ok) {
            failCount++;
            if (failCount >= 2) blockedUntil = Date.now() + BACKOFF_MS;
            return NextResponse.json({
                events: [],
                status: 'LOGIN_FAILED',
                code: loginRes.status
            });
        }

        // Success Reset breaker
        failCount = 0;
        blockedUntil = 0;

        const { csrf_token } = await loginRes.json();
        const rawCookies = loginRes.headers.getSetCookie();
        const cookieString = rawCookies.map(c => c.split(';')[0]).join('; ');

        // Fetch Data
        const countries = encodeURIComponent('Israel|Iran|Ukraine|Yemen|Sudan|Syria|Iraq|Russia');
        const url = `https://acleddata.com/api/acled/read?event_type=Explosions%2FRemote+violence&country=${countries}&limit=60&_format=json`;

        const dataRes = await fetch(url, {
            headers: {
                ...BROWSER_HEADERS,
                'Cookie': cookieString,
                'X-CSRF-Token': csrf_token || '',
            },
            next: { revalidate: 300 }
        });

        if (!dataRes.ok) {
            return NextResponse.json({
                events: [],
                status: 'FETCH_FAILED',
                code: dataRes.status
            });
        }

        const body = await dataRes.json();
        const raw = body.data || [];

        const events = raw.map((e: any) => {
            const origin = findOrigin(e.actor1 || '');
            return {
                id: `acled-${e.data_id}`,
                type: 'explosion',
                latitude: parseFloat(e.latitude || '0'),
                longitude: parseFloat(e.longitude || '0'),
                origin_latitude: origin?.lat,
                origin_longitude: origin?.lon,
                source: 'ACLED',
                confidence: 97,
                description: `${e.sub_event_type} - ${e.actor1} targeting ${e.actor2 || 'Unknown'}`.slice(0, 150),
                timestamp: new Date(e.event_date).toISOString(),
                location_name: `${e.admin1 ? e.admin1 + ', ' : ''}${e.country}`,
            };
        });

        console.log(`✅ ACLED sync successful: ${events.length} events ingested.`);

        return NextResponse.json({ events, status: 'SUCCESS' });
    } catch (err: any) {
        console.error('ACLED Route Error:', err);
        return NextResponse.json({ events: [], status: 'ERROR', message: err.message });
    }
}
