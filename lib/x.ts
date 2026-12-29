import {createHash, randomBytes} from 'node:crypto'
import {netFetch} from './net'
import {collectTweets, bottomCursor, ownTweets, replyTarget} from './timeline.mjs'

// The public web bearer every x.com browser ships. It is not a developer
// credential and not an account token: it only mints guest tokens. The shipped
// form carries percent-encoded padding, which the header needs decoded.
const WEB_BEARER = 'AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs=1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA'.replace(/%3D/g, '=')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
const EPOCH = 1682924400
const TID_KEYWORD = 'obfiowerehiring'
const PAIR_URL = 'https://raw.githubusercontent.com/fa0311/x-client-transaction-id-pair-dict/refs/heads/main/pair.json'
const FEATURE_URL = 'https://raw.githubusercontent.com/tamnd/x-cli/main/x/graphql.go'

export class XError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

type Pair = {animationKey: string; verification: string}

let guestToken = ''
let guestAt = 0
let pairs: Pair[] = []
let pairsAt = 0
let features = ''

// A profile rarely changes its avatar, so one lookup per handle is enough.
const profileCache = new Map<string, CircleUser>()

function pad64(s: string) {
  const m = s.length % 4
  return m ? s + '='.repeat(4 - m) : s
}

// The transaction id X's WAF asks for on stricter GraphQL routes. The scheme is
// public and keyless: it hashes the request path with a shipped key pair.
function transactionId(path: string) {
  if (!pairs.length) return ''
  const pair = pairs[Math.floor(Math.random() * pairs.length)]
  const key = Buffer.from(pad64(pair.verification), 'base64')
  const t = Math.floor(Date.now() / 1000) - EPOCH
  const time = Buffer.alloc(4)
  time.writeUInt32LE(t >>> 0, 0)
  const hash = createHash('sha256').update(`GET!${path}!${t}${TID_KEYWORD}${pair.animationKey}`).digest()
  const buf = Buffer.concat([key, time, hash.subarray(0, 16), Buffer.from([0x03])])
  const r = randomBytes(1)[0]
  const out = Buffer.alloc(buf.length + 1)
  out[0] = r
  for (let i = 0; i < buf.length; i++) out[i + 1] = buf[i] ^ r
  return out.toString('base64').replace(/=+$/, '')
}

async function loadAssets() {
  const now = Date.now()
  if (!pairs.length || now - pairsAt > 3600_000) {
    const r = await netFetch(PAIR_URL, {signal: AbortSignal.timeout(15000)})
    const j = (await r.json()) as Pair[]
    pairs = Array.isArray(j) ? j : []
    pairsAt = now
  }
  if (!features) {
    const r = await netFetch(FEATURE_URL, {signal: AbortSignal.timeout(15000)})
    const text = await r.text()
    const m = /defaultFeatures = `(\{.*?\})`/.exec(text)
    features = m ? m[1] : '{}'
  }
}

async function mintGuest() {
  await loadAssets()
  const r = await netFetch('https://api.x.com/1.1/guest/activate.json', {
    method: 'POST',
    headers: {Authorization: `Bearer ${WEB_BEARER}`, 'User-Agent': UA},
    signal: AbortSignal.timeout(20000),
  })
  if (!r.ok) throw new XError('guest token refused', 502)
  const j = (await r.json()) as {guest_token?: string}
  if (!j.guest_token) throw new XError('guest token missing', 502)
  guestToken = j.guest_token
  guestAt = Date.now()
  return guestToken
}

async function activeGuest() {
  if (guestToken && Date.now() - guestAt < 50 * 60_000) return guestToken
  return mintGuest()
}

// X rotates the GraphQL query hashes when it redeploys. Each operation keeps
// its known-good candidates; the first one that answers wins.
const OPS = {
  UserByScreenName: ['AMIBMjtxEEATh4z8V9GtRg', '681MIj51w00Aj6dY0GXnHw', 'IGgvgiOx4QZndDHuD3x9TQ', 'AMIBMjtxEEATh4z8V9GtRg'],
  UserTweets: ['mN2hRhHZqFTDnh7vOo1O7A', 'RyDU3I9VJtPF-Pnl6vrRlw', 'mN2hRhHZqFTDnh7vOo1O7A'],
  UserTweetsAndReplies: ['JttRpZ1SFc67ffAiIdivOw', 'plVqzvVGaDxbFEPoOe_i-A', 'JttRpZ1SFc67ffAiIdivOw'],
  TweetDetail: ['meGUdoK_ryVZ0daBK-HJ2g', 'lAupyVZsL-_LtGuRfwzAaQ'],
}

export type Creds = {authToken?: string; ct0?: string}

async function gql(op: keyof typeof OPS, hash: string, vars: Record<string, unknown>, creds?: Creds) {
  const path = `/i/api/graphql/${hash}/${op}`
  const url = `https://x.com${path}?variables=${encodeURIComponent(JSON.stringify(vars))}&features=${encodeURIComponent(features)}`
  const headers: Record<string, string> = {
    Authorization: `Bearer ${WEB_BEARER}`,
    'User-Agent': UA,
    'x-twitter-active-user': 'yes',
    'x-twitter-client-language': 'en',
    Referer: 'https://x.com/',
    Origin: 'https://x.com',
  }
  const tid = transactionId(path)
  if (tid) headers['x-client-transaction-id'] = tid
  if (creds?.authToken && creds?.ct0) {
    headers.Cookie = `auth_token=${creds.authToken}; ct0=${creds.ct0}`
    headers['x-csrf-token'] = creds.ct0
    headers['x-twitter-auth-type'] = 'OAuth2Session'
  } else {
    headers['x-guest-token'] = await activeGuest()
  }
  const r = await netFetch(url, {headers, signal: AbortSignal.timeout(30000)})
  const text = await r.text()
  if (r.status === 404) return {status: 404}
  let j: any
  try {
    j = JSON.parse(text)
  } catch {
    return {status: r.status}
  }
  return {status: r.status, data: j.data, errors: j.errors}
}

async function firstOk(op: keyof typeof OPS, vars: Record<string, unknown>, creds?: Creds) {
  let last = 502
  for (const hash of OPS[op]) {
    const r = await gql(op, hash, vars, creds)
    last = r.status
    if (r.status === 200 && r.data) return r.data
    if (r.status === 429) throw new XError('rate limited', 429)
  }
  throw new XError(`no working endpoint for ${op}`, last)
}

// A single tweet, with its thread. The quoted tweet is not expanded inside a
// timeline, so this is how a quote's author gets found.
async function tweetDetail(id: string, creds?: Creds) {
  const vars = {
    focalTweetId: id,
    cursor: '',
    referrer: 'tweet',
    with_rux_injections: false,
    includePromotedContent: false,
    withCommunity: true,
    withQuickPromoteEligibilityTweetFields: false,
    withBirdwatchNotes: false,
    withVoice: false,
    withV2Timeline: true,
  }
  let last = 502
  for (const hash of OPS.TweetDetail) {
    const r = await gql('TweetDetail', hash, vars, creds)
    last = r.status
    if (r.status === 200 && r.data) {
      const ins = r.data?.threaded_conversation_with_injections_v2?.instructions || []
      const out: any[] = []
      for (const i of ins) {
        for (const e of i.entries || (i.entry ? [i.entry] : [])) {
          const res = e.content?.itemContent?.tweet_results?.result
          if (res?.legacy) out.push(res)
        }
      }
      return out
    }
  }
  throw new XError('tweet detail failed', last)
}

export type CircleUser = {id: string; username: string; avatar?: string}
export type CircleEvent = {id: string; type: 'reply' | 'mention' | 'repost' | 'quote'; date: number; tweetId?: string}

export type CircleData = {
  me: {id: string; username: string; name?: string; avatar?: string}
  users: CircleUser[]
  events: CircleEvent[]
  coverage: {tweets: number; replies: number; mentions: number; quotes: number; reposts: number}
  session: 'guest' | 'cookie'
  replyTimeline: {status: 'unavailable' | 'ok' | 'empty' | 'error'; tweets: number; reason?: string}
  pages: {tweets: number; replies: number; requested: number; stoppedBy?: string}
}

// A timeline page is capped by X regardless of the requested count, so the
// only way to read more is to follow the bottom cursor. These bounds keep the
// request count predictable.
const PAGE_SIZE = 100
const MAX_PAGES = 3

// Reads one timeline, following the bottom cursor until the page limit, the
// cursor runs out, or a page adds nothing new.
async function readTimeline(
  op: keyof typeof OPS,
  vars: Record<string, unknown>,
  creds: Creds,
): Promise<{tweets: any[]; pages: number; stoppedBy?: string}> {
  const out: any[] = []
  const seen = new Set<string>()
  let pages = 0
  let stoppedBy: string | undefined
  let query: Record<string, unknown> = {...vars, count: PAGE_SIZE}

  while (pages < MAX_PAGES) {
    const data = await firstOk(op, query, creds)
    const batch = collectTweets(data)
    let added = 0
    for (const tweet of batch) {
      const id = tweet.rest_id || tweet.legacy?.id_str
      if (!id || seen.has(id)) continue
      seen.add(id)
      out.push(tweet)
      added++
    }
    pages++
    if (!added) {
      stoppedBy = 'no new posts'
      break
    }
    const cursor = bottomCursor(data)
    if (!cursor) {
      stoppedBy = 'no further pages'
      break
    }
    query = {...query, cursor}
  }
  if (!stoppedBy && pages >= MAX_PAGES) stoppedBy = 'page limit'
  return {tweets: out, pages, stoppedBy}
}

export async function buildCircle(handle: string, creds?: Creds): Promise<CircleData> {
  const username = handle.replace(/^@/, '').trim()
  if (!/^\w{1,15}$/.test(username)) throw new XError('bad username', 400)
  if (!creds?.authToken || !creds?.ct0) throw new XError('sign in required', 401)
  await loadAssets()

  const userData = await firstOk('UserByScreenName', {screen_name: username, withSafetyModeUserFields: true}, creds)
  const u = userData?.user?.result
  if (!u || u.__typename !== 'User') throw new XError('account not found', 404)

  const me = {
    id: u.rest_id,
    username: u.core?.screen_name || username,
    name: u.core?.name,
    avatar: u.avatar?.image_url?.replace('_normal.', '_400x400.'),
  }

  const vars = {
    userId: me.id,
    count: PAGE_SIZE,
    includePromotedContent: false,
    withQuickPromoteEligibilityTweetFields: true,
    withVoice: true,
    withV2Timeline: true,
  }

  const users = new Map<string, CircleUser>()
  const events: CircleEvent[] = []
  const coverage = {tweets: 0, replies: 0, mentions: 0, quotes: 0, reposts: 0}

  const partners = new Map<string, {id?: string; name: string}>()
  const quotedIds = new Set<string>()

  const own = await readTimeline('UserTweets', vars, creds)
  const tweets = own.tweets
  coverage.tweets = tweets.length

  // The replies timeline carries the strongest signal, so it is read the same
  // way: page by page, with the same bounds.
  const session: CircleData['session'] = 'cookie'
  const replyTimeline: CircleData['replyTimeline'] = {status: 'unavailable', tweets: 0}
  let replyTweets: any[] = []
  let replyPages = 0
  let replyStoppedBy: string | undefined
  try {
    const withReplies = await readTimeline('UserTweetsAndReplies', {...vars, withCommunity: true}, creds)
    replyTweets = ownTweets([withReplies.tweets], me.id)
    replyPages = withReplies.pages
    replyStoppedBy = withReplies.stoppedBy
    replyTimeline.tweets = replyTweets.length
    replyTimeline.status = replyTweets.length ? 'ok' : 'empty'
  } catch (error) {
    replyTimeline.status = 'error'
    replyTimeline.reason = error instanceof XError ? `http_${error.status}` : 'invalid_or_unreachable'
  }

  const absorb = (list: any[], withReply: boolean) => {
    for (const raw of list) {
      const l = raw.legacy
      const target = replyTarget(raw)
      if (target.id && String(target.id) !== me.id) {
        coverage.replies++
        partners.set(String(target.id), {id: String(target.id), name: target.name})
        events.push({id: String(target.id), type: 'reply', date: Date.parse(l.created_at)})
      }
      const rt = /^RT @(\w+):/.exec(l.full_text || '')
      const mentions = l.entities?.user_mentions || []
      if (mentions.length) {
        coverage.mentions++
        for (const m of mentions.filter((m: any) => m.id_str !== target.id && m.id_str !== me.id && m.screen_name?.toLowerCase() !== rt?.[1].toLowerCase())) {
          partners.set(m.id_str, {id: m.id_str, name: m.screen_name})
          events.push({id: m.id_str, type: 'mention', date: Date.parse(l.created_at)})
        }
      }
      if (rt) {
        coverage.reposts++
        partners.set(rt[1], {id: undefined, name: rt[1]})
        events.push({id: rt[1], type: 'repost', date: Date.parse(l.created_at)})
      }
      if (l.quoted_status_id_str) {
        coverage.quotes++
        const quoted = raw.quoted_status_result?.result || raw.core?.quoted_status_result?.result
        const q = quoted?.tweet || quoted
        const qid = q?.legacy?.user_id_str
        const qname = q?.core?.user_results?.result?.core?.screen_name || q?.legacy?.screen_name
        if (qid) {
          partners.set(qid, {id: qid, name: qname})
          events.push({id: qid, type: 'quote', date: Date.parse(l.created_at)})
        } else {
          // The quoted tweet is not expanded in a timeline response. Keep the
          // tweet id; the author is resolved afterwards.
          const qidOnly = l.quoted_status_id_str
          quotedIds.add(qidOnly)
          partners.set(qidOnly, {id: undefined, name: ''})
          events.push({id: qidOnly, type: 'quote', date: Date.parse(l.created_at)})
        }
      }
    }
  }
  const merged = ownTweets([replyTweets, tweets], me.id)
  coverage.tweets = merged.length
  for (const tweet of merged) {
    const start = events.length
    absorb([tweet], true)
    for (const event of events.slice(start)) event.tweetId = tweet.rest_id || tweet.legacy.id_str
  }

  // Resolve a partner's profile so the circle can show a real avatar. A profile
  // lookup is one request per person, so only the busiest partners get one.
  const counts = new Map<string, number>()
  for (const e of events) counts.set(e.id, (counts.get(e.id) || 0) + 1)

  const rank = (p: {id?: string; name: string}, key: string) => counts.get(key) || 0
  const candidates = [...partners.entries()]
    .filter(([, p]) => p.name)
    .sort((a, b) => rank(b[1], b[0]) - rank(a[1], a[0]))
    .slice(0, 60)

  const lookup = async (key: string, p: {id?: string; name: string}) => {
    // Avatar/profile failures must not discard an already identified partner.
    if (p.id && /^\w{1,15}$/.test(p.name)) users.set(p.id, {id: p.id, username: p.name})
    const cached = profileCache.get(p.name.toLowerCase())
    if (cached) {
      p.id = cached.id
      users.set(cached.id, cached)
      return
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const d = await firstOk('UserByScreenName', {screen_name: p.name, withSafetyModeUserFields: true}, creds)
        const r = d?.user?.result
        if (!r?.rest_id) return
        const id = r.rest_id
        const entry: CircleUser = {
          id,
          username: r.core?.screen_name || p.name,
          avatar: r.avatar?.image_url?.replace('_normal.', '_400x400.'),
        }
        p.id = id
        users.set(id, entry)
        profileCache.set(p.name.toLowerCase(), entry)
        return
      } catch {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
      }
    }
  }
  for (let i = 0; i < candidates.length; i += 6) {
    await Promise.all(candidates.slice(i, i + 6).map(([key, p]) => lookup(key, p)))
  }

  // A quote points at a tweet id, not a person. One detail read per quote
  // finds the author of the quoted tweet.
  const quoteList = [...quotedIds].slice(0, 24)
  for (const qid of quoteList) {
    try {
      const detail = await tweetDetail(qid, creds)
      for (const raw of detail) {
        const l = raw.legacy
        if (l.id_str !== qid) continue
        const id = l.user_id_str
        const name = raw.core?.user_results?.result?.core?.screen_name
        if (!id) continue
        const p = partners.get(qid)
        if (p) {
          p.id = id
          p.name = name || p.name
        }
        for (const ev of events) if (ev.id === qid && ev.type === 'quote') ev.id = id
        if (!users.has(id)) users.set(id, {id, username: name || id})
      }
    } catch {
      /* the quote keeps its tweet id */
    }
  }

  for (const [id, p] of partners) {
    if (p.id) {
      if (!users.has(p.id)) users.set(p.id, {id: p.id, username: p.name || p.id})
    } else if (p.name && !users.has(id)) {
      users.set(id, {id, username: p.name})
    }
  }

  const known = new Set(users.keys())
  for (const event of events) event.id = partners.get(event.id)?.id || event.id
  const seenEvents = new Set<string>()
  const weight = {reply: 3, quote: 2, mention: 1.5, repost: 1}
  const filteredEvents = events.sort((a, b) => weight[b.type] - weight[a.type]).filter((e) => {
    const key = JSON.stringify([e.tweetId, e.id])
    if (!known.has(e.id) || e.id === me.id || seenEvents.has(key)) return false
    seenEvents.add(key)
    return true
  })
  for (const [field, type] of [['replies', 'reply'], ['mentions', 'mention'], ['quotes', 'quote'], ['reposts', 'repost']] as const) {
    coverage[field] = new Set(filteredEvents.filter(e => e.type === type).map(e => e.tweetId)).size
  }
  return {
    me,
    users: [...users.values()].filter((x) => x.username),
    events: filteredEvents,
    coverage,
    session,
    replyTimeline,
    pages: {
      tweets: own.pages,
      replies: replyPages,
      requested: own.pages + replyPages,
      stoppedBy: own.stoppedBy === replyStoppedBy ? own.stoppedBy : `${own.stoppedBy || 'done'} / ${replyStoppedBy || 'done'}`,
    },
  }
}
