let editorOptions=editorDefaults(),manualPositions={},currentScene=null,editorHistory=[],editorReady=false,editorLast=null
const configKey='circle:visual:v1'
function editorSnapshot(){return {version:1,options:structuredClone(editorOptions),layout:$('#layout').value,size,gap:+$('#gap').value,names:$('#names').checked,safe:$('#safe').checked}}
function rememberEditor(){editorLast={...editorSnapshot(),manual:structuredClone(manualPositions)}}
function pushEditorHistory(){if(editorReady){editorHistory.push(structuredClone(editorLast));if(editorHistory.length>60)editorHistory.shift()}}
function applyEditorConfig(raw,{manual=false}={}){
  if(!raw||raw.version!==1||!raw.options||typeof raw.options!=='object')throw Error('Invalid config')
  const preset=[...$('#layout').options].some(o=>o.value===raw.layout)?raw.layout:'rings'
  editorOptions=sanitizeEditor(raw.options);bg=editorOptions.color
  $('#layout').value=preset;size=[8,16,24,36,50,75,100].includes(raw.size)?raw.size:50
  $('#gap').value=Number.isFinite(+raw.gap)?Math.max(0,Math.min(14,+raw.gap)):5
  $('#names').checked=raw.names===true;$('#safe').checked=raw.safe!==false
  manualPositions=manual?raw.manual||{}:{}
  syncEditorControls();render()
}
function syncEditorControls(){
  for(const [key,,type] of editorFields){
    const input=$('#ed-'+key);if(!input)continue
    if(type==='checkbox')input.checked=editorOptions[key]
    else if(type!=='image')input.value=editorOptions[key]
    const output=$('#out-'+key);if(output)output.textContent=editorOptions[key]
    const hex=$('#hex-'+key);if(hex)hex.value=editorOptions[key]
  }
  updateEditorVisibility()
}
function updateEditorVisibility(){
  const kind=$('#layout').value
  for(const [key,,,,,,,kinds] of editorFields){
    const row=$('#row-'+key);if(!row)continue
    row.hidden=!!kinds&&!kinds.split(',').includes(kind)
    if(key==='from'||key==='to')row.hidden=editorOptions.days!=='custom'
    if(key==='quality')row.hidden=editorOptions.format==='png'
    if(key==='transparent')row.hidden=editorOptions.format==='jpeg'
    if(key==='color2')row.hidden=editorOptions.background==='solid'
    if(key==='gradientAngle')row.hidden=editorOptions.background!=='linear'
    if(['imageFit','imageScale','imageX','imageY','imageOpacity'].includes(key))row.hidden=!editorOptions.backgroundImage
    if(key==='textureDensity'||key==='textureOpacity')row.hidden=editorOptions.texture==='none'
  }
  if($('#editor-image-note'))$('#editor-image-note').textContent=t(editorOptions.backgroundImage?'已载入本地图片|Local image loaded':'未选择图片|No image selected')
  $('#editor-undo').disabled=!editorHistory.length
  $('#editor-auto').disabled=!Object.keys(manualPositions).length
  $('#editor-export-info').textContent=t('透明导出会去掉底色、背景图和纹理；JPG 始终保留背景。缩放或拖动可有意产生重叠。|Transparent export omits background, image and texture. JPG always has a background. Scaling or dragging may intentionally overlap avatars.')
  const badDates=editorOptions.days==='custom'&&editorOptions.from&&editorOptions.to&&editorOptions.from>editorOptions.to
  $('#editor-data-note').textContent=t(badDates?'起始日期晚于结束日期，请调整（当前无结果）。|Start date is after end date; no results.':'筛选只作用于已读取的互动，不追加请求；排名依据改变排序，不改原加权公式。手动直径是上限，拥挤时会自动缩小。|Filters use loaded events only; ranking changes order, not the weighted formula. Avatar diameter is a cap; crowded layouts shrink it.')
}
function downloadEditorBlob(blob,name){
  const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function renderEditorScene(shown,kind,gap){
  currentScene=editorScene(active.me,shown,size,kind,gap,editorOptions,manualPositions);layout=currentScene.positions
  const {width,height}=currentScene,orbit=$('#orbit'),stage=$('#stage'),sources={}
  for(const p of layout)sources[p.u.id]=p.u.src||initialTile(p.u.username,p.self)
  const svg=()=>editorSvg(currentScene,editorOptions,{names:$('#names').checked,pins:prefs.pins,sources})
  stage.style.aspectRatio=`${width} / ${height}`
  orbit.innerHTML=svg();orbit.classList.add('editor-orbit')
  layout.forEach(p=>{
    const {u,x,y,d,self}=p,b=el(self?'div':'button',self?'face self':'face')
    b.title='@'+u.username;b.setAttribute('aria-label',b.title);b.dataset.id=u.id
    Object.assign(b.style,{left:x/width*100+'%',top:y/height*100+'%',width:d/width*100+'%',height:d/height*100+'%',borderRadius:editorOptions.shape==='circle'?'50%':editorOptions.shape==='rounded'?'18%':'0'})
    const img=el('img');img.alt='';img.draggable=false;img.src=sources[u.id]
    img.onerror=()=>{img.onerror=null;img.src=initialTile(u.username,self);sources[u.id]=img.src;if(orbit.contains(b))orbit.querySelector('svg').outerHTML=svg()};b.append(img)
    if(!self)b.onclick=()=>{if(!b.dataset.dragged)inspect(u)}
    if(editorOptions.drag){
      if(self){b.tabIndex=0;b.setAttribute('role','button')}
      b.classList.add('draggable');b.title+=t(' · 拖拽或方向键移动| · Drag or use arrow keys')
      let start=null,moved=false
      b.onpointerdown=e=>{if(e.button!==0)return;start={x:e.clientX,y:e.clientY,px:p.x,py:p.y};moved=false;b.dataset.dragged='';b.setPointerCapture(e.pointerId)}
      b.onpointermove=e=>{
        if(!start)return
        const box=orbit.getBoundingClientRect(),dx=(e.clientX-start.x)*width/box.width,dy=(e.clientY-start.y)*height/box.height
        if(!moved&&Math.hypot(dx,dy)<3)return
        if(!moved)pushEditorHistory();moved=true;b.dataset.dragged='true'
        p.x=Math.max(d/2,Math.min(width-d/2,start.px+dx));p.y=Math.max(d/2,Math.min(height-d/2,start.py+dy))
        manualPositions[u.id]={x:p.x/width,y:p.y/height}
        b.style.left=p.x/width*100+'%';b.style.top=p.y/height*100+'%'
        orbit.querySelector('svg').outerHTML=svg()
      }
      const finish=()=>{if(!start)return;start=null;if(moved){rememberEditor();updateEditorVisibility();setTimeout(()=>b.dataset.dragged='',0)}}
      b.onpointerup=finish;b.onpointercancel=finish;b.onlostpointercapture=finish
      b.onkeydown=e=>{
        const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return
        e.preventDefault();pushEditorHistory();const step=e.shiftKey?10:1
        manualPositions[u.id]={x:(p.x+delta[0]*step)/width,y:(p.y+delta[1]*step)/height};render()
        document.querySelector(`.face[data-id="${CSS.escape(u.id)}"]`)?.focus()
      }
    }
    orbit.append(b)
  })
  if(!shown.length){const empty=el('div','editor-empty');empty.textContent=t('没有符合筛选条件的成员|No members match the filters');orbit.append(empty)}
  if(editorReady){updateEditorVisibility();rememberEditor()}
}
function initEditor(){
  const options=$('#options'),mount=el('div');mount.id='editor-fields'
  const bilingual=(tag,className,copy)=>{const node=el(tag,className);node.dataset.t=copy;node.textContent=t(copy);return node}
  const heading=el('div','settings-heading')
  heading.append(bilingual('h2','','编辑海报|Edit portrait'),bilingual('p','','从常用调整开始，细节按需展开。|Start with the essentials. Open a section to refine.'))
  options.prepend(heading)
  const descriptions=['底色、材质与画幅|Colour, texture & proportions','构图、尺寸与微调|Composition, sizing & placement','文字样式与信息层级|Typography & information','互动来源与排序方式|Sources & sort order','标题、署名与日期|Title, signature & date','文件格式与输出质量|Format & output quality']
  const subgroups={background:'底色|Colour',backgroundImage:'背景图片|Background image',texture:'纸面纹理|Texture',ratio:'画幅|Canvas',ringGap:'构图与位置|Composition',shape:'头像样式|Avatars',ringCount:'圆环与微调|Rings & adjustments',labelPosition:'用户名样式|Label style',labelScope:'显示范围|Visibility',showRank:'排名与数据|Ranks & metrics',reply:'互动来源|Sources',days:'时间与排序|Period & order',title:'文字内容|Content',showDate:'附加信息|Additional details',exportScale:'文件设置|File settings',transparent:'输出选项|Output options'}
  for(const [index,[title,fields]] of editorGroups.entries()){
    const details=el('details','editor-section'),summary=el('summary'),number=el('span','section-number'),copy=el('span','section-copy')
    number.textContent=String(index+1).padStart(2,'0');number.setAttribute('aria-hidden','true')
    copy.append(bilingual('span','section-title',title),bilingual('span','section-description',descriptions[index]))
    summary.append(number,copy);details.append(summary)
    const grid=el('div','editor-controls');details.append(grid)
    let subgroup
    for(const [key,label,type,def,min,max,step] of fields){
      if(subgroups[key]||!subgroup){subgroup=el('fieldset','editor-subgroup');subgroup.append(bilingual('legend','',subgroups[key]||title));grid.append(subgroup)}
      const row=el('div','editor-field');row.id='row-'+key
      row.dataset.control=type
      const labelEl=el('label');labelEl.htmlFor='ed-'+key
      const parts=label.split('|').map(s=>{const match=s.match(/^(.*?)[（(](.*?)[）)]$/);return match?[match[1].trim(),match[2]]:[s,'']})
      labelEl.append(bilingual('span','field-title',parts.map(p=>p[0]).join('|')))
      if(parts.some(p=>p[1]))labelEl.append(bilingual('span','field-hint',parts.map(p=>p[1]).join('|')))
      let input
      if(type==='select'){
        input=el('select');for(const item of min.split(';')){const split=item.indexOf(':'),value=split<0?item:item.slice(0,split),label=split<0?item:item.slice(split+1),opt=new Option(t(label),value);opt.dataset.t=label;input.append(opt)}
      }else{input=el('input');input.type=type==='image'?'file':type;if(type==='range'){input.min=min;input.max=max;input.step=step}if(type==='text')input.maxLength=key==='capacities'?100:180}
      input.id='ed-'+key;row.append(labelEl,input)
      if(type==='image'){
        input.accept='image/png,image/jpeg,image/webp';const note=el('span');note.id='editor-image-note';row.append(note)
        const remove=action('移除背景图|Remove image',()=>{pushEditorHistory();editorOptions.backgroundImage='';input.value='';render()});remove.dataset.t='移除背景图|Remove image';remove.className='editor-small';row.append(remove)
        input.onchange=async()=>{
          const file=input.files[0];if(!file)return
          try{
            if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('size/type')
            const bitmap=await createImageBitmap(file);if(bitmap.width*bitmap.height>36000000){bitmap.close();throw Error('dimensions')}
            const factor=Math.min(1,2400/Math.max(bitmap.width,bitmap.height)),c=el('canvas');c.width=Math.round(bitmap.width*factor);c.height=Math.round(bitmap.height*factor);c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
            pushEditorHistory();editorOptions.backgroundImage=c.toDataURL('image/png');render()
          }catch{notify('图片读取失败：请选择 8 MB、3600 万像素以内的 PNG / JPG / WebP|Choose a PNG / JPG / WebP under 8 MB and 36 MP');input.value=''}
        }
      }else{
        const update=()=>{
          pushEditorHistory();editorOptions[key]=type==='checkbox'?input.checked:type==='range'?+input.value:input.value
          if(key==='color')bg=input.value
          if(type==='range')$('#out-'+key).textContent=input.value
          if(type==='color')$('#hex-'+key).value=input.value
          render()
        }
        input.addEventListener(type==='range'||type==='text'||type==='color'?'input':'change',update)
        if(type==='range'){const output=el('output');output.id='out-'+key;output.htmlFor=input.id;row.append(output)}
        if(type==='color'){
          const hex=el('input');hex.id='hex-'+key;hex.type='text';hex.maxLength=7;hex.pattern='#[0-9a-fA-F]{6}';hex.setAttribute('aria-label',t(label)+' HEX')
          hex.onchange=()=>{if(!/^#[0-9a-f]{6}$/i.test(hex.value)){hex.value=editorOptions[key];notify('请输入六位 HEX 色值|Enter a six-digit HEX colour');return}input.value=hex.value;update()};row.append(hex)
        }
      }
      subgroup.append(row)
    }
    if(title.startsWith('数据')){const note=el('p');note.id='editor-data-note';details.append(note)}
    if(title.startsWith('导出')){const note=el('p');note.id='editor-export-info';details.append(note)}
    mount.append(details)
  }
  const actions=el('div','editor-actions')
  const add=(id,title,fn)=>{const b=action(title,fn);b.id=id;b.dataset.t=title;actions.append(b)}
  add('editor-undo','撤销参数|Undo settings',()=>{const snapshot=editorHistory.pop();if(snapshot)applyEditorConfig(snapshot,{manual:true})})
  add('editor-reset','恢复默认参数|Reset settings',()=>{pushEditorHistory();applyEditorConfig({version:1,options:editorDefaults(),layout:'rings',size:50,gap:5,names:false,safe:true})})
  add('editor-auto','恢复自动布局|Reset positions',()=>{pushEditorHistory();manualPositions={};render()})
  add('editor-store','保存设置到本机|Save locally',()=>{try{localStorage.setItem(configKey,JSON.stringify(editorSnapshot()));notify('已保存视觉设置，不含凭据或互动数据|Visual settings saved without credentials or interactions')}catch{notify('保存失败，可能是图片过大或存储不可用；可导出配置文件|Storage unavailable or full; export a config instead')}})
  add('editor-load','读取本机设置|Load saved',()=>{try{const raw=JSON.parse(localStorage.getItem(configKey));if(!raw)throw Error();pushEditorHistory();applyEditorConfig(raw);notify('已读取设置|Settings loaded')}catch{notify('没有可用的已保存设置|No valid saved settings')}})
  add('editor-config-export','导出设置 JSON|Export config',()=>downloadEditorBlob(new Blob([JSON.stringify(editorSnapshot(),null,2)],{type:'application/json'}),'mycircle-settings.json'))
  const configFile=el('input');configFile.type='file';configFile.accept='.json,application/json';configFile.hidden=true;configFile.id='editor-config-file'
  add('editor-config-import','导入设置 JSON|Import config',()=>configFile.click());actions.append(configFile)
  configFile.onchange=async()=>{try{const file=configFile.files[0];if(!file)return;if(file.size>16*1024*1024)throw Error();const raw=JSON.parse(await file.text());if(raw.version!==1||!raw.options)throw Error();pushEditorHistory();applyEditorConfig(raw);notify('设置已导入|Settings imported')}catch{notify('无法导入：不是有效的 MyCircle 设置文件|Invalid MyCircle settings file')}finally{configFile.value=''}}
  const recovery=el('div','editor-recovery'),storage=el('div','editor-storage')
  recovery.append(bilingual('h3','','调整管理|Adjustments'),...['editor-undo','editor-reset','editor-auto'].map(id=>actions.querySelector('#'+id)))
  storage.append(bilingual('h3','','保存与迁移|Save & transfer'),...['editor-store','editor-load','editor-config-export','editor-config-import'].map(id=>actions.querySelector('#'+id)))
  actions.prepend(recovery,storage)
  options.append(mount,actions)
  // Independent visual undo; member undo remains untouched.
  $('#layout').onchange=()=>{pushEditorHistory();manualPositions={};render()}
  for(const id of ['names','safe','gap']){
    const input=$('#'+id),change=()=>{pushEditorHistory();render()}
    if(id==='gap')input.oninput=change;else input.onchange=change
  }
  $('#save').onclick=exportEditor
  syncEditorControls();editorReady=true;translate();load(demo,'demo');checkSession()
}
async function exportEditor(){
  const scene=structuredClone(currentScene),o=structuredClone(editorOptions),pins=[...prefs.pins],names=$('#names').checked,user=active.me.username
  const button=$('#save');button.disabled=true
  try{
    const sources={}
    await Promise.all(scene.positions.map(async p=>{
      const img=new Image();img.crossOrigin='anonymous';img.src=p.u.src||initialTile(p.u.username,p.self)
      try{await img.decode();const c=el('canvas');c.width=c.height=512;const ctx=c.getContext('2d');const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,512,512);sources[p.u.id]=c.toDataURL('image/png')}
      catch{sources[p.u.id]=initialTile(p.u.username,p.self)}
    }))
    const svg=editorSvg(scene,o,{names,pins,exporting:true,sources}),image=new Image()
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await image.decode()
    const c=el('canvas');c.width=scene.width*Number(o.exportScale);c.height=scene.height*Number(o.exportScale);c.getContext('2d').drawImage(image,0,0,c.width,c.height)
    const mime='image/'+o.format,blob=await new Promise(resolve=>c.toBlob(resolve,mime,o.quality/100))
    if(!blob||blob.type!==mime)throw Error('Unsupported export format')
    downloadEditorBlob(blob,`mycircle-${user}.${o.format==='jpeg'?'jpg':o.format}`)
  }catch(error){console.error('Export failed',error);notify('导出失败，请重试或改用 PNG|Export failed; retry or choose PNG')}
  finally{button.disabled=false}
}
initEditor()
