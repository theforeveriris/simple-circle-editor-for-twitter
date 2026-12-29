import {fetch as undiciFetch, ProxyAgent} from 'undici'

// Some networks need a proxy to reach pbs.twimg.com and x.com.
//
// Node's built-in fetch keeps its own dispatcher and ignores undici's global
// one, so the proxy has to be passed per request. Everything that talks to the
// network goes through netFetch, which attaches the agent when one is set.
const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.https_proxy || process.env.http_proxy
const agent = proxy ? new ProxyAgent(proxy) : undefined

export const hasProxy = Boolean(proxy)

export function netFetch(input: string | URL, init: RequestInit = {}) {
  return undiciFetch(input as string, {...init, dispatcher: agent} as Parameters<typeof undiciFetch>[1])
}
