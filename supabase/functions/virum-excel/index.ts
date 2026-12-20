import { timingSafeEqual } from 'node:crypto'

// Substitute only these two placeholders at deploy time. Never put the
// reader credential here. An unconfigured deployment must fail closed.
const owner = '__OWNER_UUID__'
const fingerprint = '__READER_SHA256__'
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const reply = (status:number, body:unknown) => Response.json(body, {
  status, headers:{'Cache-Control':'private, no-store'}
})

Deno.serve(async req => {
  if (req.method !== 'POST') return reply(405, {})
  if (!idPattern.test(owner) || !/^[a-f0-9]{64}$/.test(fingerprint)) return reply(503, {})
  const key = req.headers.get('x-virum-reader')
  if (!key || key.length !== 72) return reply(401, {})
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
  const expected = Uint8Array.from(fingerprint.match(/../g)!, pair => parseInt(pair, 16))
  if (!timingSafeEqual(hash, expected)) return reply(401, {})

  try {
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!service) throw Error()
    const url = new URL('/rest/v1/records', Deno.env.get('SUPABASE_URL'))
    url.search = new URLSearchParams({
      select:'id,owner,payload', owner:'eq.' + owner, 'payload->>type':'eq.Gasto',
      id:'not.like.mg-*', order:'id.asc', limit:'500'
    }).toString()
    const expenses = []
    for (;;) {
      const res = await fetch(url, {headers:{apikey:service, authorization:'Bearer ' + service},
        redirect:'error', signal:AbortSignal.timeout(10000)})
      if (!res.ok) throw Error()
      const page = await res.json()
      if (!Array.isArray(page)) throw Error()
      for (const {id, owner:uid, payload:p} of page) {
        if (uid !== owner || typeof id !== 'string' || !idPattern.test(id) ||
            p?.type !== 'Gasto' || p.deleted) continue
        const {date, amount, method, category, note, created} = p
        expenses.push({id, date, amount, method, category, note, created})
      }
      if (page.length < 500) break
      url.searchParams.set('id', 'gt.' + page[page.length - 1].id)
      url.searchParams.set('and', '(id.not.like.mg-*)')
    }
    expenses.sort((a,b) => a.created - b.created || a.id.localeCompare(b.id))
    return reply(200, {expenses})
  } catch {
    return reply(502, {})
  }
})
