import { NextResponse } from 'next/server';
import { currentUser, sameOrigin } from '../../../server/auth';
import { sql } from '../../../server/db';

export const runtime = 'nodejs';

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const ratio = Number(body.ratio);
    const width = Number(body.widthRel);
    const tilt = Number(body.tilt || 0);
    if (![ratio, width, tilt].every(Number.isFinite) || ratio <= 0 || width <= 0 || width > 1 || tilt < 0 || tilt > 1) {
      return NextResponse.json({ error: 'Invalid calibration' }, { status: 400 });
    }
    const rows = await sql()`INSERT INTO furai_calibrations (user_id, head_shoulder_ratio, shoulder_width_rel, shoulder_tilt)
      VALUES (${user.id}, ${ratio}, ${width}, ${tilt}) RETURNING id`;
    return NextResponse.json({ id: rows[0].id });
  } catch (error) {
    console.error('Calibration save failed', error);
    return NextResponse.json({ error: 'Calibration unavailable' }, { status: 503 });
  }
}
