// Real-network check. Credentials are read from a private file, never a URL,
// command-line value, log, or repository fixture.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [base,username,secretPath]=process.argv.slice(2)
if(!base||!/^@?\w{1,15}$/.test(username||'')||!secretPath){
  console.error('Usage: node tests/verify-replies.mjs http://127.0.0.1:3231 username PRIVATE_JSON_FILE')
  process.exit(2)
}
const {authToken,ct0}=JSON.parse((await readFile(secretPath,'utf8')).replace(/^\uFEFF/,''))
assert.ok(typeof authToken==='string'&&authToken&&typeof ct0==='string'&&ct0,'Credentials file must contain authToken and ct0')
const response=await fetch(new URL('/api/circle',base),{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({name:username,authToken,ct0}),signal:AbortSignal.timeout(240000),
})
const result=await response.json()
// Only explicit safe fields are printed. Never print an upstream response body.
console.log(JSON.stringify({httpStatus:response.status,session:result.session,replyTimeline:result.replyTimeline,coverage:result.coverage},null,2))
assert.equal(response.status,200,'Circle request failed')
assert.equal(result.session,'cookie','Not using cookie session')
assert.equal(result.replyTimeline?.status,'ok','Real reply timeline has not been verified')
assert.ok(result.coverage?.replies>0,'No usable replies in current batch; choose an account with recent replies')
assert.ok(result.events.some(e=>e.type==='reply'&&e.tweetId),'No reply events reached the client')
assert.equal(new Set(result.events.map(e=>JSON.stringify([e.tweetId,e.id]))).size,result.events.length,'Duplicate interactions')
assert.ok(result.events.every(e=>e.id!==result.me.id),'Self interactions')
console.log('REAL reply timeline verified (current batch only)')
