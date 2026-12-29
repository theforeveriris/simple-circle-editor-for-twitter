import {netFetch} from '@/lib/net'

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get('url') || ''
  if (!/^https:\/\/pbs\.twimg\.com\/profile_images\/[\w./-]+$/.test(url) || url.includes('..')) {
    return new Response(null, {status: 400})
  }
  try {
    const res = await netFetch(url.replace('_normal.', '_400x400.'), {redirect: 'error', signal: AbortSignal.timeout(15000)})
    const type = res.headers.get('content-type') || ''
    if (!res.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) return new Response(null, {status: 404})
    return new Response(res.body as ReadableStream, {headers: {'Content-Type': type, 'Cache-Control': 'public,max-age=86400'}})
  } catch {
    return new Response(null, {status: 502})
  }
}
