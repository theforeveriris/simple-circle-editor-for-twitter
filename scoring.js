// Shared by the standalone page and the node tests. No framework dependency.
function scoreInteractions(users, events, {now=Date.now(),safe=true,selfId}={}) {
  const map=new Map(users.map(u=>[u.id,{...u,points:0,count:0,days:new Map()}]))
  const weights={reply:3,quote:2,mention:1.5,repost:1},seen=new Set()
  // Recent replies get the full allowance first, regardless of API/archive order.
  const ordered=events.filter(e=>Number.isFinite(e.date)&&e.date<=now&&weights[e.type])
    .slice().sort((a,b)=>b.date-a.date||String(a.tweetId||'').localeCompare(String(b.tweetId||''))||weights[b.type]-weights[a.type])
  for(const e of ordered){
    const u=map.get(e.id);if(!u||e.id===selfId)continue
    if(e.tweetId){const key=JSON.stringify([e.tweetId,e.id]);if(seen.has(key))continue;seen.add(key)}
    let weight=weights[e.type]
    if(e.type==='reply'){
      const day=Math.floor(e.date/86400000),n=u.days.get(day)||0
      u.days.set(day,n+1)
      if(safe)weight=n<3?3:n<6?1:n<10?.5:.1
    }
    const points=weight*2**(-(now-e.date)/2592000000)
    u.points+=points;u.count++
    u.signals??={reply:0,mention:0,quote:0,repost:0}
    u.signals[e.type]+=points
  }
  return [...map.values()].filter(u=>u.count)
    .map(u=>{
      // The strongest kind of interaction, used by the quadrant layout.
      const order=['reply','quote','mention','repost']
      const mainType=order.find(type=>u.signals?.[type]>0)||'mention'
      return {...u,mainType}
    })
    .sort((a,b)=>b.points-a.points||String(a.id).localeCompare(String(b.id)))
}
