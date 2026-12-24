import { NextResponse } from 'next/server'

/** The browser calls this while someone is active. proxy.ts does the checking and the renewing. */
export async function POST() {
  return new NextResponse(null, { status: 204 })
}
