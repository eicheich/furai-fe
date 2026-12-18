import { NextResponse } from 'next/server';
import { authenticatedClient, sameOrigin } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const ratio = Number(body.ratio);
    const width = Number(body.widthRel);
    const tilt = Number(body.tilt || 0);
    if (![ratio, width, tilt].every(Number.isFinite) || ratio <= 0 || width <= 0 || width > 1 || tilt < 0 || tilt > 1) {
      return NextResponse.json({ error: 'Invalid calibration' }, { status: 400 });
    }
    const { data, error } = await supabase.from('furai_calibrations').insert({
      user_id: user.id, head_shoulder_ratio: ratio, shoulder_width_rel: width, shoulder_tilt: tilt,
    }).select('id').single();
    if (error) throw error;
    return NextResponse.json({ id: data.id });
  } catch (error) {
    console.error('Calibration save failed', error);
    return NextResponse.json({ error: 'Calibration unavailable' }, { status: 503 });
  }
}
