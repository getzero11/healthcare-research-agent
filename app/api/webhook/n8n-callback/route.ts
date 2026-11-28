import { NextRequest, NextResponse } from 'next/server'
import { getReportState, setReportState, isPersistentStore } from '@/lib/report-store'

/**
 * n8n completion callback.
 *
 * Security: when N8N_CALLBACK_SECRET is set, the caller must present it either
 * as an `Authorization: Bearer <secret>` header or as a `secret` query
 * parameter. Without a secret configured the endpoint stays open so local
 * development works, but it is then an unauthenticated write endpoint and
 * should not be exposed publicly.
 */

function authorized(request: NextRequest): boolean {
  const expected = process.env.N8N_CALLBACK_SECRET?.trim()
  if (!expected) return true

  const header = request.headers.get('authorization') || ''
  if (header.toLowerCase().startsWith('bearer ') && header.slice(7).trim() === expected) {
    return true
  }
  return new URL(request.url).searchParams.get('secret') === expected
}

function normalizeStatus(raw: unknown): 'processing' | 'completed' | 'error' {
  const value = String(raw ?? '').trim().toLowerCase()
  if (['completed', 'complete', 'success', 'succeeded', 'done'].includes(value)) return 'completed'
  if (['error', 'failed', 'failure'].includes(value)) return 'error'
  return 'processing'
}

export async function POST(request: NextRequest) {
  try {
    if (!authorized(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const requestBody = await request.json()
    const { status, keyword, pdfUrl, driveUrl, error } = requestBody

    if (!keyword || typeof keyword !== 'string') {
      return NextResponse.json({ error: 'keyword is required' }, { status: 400 })
    }

    await setReportState(keyword, {
      status: normalizeStatus(status),
      keyword,
      pdfUrl: typeof pdfUrl === 'string' ? pdfUrl : undefined,
      driveUrl: typeof driveUrl === 'string' ? driveUrl : undefined,
      error: typeof error === 'string' ? error : undefined,
    })

    return NextResponse.json({
      success: true,
      message: 'Callback received successfully',
      receivedAt: new Date().toISOString(),
    })
  } catch (err) {
    console.error('Error in n8n callback:', err)
    return NextResponse.json({ error: 'Failed to process callback' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const keyword = searchParams.get('keyword')

    if (!keyword) {
      return NextResponse.json({ error: 'Keyword parameter required' }, { status: 400 })
    }

    const state = await getReportState(keyword)

    if (!state) {
      // Distinguish "never seen" from "still running": the client needs this to
      // stop polling on a miss instead of spinning for five minutes.
      return NextResponse.json({
        status: 'unknown',
        message: 'No report found for this keyword',
        persistentStore: isPersistentStore(),
      })
    }

    return NextResponse.json(state)
  } catch (err) {
    console.error('Error checking report status:', err)
    return NextResponse.json({ error: 'Failed to check status' }, { status: 500 })
  }
}
