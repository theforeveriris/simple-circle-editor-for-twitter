import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const api=vm.runInNewContext(['scoring.js','layout-minimal.js','editor-model.js'].map(f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')).join('\n')+';({editorDefaults,sanitizeEditor,editorScore,editorScene,editorSvg,editorPresets,editorFields})')
const me={id:'self',username:'me'},people=Array.from({length:100},(_,i)=>({id:'u'+i,username:'friend'+i,rank:i+1,points:100-i,count:100-i,signals:{reply:i+1}}))
for(const kind of ['rings','flower','rays','core',...api.editorPresets.map(p=>p[0])])test(kind+' editor geometry is finite, deterministic, complete and bounded',()=>{
  for(const n of [0,1,8,24,50,100])for(const ratio of ['square','landscape','portrait']){
    const options={...api.editorDefaults(),ratio},a=api.editorScene(me,people.slice(0,n),100,kind,4,options),b=api.editorScene(me,people.slice(0,n),100,kind,4,options)
    assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(a.positions.length,n+1)
    assert.equal(new Set(a.positions.map(p=>p.u.id)).size,n+1)
    for(const p of a.positions){assert.ok(p.d>0&&Number.isFinite(p.x+p.y+p.d));assert.ok(p.x>=p.d/2-1e-8&&p.x<=a.width-p.d/2+1e-8);assert.ok(p.y>=p.d/2-1e-8&&p.y<=a.height-p.d/2+1e-8)}
    for(const p of a.positions)for(const q of a.positions)if(p!==q)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)+1e-6>=(p.d+q.d)/2,kind+' overlapping '+p.u.id+' '+q.u.id)
  }
})
test('geometry options and manual overrides affect the shared scene',()=>{
  const o=api.editorDefaults(),scene=api.editorScene(me,people.slice(0,8),8,'rings',4,o)
  const altered=api.editorScene(me,people.slice(0,8),8,'rings',4,{...o,ringCount:3,capacities:'2,3,3',rotation:60,ringGap:30,showSelf:false})
  assert.equal(altered.positions.length,8);assert.notEqual(scene.positions[1].x,altered.positions[0].x)
  const dragged=api.editorScene(me,people.slice(0,8),8,'rings',4,o,{u0:{x:.6,y:.4}})
  assert.equal(dragged.positions[1].x,360);assert.equal(dragged.positions[1].y,240)
})
test('extreme geometry stays finite and non-overlapping before manual zoom or dragging',()=>{
  for(const [kind] of [['rings'],['flower'],['core'],['rays'],...api.editorPresets])for(const showSelf of [true,false]){
    const options={...api.editorDefaults(),centerDiameter:240,diameter:180,ringGap:-35,rotation:147,showSelf,ringCount:8,columns:1,petals:12,branches:6,turns:8}
    const scene=api.editorScene(me,people,100,kind,14,options)
    for(const p of scene.positions){assert.ok(p.d>0&&Number.isFinite(p.x+p.y+p.d),kind);for(const q of scene.positions)if(p!==q)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)+1e-6>=(p.d+q.d)/2,kind+' overlaps')}
  }
})
test('schema rejects unknown keys, unsafe images, markup colour and invalid enums',()=>{
  const o=api.sanitizeEditor({authToken:'secret',ct0:'secret',labelSize:900,scale:-100,color:'"/><script/>',backgroundImage:'https://tracker',format:'exe',title:'<script>hi</script>'})
  assert.equal(o.authToken,undefined);assert.equal(o.ct0,undefined);assert.equal(o.labelSize,28);assert.equal(o.scale,25);assert.equal(o.backgroundImage,'');assert.equal(o.format,'png')
  const scene=api.editorScene(me,people.slice(0,1),8,'rings',4,o),svg=api.editorSvg(scene,o,{names:true})
  assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('&lt;script&gt;'))
})
test('default selection preserves weighted score; filters are applied to existing events only',()=>{
  const now=Date.now(),users=people.slice(0,3),events=[{id:'u0',type:'reply',date:now-1000},{id:'u1',type:'mention',date:now-1000},{id:'u2',type:'reply',date:now-40*86400000}]
  let o=api.editorDefaults(),a=api.editorScore(users,events,o,{now,selfId:'self'})
  assert.equal(a.length,3);assert.ok(Math.abs(a[0].points-3*2**(-1000/2592000000))<1e-8)
  a=api.editorScore(users,events,{...o,days:'7',reply:false},{now});assert.equal(a.length,1);assert.equal(a[0].id,'u1')
  a=api.editorScore(users,events,{...o,days:'custom',from:'2030-01-01',to:'2020-01-01'},{now});assert.equal(a.length,0)
})
test('rank is independent from pinned placement and export respects layers and transparency',()=>{
  const o={...api.editorDefaults(),showRank:true,labelLayer:'below',background:'linear',texture:'dots',title:'Test'},scene=api.editorScene(me,people.slice(0,3),8,'rings',4,o)
  const svg=api.editorSvg(scene,o,{names:true,pins:['u2']})
  assert.ok(svg.includes('data-rank="3"'));assert.ok(svg.indexOf('data-label="u0"')<svg.indexOf('<g opacity='))
  const trans=api.editorSvg(scene,{...o,transparent:true},{names:true,exporting:true})
  assert.ok(!trans.includes('fill="url(#bg)"'));assert.ok(!trans.includes('fill="url(#texture)"'))
  const jpg=api.editorSvg(scene,{...o,transparent:true,format:'jpeg'},{names:true,exporting:true});assert.ok(jpg.includes('fill="url(#bg)"'))
  const noLabels=api.editorSvg(scene,{...o,exportLabels:false},{names:true,exporting:true});assert.ok(!noLabels.includes('data-label='));assert.ok(!noLabels.includes('data-rank='));assert.ok(noLabels.includes('Test'))
})
test('all 81 fields have unique keys and sanitize to valid defaults',()=>{
  assert.equal(api.editorFields.length,81);assert.equal(new Set(api.editorFields.map(f=>f[0])).size,api.editorFields.length)
  assert.equal(JSON.stringify(api.sanitizeEditor(api.editorDefaults())),JSON.stringify(api.editorDefaults()))
})
