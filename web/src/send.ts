import { apiError, ui } from '../../shared/copy.ts'

export interface ReportBody { facility_id: string; code: string; states: Record<string, 'in_stock' | 'low' | 'out'>; practice: boolean }
export type SendResult = { ok: true; saved: number; practice: boolean } | { ok: false; message: string }

const TIMEOUT_MS = 15_000

/** Sends once. Nothing is queued or saved on the phone, the code least of all. */
export async function sendReport(fetcher: typeof fetch, body: ReportBody): Promise<SendResult> {
  const ctrl = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => { ctrl.abort(); reject(new Error('timeout')) }, TIMEOUT_MS) })
  let res: Response
  try {
    res = await Promise.race([
      fetcher('/api/reports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal }),
      timeout,
    ])
  } catch {
    clearTimeout(timer)
    return { ok: false, message: ui.notSentOffline }
  }
  clearTimeout(timer)

  const data: any = await res.json().catch(() => null)
  if (res.status === 201 && data) return { ok: true, saved: Number(data.saved) || 0, practice: data.practice === true }
  const code = data?.error?.code
  if (code === 'bad_code' || code === 'too_many' || code === 'invalid_report') return { ok: false, message: apiError[code as 'bad_code'] }
  return { ok: false, message: ui.notSentServer }
}
