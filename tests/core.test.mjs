import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {collectTweets, ownTweets, replyTarget} from '../lib/timeline.mjs'

const {scoreInteractions}=vm.runInNewContext(readFileSync(new URL('../scoring.js',import.meta.url),'utf8')+';({scoreInteractions})')
const date='2026-12-01T00:00:00Z', now=Date.parse(date)
const tweet=(id,author='me')=>({rest_id:id,legacy:{id_str:id,user_id_str:author,created_at:date}})
const item=t=>({tweet_results:{result:t}})
const timeline=(instructions)=>({user:{result:{timeline:{timeline:{instructions}}}}})

test('timeline parses direct entries, modules, visibility wrappers and replacement entries',()=>{
  const a=tweet('1'),b=tweet('2'),c=tweet('3')
  const data=timeline([
    {entries:[{content:{itemContent:item(a)}},{content:{items:[{item:{itemContent:item({__typename:'TweetWithVisibilityResults',tweet:b})}}]}}]},
    {entry:{content:{itemContent:item(c)}}},
  ])
  assert.deepEqual(collectTweets(data).map(t=>t.rest_id),['1','2','3'])
})
test('timeline recognizes valid empty and rejects malformed data',()=>{
  assert.deepEqual(collectTweets(timeline([])),[])
  assert.throws(()=>collectTweets({user:{result:{}}}),/Unrecognized/)
  assert.deepEqual(collectTweets({user:{result:{timeline_v2:{timeline:{instructions:[]}}}}}),[])
})
test('only own valid tweets are counted once across timelines',()=>{
  assert.deepEqual(ownTweets([[tweet('1'),tweet('2','someone')],[tweet('1'),tweet('3')]],'me').map(t=>t.rest_id),['1','3'])
  assert.equal(ownTweets([[{...tweet('4'),legacy:{user_id_str:'me',created_at:'bad'}}]],'me').length,0)
})
test('reply target supports string id and legacy screen name',()=>{
  assert.deepEqual(replyTarget({legacy:{in_reply_to_user_id_str:'123',in_reply_to_screen_name:'friend'}}),{id:'123',name:'friend'})
  assert.equal(replyTarget({legacy:{in_reply_to_user_id:'456'}}).id,'456')
})
test('promoted entries and nested quoted tweets do not become authored timeline entries',()=>{
  const outer={...tweet('outer'),quoted_status_result:{result:tweet('quote','other')}}
  const data=timeline([{entries:[{content:{itemContent:item(outer)}},{content:{promotedMetadata:{},itemContent:item(tweet('ad'))}}]}])
  assert.deepEqual(collectTweets(data).map(t=>t.rest_id),['outer'])
})
test('a quote can read its author from the top-level legacy response',()=>{
  const tweetWithQuote={...tweet('1'),quoted_status_result:{result:{rest_id:'q1',legacy:{user_id_str:'999',screen_name:'quoted-author'}}}}
  const data=timeline([{entries:[{content:{itemContent:item(tweetWithQuote)}}]}])
  assert.deepEqual(collectTweets(data).map(t=>t.rest_id),['1'])
})
const users=[{id:'friend',username:'friend'}]
const replies=n=>Array.from({length:n},(_,i)=>({id:'friend',type:'reply',date:now-i*1000,tweetId:String(i)}))
test('reply weights follow 3/1/0.5/0.1 tiers; safe mode can be disabled',()=>{
  const events=replies(11).map(e=>({...e,date:now}))
  assert.ok(Math.abs(scoreInteractions(users,events,{now})[0].points-14.1)<1e-10)
  assert.equal(scoreInteractions(users,events,{now,safe:false})[0].points,33)
})
test('score is order-independent, halves at 30 days, ignores invalid and future events',()=>{
  const events=replies(12)
  assert.equal(scoreInteractions(users,events,{now})[0].points,scoreInteractions(users,events.slice().reverse(),{now})[0].points)
  assert.equal(scoreInteractions(users,[{id:'friend',type:'reply',date:now-2592000000}],{now})[0].points,1.5)
  assert.equal(scoreInteractions(users,[{id:'friend',type:'reply',date:NaN},{id:'friend',type:'reply',date:now+1}],{now}).length,0)
})
test('reply allowance is per person per UTC day and stronger signal replaces duplicate mention',()=>{
  const events=[...replies(4).map(e=>({...e,date:now})),{id:'friend',type:'reply',date:now-86400000,tweetId:'older'}]
  assert.ok(scoreInteractions(users,events,{now})[0].points>12)
  const duplicate=[{id:'friend',type:'reply',date:now,tweetId:'same'},{id:'friend',type:'mention',date:now,tweetId:'same'}]
  assert.equal(scoreInteractions(users,duplicate,{now})[0].count,1)
  assert.equal(scoreInteractions(users,duplicate.reverse(),{now})[0].points,3)
})
test('one person’s reply burst does not reduce another person’s reply weight',()=>{
  const allUsers=[...users,{id:'second',username:'second'}]
  const events=[...replies(20),{id:'second',type:'reply',date:now,tweetId:'second-post'}]
  assert.equal(scoreInteractions(allUsers,events,{now}).find(u=>u.id==='second').points,3)
  assert.equal(scoreInteractions(allUsers,events,{now,selfId:'second'}).some(u=>u.id==='second'),false)
})
