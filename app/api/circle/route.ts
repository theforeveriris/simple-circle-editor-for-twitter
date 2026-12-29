import {buildCircle, XError} from '@/lib/x'
import {NextRequest} from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  let input: any
  try {
    input = await request.json()
  } catch {
    return Response.json({error: '请求格式不正确|Invalid request'}, {status: 400})
  }
  const authToken = typeof input?.authToken === 'string' ? input.authToken.trim() : ''
  const ct0 = typeof input?.ct0 === 'string' ? input.ct0.trim() : ''
  if (!input || typeof input.name !== 'string') {
    return Response.json({error: '请填写用户名|Please enter a username'}, {status: 400})
  }
  // Both credentials are required: without them the reply timeline cannot be
  // read at all, so a partial or empty sign-in is refused rather than silently
  // downgraded to a guest session.
  if (!authToken || !ct0) {
    return Response.json({error: '需要 auth_token 与 ct0|auth_token and ct0 are required'}, {status: 401})
  }
  if (/[\r\n;]/.test(authToken + ct0)) {
    return Response.json({error: '登录信息格式不正确|Invalid sign-in values'}, {status: 400})
  }
  return respond(input.name, {authToken, ct0})
}

// Credentials never travel in the query string.
export async function GET(request: NextRequest) {
  return Response.json({error: '请使用 POST 提交登录信息|Use POST for sign-in'}, {status: 405})
}

async function respond(name: string, creds?: {authToken: string; ct0: string}) {
  const headers = {'Cache-Control': 'no-store'}
  try {
    const data = await buildCircle(name, creds)
    return Response.json(data, {headers})
  } catch (e) {
    if (e instanceof XError) {
      const messages: Record<number, string> = {
        400: '用户名格式不正确|Invalid username',
        401: '需要登录：请填写 auth_token 与 ct0|Sign-in required: provide auth_token and ct0',
        404: '找不到该账号|Account not found',
        429: '请求过于频繁，请稍后再试|Rate limited, try again later',
        502: 'X 接口暂时不可用|X is unavailable right now',
      }
      const status = e.status >= 400 && e.status <= 599 ? e.status : 502
      return Response.json({error: messages[e.status] || '无法生成|Cannot generate'}, {status, headers})
    }
    return Response.json({error: '无法生成|Cannot generate'}, {status: 500, headers})
  }
}
