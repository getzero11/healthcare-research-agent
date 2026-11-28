import { NextRequest, NextResponse } from 'next/server'
import { setReportState } from '@/lib/report-store'

export async function POST(request: NextRequest) {
  try {
    const requestBody = await request.json()
    const { keyword } = requestBody

    if (!keyword || typeof keyword !== 'string' || !keyword.trim()) {
      return NextResponse.json({ error: 'Invalid keyword' }, { status: 400 })
    }

    const trimmed = keyword.trim()

    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL?.trim()
    if (!n8nWebhookUrl) {
      // A misconfigured server is our problem, not the caller's.
      return NextResponse.json(
        { error: 'Server is not configured: N8N_WEBHOOK_URL is missing' },
        { status: 500 }
      )
    }

    // Mark the report as accepted before n8n is called. n8n may finish and fire
    // its callback before this request returns, in which case a later write of
    // "processing" would overwrite the completed result.
    await setReportState(trimmed, { status: 'processing', keyword: trimmed })

    try {
      const webhookResponse = await fetch(n8nWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: trimmed }),
        // Do not hang the request for the platform default timeout.
        signal: AbortSignal.timeout(30_000),
      })

      if (!webhookResponse.ok) {
        const detail = await webhookResponse.text().catch(() => '')
        await setReportState(trimmed, {
          status: 'error',
          keyword: trimmed,
          error: `n8n webhook returned ${webhookResponse.status}`,
        })
        return NextResponse.json(
          {
            error: 'Failed to start report generation',
            details: `n8n webhook returned ${webhookResponse.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`,
          },
          { status: 502 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'Report generation started',
        keyword: trimmed,
        status: 'processing',
      })
    } catch (webhookError) {
      const detail = webhookError instanceof Error ? webhookError.message : String(webhookError)
      await setReportState(trimmed, {
        status: 'error',
        keyword: trimmed,
        error: `Could not reach n8n: ${detail}`,
      })
      return NextResponse.json(
        { error: 'Failed to start report generation', details: detail },
        { status: 502 }
      )
    }
  } catch (error) {
    console.error('Error in generate-report:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
