// Pure settings, scoring selection, scene geometry and SVG. Shared by preview,
// export and tests; no network access and no credential fields in this schema.
const editorPresets=[['spiral','阿基米德螺旋|Archimedean spiral'],['honeycomb','蜂巢六边形|Honeycomb'],['grid','方阵网格|Grid'],['rose','玫瑰花瓣|Rose petals'],['ellipses','多椭圆轨道|Elliptical orbits'],['tree','树形层级|Hierarchy'],['wave','波浪|Wave'],['doubleHelix','双螺旋|Double helix'],['bubbles','有机气泡簇|Organic bubbles']]
// [key, bilingual label, input type, default, min/options, max, step, applicable layouts]
const editorGroups=[
 ['背景与画布|Background & canvas',[
  ['background','背景方式|Background','select','solid','solid:纯色|Solid;linear:线性渐变|Linear gradient;radial:径向渐变|Radial gradient'],
  ['color','背景色 / HEX|Background / HEX','color','#ffffff'],['color2','渐变第二色|Second colour','color','#dddddd'],['gradientAngle','渐变角度|Gradient angle','range',45,0,360,1],
  ['backgroundImage','本地背景图（最大 8 MB）|Local image (max 8 MB)','image',''],['imageFit','背景图适配|Image fit','select','cover','cover:铺满|Cover;contain:完整显示|Contain'],['imageScale','背景图缩放 %|Image scale %','range',100,25,250,1],['imageX','背景图水平 %|Image X %','range',50,0,100,1],['imageY','背景图垂直 %|Image Y %','range',50,0,100,1],['imageOpacity','背景图不透明度 %|Image opacity %','range',100,0,100,1],
  ['texture','纹理|Texture','select','none','none:无|None;dots:点阵|Dots;grid:细网格|Grid;grain:纸张颗粒|Grain'],['textureDensity','纹理间距|Texture spacing','range',16,4,40,1],['textureOpacity','纹理强度 %|Texture strength %','range',12,0,60,1],
  ['ratio','画布比例|Aspect ratio','select','square','square:正方形 1:1|Square 1:1;landscape:横版 3:2|Landscape 3:2;portrait:竖版 2:3|Portrait 2:3'],['padding','边缘留白|Outer margin','range',16,0,100,1]
 ]],
 ['几何与头像|Geometry & avatars',[
  ['ringGap','环间距增量 %|Ring spacing delta %','range',0,-35,100,1],['diameter','头像直径（0 自动，上限受防重叠约束）|Avatar size (0 auto, collision-capped)','range',0,0,180,1],['centerDiameter','中心头像直径（0 自动）|Self size (0 auto)','range',0,0,240,1],['rotation','起始角度|Rotation','range',0,-180,180,1],['scale','整体缩放 %|Composition scale %','range',100,25,150,1],['offsetX','整体水平偏移|Composition X','range',0,-200,200,1],['offsetY','整体垂直偏移|Composition Y','range',0,-200,200,1],['showSelf','显示中心头像|Show self','checkbox',true],['guides','显示参考圆环线（随图导出）|Guide rings (included in export)','checkbox',false],
  ['shape','头像形状|Avatar shape','select','circle','circle:圆形|Circle;rounded:圆角方形|Rounded square;square:方形|Square'],['borderColor','头像描边颜色|Avatar border','color','#ffffff'],['borderWidth','描边粗细|Border width','range',0,0,8,.5],['avatarOpacity','头像不透明度 %|Avatar opacity %','range',100,0,100,1],['sizeBy','头像大小依据|Size by','select','uniform','uniform:统一大小|Uniform;rank:排名递减|Rank;score:得分递减|Score'],['minRatio','最小头像比例 %|Minimum size %','range',40,15,100,1],
  ['ringCount','环数（0 自动）|Ring count (0 auto)','range',0,0,8,1,'rings'],['capacities','各环人数（逗号分隔，剩余自动补环）|Ring capacities (comma-separated)','text','','',null,null,'rings'],['ellipse','椭圆扁率|Ellipse ratio','range',.6,.2,1,.05,'ellipses'],['tilt','轨道倾角|Orbit tilt','range',0,-180,180,1,'ellipses'],['turns','曲线圈数|Curve turns','range',3,1,8,.25,'spiral,wave,doubleHelix'],['clockwise','顺时针螺旋|Clockwise spiral','checkbox',true,null,null,null,'spiral'],['petals','花瓣数|Petals','range',5,2,12,1,'rose'],['columns','网格列数（0 自动）|Columns (0 auto)','range',0,0,16,1,'grid,honeycomb'],['branches','树形分支数|Branches','range',3,2,6,1,'tree'],['seed','固定随机种子|Random seed','range',1,1,100,1,'bubbles'],['drag','允许拖拽头像（方向键微调）|Drag avatars (arrow keys to nudge)','checkbox',false]
 ]],
 ['用户名与排名|Labels & ranks',[
  ['labelPosition','用户名位置|Label position','select','bottom','bottom:头像下方|Below;top:头像上方|Above;center:头像中部|Centre;left:头像左侧|Left;right:头像右侧|Right'],['labelLayer','用户名图层|Label layer','select','above','above:在头像上方|Above avatars;below:在头像下方|Behind avatars'],['labelSize','用户名字号|Label font size','range',11,6,28,1],['labelColor','文字颜色|Text colour','color','#222222'],['labelBold','粗体用户名|Bold labels','checkbox',false],['labelBackground','标签底色|Label background','color','#ffffff'],['labelOpacity','标签底色不透明度 %|Label background opacity %','range',85,0,100,1],['labelX','标签横向偏移|Label offset X','range',0,-80,80,1],['labelY','标签纵向偏移|Label offset Y','range',0,-80,80,1],['labelWidth','标签最大宽度|Maximum label width','range',100,30,220,1],['atPrefix','显示 @ 前缀|Show @ prefix','checkbox',true],['labelScope','标签显示范围|Label scope','select','all','all:全部成员|All;top:仅前 N 名|Top N;pinned:仅固定成员|Pinned only'],['labelTop','标签前 N 名|Label top N','range',10,1,100,1],['selfLabel','显示自己用户名|Show self label','checkbox',true],['avoidLabels','标签避让（拥挤时隐藏）|Avoid overlaps (hide if crowded)','checkbox',false],
  ['showRank','显示排名序号|Show rank badges','checkbox',false],['rankPosition','排名位置|Rank position','select','top-right','top-right:右上|Top right;top-left:左上|Top left;bottom-right:右下|Bottom right;bottom-left:左下|Bottom left'],['rankSize','排名徽章大小|Rank badge size','range',18,10,36,1],['rankPrefix','排名前缀|Rank prefix','select','#','#:井号 #|Hash #;none:无|None'],['rankColor','排名徽章底色|Rank badge colour','color','#20201e'],['podiumColor','前三名强调色|Top 3 colour','color','#a67823'],['metric','附加数据标签|Metric label','select','none','none:无|None;count:互动次数|Interactions;points:得分|Score']
 ]],
 ['数据筛选与排名|Data & ranking',[
  ['reply','计入回复|Include replies','checkbox',true],['mention','计入提及|Include mentions','checkbox',true],['quote','计入引用|Include quotes','checkbox',true],['repost','计入转发|Include reposts','checkbox',true],['days','时间范围（仅已读取数据）|Range (loaded data only)','select','all','all:全部已读取|All loaded;7:最近 7 天|Last 7 days;30:最近 30 天|Last 30 days;90:最近 90 天|Last 90 days;custom:自定义日期|Custom dates'],['from','起始日期（本地时间）|From (local time)','date',''],['to','结束日期（本地时间）|To (local time)','date',''],['ranking','排名依据（原计分不变）|Rank by (original score unchanged)','select','points','points:原加权得分|Original weighted score;count:互动次数|Interaction count;reply:回复信号得分|Reply signal;mention:提及信号得分|Mention signal;quote:引用信号得分|Quote signal;repost:转发信号得分|Repost signal']
 ]],
 ['海报文字|Poster text',[
  ['title','标题|Title','text',''],['subtitle','副标题|Subtitle','text',''],['signature','署名|Signature','text',''],['showDate','显示导出日期|Show date','checkbox',false],['showCount','显示圈内人数|Show people count','checkbox',false]
 ]],
 ['导出|Export',[
  ['exportScale','导出倍数|Export scale','select','4','1:1×;2:2×;3:3×;4:4×'],['format','图片格式|Image format','select','png','png:PNG;jpeg:JPG;webp:WebP'],['quality','JPG / WebP 质量 %|JPG / WebP quality %','range',92,40,100,1],['transparent','透明背景（PNG / WebP）|Transparent (PNG / WebP)','checkbox',false],['exportLabels','导出附带标签（仍遵循显隐设置）|Include visible labels','checkbox',true]
 ]]
]
const editorFields=editorGroups.flatMap(g=>g[1])
function editorDefaults(){return Object.fromEntries(editorFields.map(f=>[f[0],f[3]]))}
function sanitizeEditor(input){
  const out=editorDefaults();if(!input||typeof input!=='object')return out
  for(const [key,,type,def,min,max,step] of editorFields){
    const v=input[key];if(v===undefined)continue
    if(type==='checkbox'){if(typeof v==='boolean')out[key]=v}
    else if(type==='range'){if(Number.isFinite(+v)){const value=Math.min(max,Math.max(min,+v));out[key]=+(min+Math.round((value-min)/step)*step).toFixed(4)}}
    else if(type==='select'){if(min.split(';').some(s=>s.split(':')[0]===String(v)))out[key]=String(v)}
    else if(type==='color'){if(/^#[\da-f]{6}$/i.test(v))out[key]=v}
    else if(type==='image'){if(typeof v==='string'&&v.length<12000000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v))out[key]=v}
    else if(typeof v==='string')out[key]=v.slice(0,key==='capacities'?100:180)
  }
  return out
}
function editorScore(users,events,o,{now=Date.now(),safe=true,selfId}={}){
  const from=o.days==='custom'&&o.from?new Date(o.from+'T00:00:00').getTime():o.days!=='all'&&o.days!=='custom'?now-Number(o.days)*86400000:-Infinity
  const to=o.days==='custom'&&o.to?new Date(o.to+'T23:59:59.999').getTime():now
  const filtered=events.filter(e=>o[e.type]&&e.date>=from&&e.date<=to)
  const scored=scoreInteractions(users,filtered,{now,safe,selfId})
  const metric=u=>o.ranking==='count'?u.count:o.ranking==='points'?u.points:u.signals?.[o.ranking]||0
  return scored.sort((a,b)=>metric(b)-metric(a)||b.points-a.points||String(a.id).localeCompare(String(b.id))).map((u,i)=>({...u,rank:i+1}))
}
function editorScene(me,people,size,kind,gap,o,manual={}){
  const width=o.ratio==='landscape'?900:600,height=o.ratio==='portrait'?900:600
  const top=o.title||o.subtitle?85:0,bottom=o.signature||o.showDate||o.showCount?45:0
  const available=Math.max(100,Math.min(width-2*o.padding,height-top-bottom-2*o.padding)),factor=available/600*o.scale/100
  const positions=minimalLayout(me,people,size,kind,gap,o).map(p=>{
    const d=p.d*factor,x=width/2+(p.x-300)*factor+o.offsetX,y=(height+top-bottom)/2+(p.y-300)*factor+o.offsetY
    const stored=Object.hasOwn(manual,p.u.id)?manual[p.u.id]:null,override=stored&&Number.isFinite(stored.x)&&Number.isFinite(stored.y)?stored:null
    // Manual positions are normalized to the canvas and intentionally allow overlap.
    return {...p,d,x:Math.max(d/2,Math.min(width-d/2,override?override.x*width:x)),y:Math.max(top+d/2,Math.min(height-bottom-d/2,override?override.y*height:y)),self:p.u.id===me.id}
  })
  return {width,height,positions,count:people.length,top,bottom}
}
const svgEscape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
function editorSvg(scene,o,{names=false,pins=[],exporting=false,sources={}}={}){
  const {width:w,height:h,positions}=scene,E=svgEscape
  const rect=(x,y,width,height,fill,extra='')=>`<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${E(fill)}" ${extra}/>`
  const text=(x,y,str,size,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" ${extra}>${E(str)}</text>`
  const transparent=exporting&&o.transparent&&o.format!=='jpeg'
  let defs='',background='',avatars='',labels='',badges=''
  const rad=o.gradientAngle*Math.PI/180,dx=Math.cos(rad)*50,dy=Math.sin(rad)*50
  defs+=`<linearGradient id="bg" x1="${50-dx}%" y1="${50-dy}%" x2="${50+dx}%" y2="${50+dy}%"><stop stop-color="${o.color}"/><stop offset="1" stop-color="${o.color2}"/></linearGradient><radialGradient id="rad"><stop stop-color="${o.color}"/><stop offset="1" stop-color="${o.color2}"/></radialGradient>`
  if(!transparent){
    background+=rect(0,0,w,h,o.background==='solid'?o.color:o.background==='linear'?'url(#bg)':'url(#rad)')
    if(o.backgroundImage){
      const iw=w*o.imageScale/100,ih=h*o.imageScale/100
      background+=`<image href="${E(o.backgroundImage)}" x="${(w-iw)/2+(o.imageX-50)*w/100}" y="${(h-ih)/2+(o.imageY-50)*h/100}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid ${o.imageFit==='cover'?'slice':'meet'}" opacity="${o.imageOpacity/100}"/>`
    }
    if(o.texture!=='none'){
      const d=o.textureDensity
      let marks=o.texture==='grid'?`<path d="M${d} 0H0V${d}" fill="none" stroke="#222" stroke-width=".5"/>`:o.texture==='dots'?'<circle cx="1" cy="1" r=".8" fill="#222"/>':Array.from({length:12},(_,i)=>`<circle cx="${(i*7.13)%d}" cy="${(i*i*3.77)%d}" r=".45" fill="#222"/>`).join('')
      defs+=`<pattern id="texture" width="${d}" height="${d}" patternUnits="userSpaceOnUse">${marks}</pattern>`
      background+=rect(0,0,w,h,'url(#texture)',`opacity="${o.textureOpacity/100}"`)
    }
  }
  if(o.guides)for(const r of [100,180,260])background+=`<circle cx="${w/2+o.offsetX}" cy="${(h+scene.top-scene.bottom)/2+o.offsetY}" r="${r*Math.min(w-2*o.padding,h-scene.top-scene.bottom-2*o.padding)/600*o.scale/100}" fill="none" stroke="${o.labelColor}" opacity=".2" stroke-width=".7"/>`
  const occupied=[]
  for(const [i,p] of positions.entries()){
    const {x,y,d,u,self}=p,left=x-d/2,top=y-d/2,r=o.shape==='circle'?d/2:o.shape==='rounded'?d*.18:0
    defs+=`<clipPath id="avatar${i}">${rect(left,top,d,d,'white',`rx="${r}"`)}</clipPath>`
    const src=sources[u.id]||u.src
    avatars+=`<g opacity="${o.avatarOpacity/100}">${rect(left,top,d,d,'#ddd',`rx="${r}"`)}${src?`<image href="${E(src)}" x="${left}" y="${top}" width="${d}" height="${d}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatar${i})"/>`:text(x,y+d*.14,(u.username||'?')[0].toUpperCase(),d*.4,'text-anchor="middle" fill="#222"')}${o.borderWidth?rect(left,top,d,d,'none',`rx="${r}" stroke="${o.borderColor}" stroke-width="${o.borderWidth}"`):''}</g>`
    const visible=(self?o.selfLabel:o.labelScope==='all'||o.labelScope==='top'&&u.rank<=o.labelTop||o.labelScope==='pinned'&&pins.includes(u.id))
    const drawLabels=!exporting||o.exportLabels
    if(drawLabels&&names&&visible){
      const maxChars=Math.max(2,Math.floor((o.labelWidth-8)/(o.labelSize*.61)))
      let name=(o.atPrefix?'@':'')+u.username
      if(name.length>maxChars)name=name.slice(0,maxChars-1)+'…'
      const bw=Math.min(o.labelWidth,name.length*o.labelSize*.61+8),bh=o.labelSize+8
      let lx=x-bw/2+o.labelX,ly=(o.labelPosition==='top'?top-bh-3:o.labelPosition==='center'?y-bh/2:y+d/2+3)+o.labelY
      if(o.labelPosition==='left'){lx=left-bw-3+o.labelX;ly=y-bh/2+o.labelY}
      if(o.labelPosition==='right'){lx=x+d/2+3+o.labelX;ly=y-bh/2+o.labelY}
      const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
      let box
      for(const shift of o.avoidLabels?[0,bh+2,-bh-2,2*(bh+2),-2*(bh+2)]:[0]){
        const candidate={x:Math.max(0,Math.min(w-bw,lx)),y:Math.max(0,Math.min(h-bh,ly+shift)),w:bw,h:bh}
        if(!o.avoidLabels||!occupied.some(b=>overlap(candidate,b))){box=candidate;break}
      }
      if(box){occupied.push(box);labels+=`<g data-label="${E(u.id)}">${rect(box.x,box.y,bw,bh,o.labelBackground,`rx="2" opacity="${o.labelOpacity/100}"`)}${text(box.x+bw/2,box.y+o.labelSize+2,name,o.labelSize,`text-anchor="middle" fill="${o.labelColor}" font-weight="${o.labelBold?700:400}"`)}</g>`}
    }
    if(drawLabels&&!self&&o.showRank){
      const rr=o.rankSize/2,bx=x+(o.rankPosition.endsWith('right')?1:-1)*d*.36,by=y+(o.rankPosition.startsWith('bottom')?1:-1)*d*.36
      const label=(o.rankPrefix==='none'?'':o.rankPrefix)+u.rank
      badges+=`<g data-rank="${u.rank}"><circle cx="${bx}" cy="${by}" r="${rr}" fill="${u.rank<=3?o.podiumColor:o.rankColor}"/>${text(bx,by+rr*.32,label,Math.min(rr,rr*2/Math.max(2,label.length)*1.5),'text-anchor="middle" fill="white"')}</g>`
    }
    if(drawLabels&&!self&&o.metric!=='none')badges+=text(x,y+d/2+o.labelSize+24,o.metric==='count'?`${u.count}`:Number(u.points||0).toFixed(1),o.labelSize,`text-anchor="middle" fill="${o.labelColor}"`)
  }
  const poster=text(w/2,36,o.title,25,`text-anchor="middle" fill="${o.labelColor}" font-weight="600"`)+text(w/2,62,o.subtitle,12,`text-anchor="middle" fill="${o.labelColor}"`)+text(w/2,h-18,[o.signature,o.showDate?new Date().toLocaleDateString('sv-SE'):'',o.showCount?`${scene.count} people`:''].filter(Boolean).join(' · '),11,`text-anchor="middle" fill="${o.labelColor}"`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, sans-serif"><defs>${defs}</defs>${background}${o.labelLayer==='below'?labels:''}${avatars}${o.labelLayer==='above'?labels:''}${badges}${poster}</svg>`
}
