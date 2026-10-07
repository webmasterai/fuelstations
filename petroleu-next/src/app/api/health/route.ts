import { NextResponse } from 'next/server'
import { ensureSeedData } from '@/lib/storage/ensureSeed'

export async function GET() {
  try {
    await ensureSeedData()
  } catch (err) {
    console.error('[health] seed check failed', err)
    return NextResponse.json({ success: false, message: 'unavailable' }, { status: 503 })
  }
  // Do not expose seed/bootstrap/admin metadata publicly.
  return NextResponse.json({ success: true, message: 'ok' })
}
