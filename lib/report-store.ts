/**
 * Report status store.
 *
 * The n8n workflow rewrites the submitted keyword before calling back
 * ("diabetes" -> "Global diabetes Market"), so a raw string comparison between
 * what the browser polls for and what the callback stored never matches. All
 * keys are normalized through `reportKey` on both paths.
 *
 * Storage: in-memory Map by default, which is per-process. On a serverless host
 * (Vercel, Netlify) the callback POST and the status GET can land on different
 * instances, so the poll would never observe the result. When Upstash Redis REST
 * credentials are present they are used instead, which is shared across
 * instances. No extra dependency: the REST API is plain HTTP.
 */

export type ReportStatus = 'processing' | 'completed' | 'error'

export interface ReportState {
  status: ReportStatus
  keyword: string
  pdfUrl?: string
  driveUrl?: string
  error?: string
  updatedAt: string
}

/** TTL for stored entries; keeps Redis from growing without bound. */
const TTL_SECONDS = 60 * 60 * 6

/**
 * Canonical key for a report keyword: lowercase, collapsed whitespace, with the
 * "Global " prefix and " Market" suffix that n8n adds removed.
 */
export function reportKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^global\s+/, '')
    .replace(/\s+market$/, '')
    .trim()
}

const memory = new Map<string, ReportState>()

function upstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim()
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  if (!url || !token) return null
  return { url: url.replace(/\/$/, ''), token }
}

export function isPersistentStore(): boolean {
  return upstashConfig() !== null
}

async function upstash(command: (string | number)[]): Promise<unknown> {
  const cfg = upstashConfig()
  if (!cfg) throw new Error('Upstash not configured')
  const resp = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([command]),
    cache: 'no-store',
  })
  if (!resp.ok) throw new Error(`Upstash error ${resp.status}`)
  const payload = (await resp.json()) as Array<{ result?: unknown; error?: string }>
  if (payload[0]?.error) throw new Error(payload[0].error)
  return payload[0]?.result ?? null
}

export async function setReportState(rawKeyword: string, state: Omit<ReportState, 'updatedAt'>): Promise<void> {
  const key = `report:${reportKey(rawKeyword)}`
  const record: ReportState = { ...state, updatedAt: new Date().toISOString() }

  if (upstashConfig()) {
    await upstash(['SET', key, JSON.stringify(record), 'EX', TTL_SECONDS])
    return
  }
  memory.set(key, record)
}

export async function getReportState(rawKeyword: string): Promise<ReportState | null> {
  const key = `report:${reportKey(rawKeyword)}`

  if (upstashConfig()) {
    const raw = await upstash(['GET', key])
    if (typeof raw !== 'string') return null
    try {
      return JSON.parse(raw) as ReportState
    } catch {
      return null
    }
  }
  return memory.get(key) ?? null
}
