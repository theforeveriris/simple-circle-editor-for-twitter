const $=s=>document.querySelector(s), el=(tag,cls='')=>Object.assign(document.createElement(tag),{className:cls})
const paths={upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',undo:'M3 11h11q7 0 7 7M8 6l-5 5 5 5',reset:'M3 10A9 9 0 1 1 4 17M3 4v6h6',shield:'M12 2l9 4q0 13-9 16Q3 19 3 6ZM8 12l3 3 5-6',click:'M7 7l6 15 2-6 6-2ZM3 3l1 1m5-3v2M1 9h2m11-5 2-2M4 14l-2 2',users:'M15 21v-2a6 5 0 0 0-12 0v2M9 3a4 4 0 1 0 .01 0M16 4q6 3 0 7m1 4q5 1 5 6',sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',spark:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',x:'M5 5l14 14M5 19 19 5'}
const icon=id=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
$('#logo').innerHTML=Array.from({length:8},(_,i)=>`<circle cx="20" cy="5.7" r="4.6" transform="rotate(${i*45} 20 20)"/>`).join('')+'<circle cx="20" cy="20" r="7"/>'
function initialTile(name,self=false){
  const gray=210+[...name].reduce((sum,c)=>sum+c.charCodeAt(0),0)%35
  const letter=svgEscape((name[0]||'?').toUpperCase())
  return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100"><rect width="100" height="100" fill="${self?'#111':'rgb('+gray+','+gray+','+gray+')'}"/><text x="50" y="67" font-family="Arial" font-size="48" fill="${self?'white':'#222'}" text-anchor="middle">${letter}</text></svg>`)
}
let en=false,mode='demo',size=50,bg='#ffffff',historyStack=[],prefs,ranked=[],layout=[],active, timer, coverage=null,replyState=null
const t=s=>s.split('|')[+en]||s.split('|')[0], text=(sel,s)=>$(sel).textContent=t(s)
const action=(s,fn)=>{const b=el('button');b.textContent=t(s);b.onclick=fn;return b}
const modal=$('dialog'),body=$('article')
function show(title,message=''){text('h2',title);body.textContent=t(message);modal.showModal()}
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
function notify(msg){text('#toast',msg);$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3100)}
const demo={me:{id:'demo',username:'mycircle',src:initialTile('M',true)},users:[],events:[]}
const handles='Milo Luna Noah Yuki Finn Momo Olive Leo Nora Max Coco Kiki Aki Hugo Mia Taro Lin Rain Ren Pico Maya June Tom Rui Chris Sky Zen Mio Haku Felix Rina Eva Sora MiloCat Theo Lisa Zoe Kai Sol Woody Yuna Ron Ray Bell May Neo Nico Vivi Joy Allen Wing Nana Robin Candy Jean Axel Reed Mo Alex Ben Neil Uma Yuri Cherry Dean Rick Lucy Lynn Wendy Andy Evaa Eden Hazel Layla Ash Pine Hope Summer Jade Ari'.split(' ')
handles.forEach((username,i)=>{
  const id='d'+i;demo.users.push({id,username,src:initialTile(username)})
  for(let j=0;j<82-i;j++)demo.events.push({id,type:i===14?'reply':['reply','mention','repost','quote'][j%4],date:Date.now()-86400000*(i===14?0:j%13)})
})
try{localStorage.removeItem('circle:creds')}catch{}
let signedIn=false
const creds=()=>({authToken:$('#auth').value.trim(),ct0:$('#csrf').value.trim()})
function setSession(ok){
  signedIn=ok
  for(const sel of ['#importer','#logout'])$(sel).hidden=!ok
  $('#file').disabled=!ok
  $('#connection').dataset.connected=String(ok)
  if(!ok&&active&&mode!=='demo')load(demo,'demo')
}
async function checkSession(){
  return signedIn
}
$('#logout').onclick=()=>{ $('#auth').value='';$('#csrf').value='';setSession(false) }
$('#auth').oninput=$('#csrf').oninput=()=>setSession(false)
const storageKey=()=>`circle:1:${mode}:${active.me.id}`
function load(data,kind){
  manualPositions={};editorHistory=[]
  coverage=data.coverage||null;replyState=data.replyTimeline||null
  active=data;mode=kind;historyStack=[];prefs={hidden:[],blocked:[],pins:[]}
  try{const saved=JSON.parse(localStorage.getItem(storageKey()));if(Array.isArray(saved))prefs.blocked=saved.filter(x=>typeof x==='string')}catch{}
  $('#search').value='';$('#filter').value='all';render()
}
function savePrefs(){try{localStorage.setItem(storageKey(),JSON.stringify(prefs.blocked))}catch{notify('当前浏览器无法保存排除名单|Storage unavailable')}}
function edit(fn){historyStack.push(structuredClone(prefs));fn();savePrefs();render();modal.close()}
$('#undo').onclick=()=>{if(!historyStack.length)return;prefs=historyStack.pop();savePrefs();render()}
$('#reset').onclick=()=>edit(()=>{prefs.hidden=[];prefs.pins=[]})
function score(){
  const scored=editorScore(active.users,active.events,editorOptions,{safe:$('#safe').checked,selfId:active.me.id})
  const priority=u=>prefs.pins.includes(u.id)?prefs.pins.indexOf(u.id):Infinity
  return scored.sort((a,b)=>priority(a)-priority(b)||a.rank-b.rank)
}
const excluded=id=>prefs.hidden.includes(id)||prefs.blocked.includes(id)
function inspect(u){
  const id=u.id,pin=prefs.pins.includes(id)
  show('@'+u.username);if(u.src)body.append(Object.assign(el('img'),{src:u.src}))
  const add=(title,fn)=>body.append(action(title,()=>edit(fn)))
  const remove=key=>prefs[key]=prefs[key].filter(x=>x!==id)
  body.append(`${t('互动|Interactions')} ${u.count}　·　${t('得分|Score')} ${+u.points.toFixed(1)}`)
  if(excluded(id))add('恢复成员|Restore',()=>{remove('hidden');remove('blocked')})
  else{
    add('从本次互动圈移除|Remove from this circle',()=>{remove('pins');prefs.hidden.push(id)})
    add('永久排除（此浏览器）|Always hide in this browser',()=>{remove('pins');prefs.blocked.push(id)})
    add(pin?'取消固定|Unpin':'固定到内圈|Pin to inner ring',()=>{if(pin)remove('pins');else{prefs.pins.unshift(id);prefs.pins.length=Math.min(8,prefs.pins.length)}})
  }
}
function memberList(){
  const list=$('#list');list.replaceChildren()
  for(const u of ranked){
    if(!u.username.toLowerCase().includes($('#search').value.toLowerCase().replace(/^@/,'')))continue
    if($('#filter').value==='hidden'&&!excluded(u.id))continue
    const b=action('@'+u.username,()=>inspect(u));b.className='person'
    if(u.src)b.prepend(Object.assign(el('img'),{src:u.src}))
    const status=el('span');status.textContent=t(prefs.blocked.includes(u.id)?'已排除|Excluded':prefs.hidden.includes(u.id)?'已移除|Removed':prefs.pins.includes(u.id)?'已固定|Pinned':`${u.count} 次|${u.count} events`);b.append(status);list.append(b)
  }
  if(!list.children.length)text('#list','没有匹配的成员|No matches')
}
const palette=['#ffffff','#f3f3f3','#dddddd','#777777','#333333','#111111']
function render(){
  $('#sample-note').hidden=mode!=='demo'
  const label=mode==='demo'?'示例数据|Demo':mode==='file'?'本地导入|Imported':'@'+active.me.username
  text('#source',label)
  if(coverage)applyCoverage(coverage)
  $('#coverage').hidden=!replyState
  if(replyState){
    const pages=active.pages
    const info=replyState.status==='ok'?'回复时间线已读取|Reply timeline read':replyState.status==='empty'?'回复时间线为空，结果可能不完整|Reply timeline empty; results may be incomplete':'回复读取失败，结果不完整|Replies failed; incomplete results'
    text('#coverage',info)
    if(pages)$('#coverage').textContent+=t(` · 帖子 ${pages.tweets} 页 / 含回复 ${pages.replies} 页| · Posts ${pages.tweets} pages / replies ${pages.replies} pages`)+(pages.stoppedBy?' · '+pages.stoppedBy:'')
  }
  $('#undo').disabled=!historyStack.length;$('#reset').disabled=!prefs.hidden.length&&!prefs.pins.length
  ranked=score();memberList()
  const shown=ranked.filter(u=>!excluded(u.id)).slice(0,size)
  $('#portrait-count').textContent=shown.length
  const orbit=$('#orbit');orbit.replaceChildren();$('#stage').style.backgroundColor='transparent'
  const gap=+$('#gap').value;text('#px',gap+' px')
  const choices=(sel,items,val,set)=>$(sel).replaceChildren(...items.map(v=>{
    const color=sel==='#colors',b=action(color?'':String(v),()=>{set(v);render()});b.className=v===val?'on':'';b.setAttribute('aria-label',color?v:t(`${v} 人|${v} people`));b.setAttribute('aria-pressed',v===val);if(color)b.style.background=v;return b
  }))
  choices('#sizes',[8,16,24,36,50,75,100],size,v=>{pushEditorHistory();size=v;manualPositions={}});choices('#colors',palette,bg,v=>{pushEditorHistory();bg=v;editorOptions.color=v;syncEditorControls()})
  const kind=$('#layout').value
  $('#legend').hidden=kind!=='rays'
  renderEditorScene(shown,kind,gap)
}
function translate(){
  document.documentElement.lang=en?'en':'zh-CN'
  for(const node of document.querySelectorAll('[data-i],[data-t]')){
    const {i,t:label}=node.dataset
    node.innerHTML=(i?icon(i):'')+(label?t(label):node.id==='lang'?(en?'中文':'EN'):'')
  }
  $('#filter').replaceChildren(new Option(t('全部候选成员|All candidates'),'all'),new Option(t('已移除和永久排除|Hidden and excluded'),'hidden'))
  $('#search').placeholder=t('搜索用户名|Search username')
}
$('#lang').onclick=()=>{en=!en;translate();render()}
for(const id of ['settings','members'])$('#'+id).onclick=()=>{
  const open=$('#'+id).getAttribute('aria-expanded')!=='true'
  for(const [button,panel] of [['settings','options'],['members','manage']]){
    const visible=open&&id===button
    $('#'+panel).hidden=!visible;$('#'+button).setAttribute('aria-expanded',visible)
  }
}
$('#filter').onchange=$('#search').oninput=memberList
const valid=name=>typeof name==='string'&&/^\w{1,15}$/.test(name)
function normalize(raw,kind){
  const clean=u=>{
    if(!valid(u.username)||!u.id)throw Error()
    const src=kind==='live'&&u.avatar?'/api/avatar?url='+encodeURIComponent(u.avatar):undefined
    return {id:String(u.id),username:u.username,src}
  }
  const me=clean(raw.me),users=raw.users.map(clean),ids=new Set(users.map(u=>u.id))
  const events=raw.events.map(e=>({id:String(e.id),type:e.type,date:new Date(e.date).getTime(),tweetId:e.tweetId?String(e.tweetId):undefined})).filter(e=>Number.isFinite(e.date)&&ids.has(e.id)&&e.id!==me.id&&['reply','mention','repost','quote'].includes(e.type))
  if(!events.length)throw Error('empty')
  load({me,users,events,coverage:raw.coverage,pages:raw.pages,replyTimeline:raw.replyTimeline},kind);$('#name').value=me.username
}
function applyCoverage(c){
  if(!c)return
  const count=(n,zh,one,many)=>`${n} ${en?(n===1?one:many):zh}`
  const parts=[count(c.tweets,'帖','post','posts')]
  if(c.replies)parts.push(count(c.replies,'回复','reply','replies'))
  if(c.mentions)parts.push(count(c.mentions,'提及','mention','mentions'))
  if(c.quotes)parts.push(count(c.quotes,'引用','quote','quotes'))
  if(c.reposts)parts.push(count(c.reposts,'转发','repost','reposts'))
  $('#source').textContent='@'+active.me.username+' · '+parts.join(' · ')
  coverage=c
}
$('form').onsubmit=async e=>{
  e.preventDefault();const name=$('#name').value.replace(/^@/,'');if(!valid(name))return
  const credentials=creds()
  if(!credentials.authToken||!credentials.ct0)return
  const btn=$('#go'),label=btn.innerHTML;btn.disabled=true;btn.textContent=t('读取中…|Reading…');$('#importer').disabled=true
  try{
    const r=await fetch('/api/circle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,...credentials}),cache:'no-store'})
    if(r.status===401){setSession(false);notify('登录已过期|Session expired');return}
    if(r.status===403){show('无法读取|Access denied','请检查应用权限或账号可见性。|Check app permissions or account visibility.');return}
    const j=await r.json().catch(()=>({}))
    if(!r.ok){
      const msg={400:'用户名格式不正确|Invalid username',404:'找不到该账号|Account not found',429:'请求过于频繁，请稍后再试|Rate limited. Try again later.',502:'X 接口暂时不可用|X is unavailable right now'}
      show('无法生成|Cannot generate',j.error||msg[r.status]||'无法连接 X，请稍后再试|X is unavailable');return
    }
    normalize(j,'live');setSession(true)
  }catch(err){show('无法生成|Cannot generate',err.message==='empty'?'未找到可用互动|No interactions found':'请使用本地服务查询，或导入 tweets.js。|Use the local server or import tweets.js.')}
  finally{btn.innerHTML=label;btn.disabled=false;$('#importer').disabled=false}
}
function archive(rows){
  const username=$('#name').value.replace(/^@/,'');if(!valid(username))throw Error('name')
  const users=new Map(),events=[]
  for(const {tweet:p} of rows){
    if(!p)continue
    const seen=new Set(),add=(id,name,type)=>{
      if(!id||seen.has(id)||!valid(name)||name.toLowerCase()===username.toLowerCase())return
      seen.add(id);users.set(id,{id,username:name});events.push({id,type,date:p.created_at,tweetId:p.id_str||p.id})
    }
    add(p.in_reply_to_user_id_str,p.in_reply_to_screen_name,'reply')
    const rt=/^RT @(\w+):/i.exec(p.full_text)?.[1]
    for(const m of p.entities?.user_mentions||[])if(!rt||rt===m.screen_name)add(m.id_str,m.screen_name,rt?'repost':'mention')
  }
  return {me:{id:username.toLowerCase(),username},users:[...users.values()],events}
}
$('#importer').onclick=()=>{if(signedIn)$('#file').click()}
$('#file').onchange=async e=>{
  if(!signedIn||!await checkSession())return
  const file=e.target.files[0];if(!file)return;e.target.value=''
  try{
    const raw=JSON.parse((await file.text()).trim().replace(/^window\.YTD\.tweets?\.part\d+\s*=\s*/,'').replace(/;$/,''))
    normalize(Array.isArray(raw)?archive(raw):raw,'file')
  }catch(err){show('导入失败|Import failed',err.message==='name'?'请先填写自己的 X 用户名，再选择 tweets.js。|Enter your X username before importing tweets.js.':'请选择含有效互动的 tweets.js 或 MyCircle JSON 文件。|Choose tweets.js or MyCircle JSON with interactions.')}
}
// Editor startup follows in editor.js after all shared handlers exist.
if(location.search==='?login=failed'){notify('登录失败，请检查配置后重试|Sign-in failed');history.replaceState(null,'','/')}
