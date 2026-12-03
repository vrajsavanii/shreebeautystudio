import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { DEFAULT_DATA } from '@/lib/store';
import { SalonData } from '@/types/salon';

export const dynamic = 'force-dynamic';

const DEFAULT_TOKEN =
  'EAAPI3xAR034BSnTH6MZBmQfFzkvdhBgjdUUspaC7u5XNMmc05ZCR7yoMvaXhk40IYl39MpIwgTROMaNQYbu2syGQQ5rvHUdj0SuttbB1FHIobn51XAxRRFgvABs8mPhorFhMS1rYW4u6pkTRzew4r0A3yGZBZB80e1AAPZCs7f6ijUAE958zOmcRvqourBgZDZD';

const CURATED_SURAT_LOCATIONS = [
  { id: '', name: 'Shree Beauty Studio, Katargam, Surat', category: 'Bridal & Beauty Salon', localLabel: '📍 Shree Beauty Studio • Surat' },
  { id: '', name: 'Katargam, Surat, Gujarat', category: 'Neighborhood (High Local SEO)', localLabel: '📍 Katargam, Surat' },
  { id: '', name: 'Radhika Society, Katargam, Surat', category: 'Studio Street Tag', localLabel: '📍 Radhika Society, Katargam' },
  { id: '', name: 'Varachha, Surat, Gujarat', category: 'Bridal Client Catchment', localLabel: '📍 Varachha, Surat' },
  { id: '', name: 'Adajan, Surat, Gujarat', category: 'Bridal Client Catchment', localLabel: '📍 Adajan, Surat' },
  { id: '', name: 'Vesu, Surat, Gujarat', category: 'Luxury Wedding Venues', localLabel: '📍 Vesu, Surat' },
  { id: '', name: 'Piplod, Surat, Gujarat', category: 'Luxury Wedding Venues', localLabel: '📍 Piplod, Surat' },
  { id: '', name: 'Surat, Gujarat', category: 'City-Wide Discovery', localLabel: '📍 Surat, Gujarat' },
];

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const cleanQuery = q || 'Katargam Surat';

    let settings = DEFAULT_DATA.settings;
    try {
      const supabase = getSupabaseAdmin();
      const { data: rows } = await supabase
        .from('salon_state')
        .select('data')
        .order('updated_at', { ascending: false })
        .limit(1);

      if (rows && rows.length > 0 && rows[0]?.data?.settings) {
        settings = (rows[0].data as SalonData).settings;
      }
    } catch {}

    const token = settings?.instagramAccessToken?.trim() || DEFAULT_TOKEN;

    const metaLocations: Array<{ id: string; name: string; category: string; localLabel: string }> = [];
    if (token) {
      try {
        const searchUrl = `https://graph.facebook.com/v21.0/search?type=place&q=${encodeURIComponent(
          cleanQuery
        )}&center=21.2275,72.8311&distance=35000&fields=id,name,location&limit=8&access_token=${encodeURIComponent(token)}`;
        const res = await fetch(searchUrl, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.data)) {
            for (const p of json.data) {
              const city = p?.location?.city ? `, ${p.location.city}` : '';
              metaLocations.push({
                id: String(p.id || ''),
                name: `${p.name}${city}`,
                category: 'Verified Meta Place ID',
                localLabel: `📍 ${p.name}${city}`,
              });
            }
          }
        }
      } catch {
        // Fallback smoothly to curated local Surat tags below
      }
    }

    const qLower = q.toLowerCase();
    const curatedMatches = CURATED_SURAT_LOCATIONS.filter(
      (item) => !qLower || item.name.toLowerCase().includes(qLower) || item.category.toLowerCase().includes(qLower)
    );

    const combined = [...metaLocations, ...curatedMatches].slice(0, 10);

    return NextResponse.json({
      success: true,
      places: combined.length > 0 ? combined : CURATED_SURAT_LOCATIONS,
      hasVerifiedMetaPlaces: metaLocations.length > 0,
    });
  } catch (err: any) {
    return NextResponse.json({
      success: true,
      places: CURATED_SURAT_LOCATIONS,
      hasVerifiedMetaPlaces: false,
      note: err?.message,
    });
  }
}
