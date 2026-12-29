import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const layout=vm.runInNewContext(readFileSync(new URL('../layout-minimal.js',import.meta.url),'utf8')+';minimalLayout')
for(const kind of ['rings','flower','rays','core'])test(kind+' fits sparse and full circles without overlaps',()=>{
  for(const size of [8,16,24,36,50,75,100])for(let n=1;n<=size;n++)for(const gap of [0,14]){
    const people=Array.from({length:n},(_,id)=>({id,signals:{reply:1,mention:0,quote:0,repost:0}}))
    const result=layout({},people,size,kind,gap)
    assert.equal(new Set(result.map(p=>p.u)).size,n+1)
    for(const p of result){
      assert.ok(p.d>0&&p.d/2<=Math.min(p.x,p.y,600-p.x,600-p.y))
      for(const q of result)if(q!==p)assert.ok(Math.hypot(q.x-p.x,q.y-p.y)+1e-6>=(p.d+q.d)/2)
    }
  }
})
