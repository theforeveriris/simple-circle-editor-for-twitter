// Shared 600px coordinates for DOM preview and PNG; no module syntax when inlined.
function legacyLayout(me,people,size,kind,gap){
  const center=size<=8?200:size<=24?140:size<=50?106:86
  const result=[{u:me,x:300,y:300,d:center}]
  function place(u,r,a,d){result.push({u,x:300+r*Math.cos(a),y:300+r*Math.sin(a),d})}
  function ring(group,r,d){group.forEach((u,i)=>place(u,r,-Math.PI/2+2*Math.PI*i/group.length,d))}
  if(kind==='flower'){
    const inner=center/2+(size<=8?70:size<=24?55:size<=50?40:32),outer=size<=8?222:size<=24?246:size<=50?260:276
    people.forEach((u,i)=>place(u,Math.sqrt(inner**2+(outer**2-inner**2)*i/Math.max(1,people.length-1)),i*Math.PI*(3-Math.sqrt(5))-Math.PI/2,160))
  }else if(kind==='rays'){
    const keys=['reply','mention','quote','repost'],sectors=keys.map(()=>[])
    for(const u of people){
      const values=keys.map(k=>u.signals?.[k]||0)
      sectors[values.indexOf(Math.max(...values))].push(u)
    }
    sectors.forEach((group,s)=>{
      const rows=Math.max(1,Math.round(Math.sqrt(group.length*.72))),step=(290-center/2)/rows
      let index=0
      for(let j=0;j<rows;j++){
        const r=center/2+(j+.5)*step
        const end=j===rows-1?group.length:Math.round(group.length*((r+step/2)**2-(center/2)**2)/(290**2-(center/2)**2))
        const n=end-index
        for(let i=0;i<n;i++)place(group[index++],r,(s-1+(i+.5)/n)*Math.PI/2,step)
      }
    })
  }else if(kind==='core'){
    const n=Math.min(size<=8?3:size<=24?6:8,people.length)
    ring(people.slice(0,n),size<=8?151:size<=50?130:112,size<=50?108:78)
    ring(people.slice(n),size<=24?246:size<=50?269:282,96)
  }else{
    const rest=people.slice()
    const presets={
      8:[[8,202,148]],
      16:[[6,133,104],[10,242,105]],
      24:[[8,137,104],[16,248,94]],
      36:[[6,105,80],[12,185,72],[18,264,63]],
      50:[[8,105,80],[16,185,72],[26,264,63]],
      75:[[8,88,60],[15,148,56],[23,210,52],[29,269,49]],
      100:[[10,88,52],[20,148,46],[30,210,42],[40,272,39]],
    }
    const rings=presets[size]||presets[100]
    for(const [count,r,d] of rings)ring(rest.splice(0,count),r,d)
  }
  for(const p of result.slice(1)){
    let limit=Math.min(p.d,2*Math.min(p.x,p.y,600-p.x,600-p.y))
    for(const q of result)if(q!==p){
      const distance=Math.hypot(q.x-p.x,q.y-p.y)
      limit=Math.min(limit,q===result[0]?2*distance-center:distance)
    }
    p.d=Math.max(1,limit-gap)
  }
  return result
}

// Optional editor geometry; the original five-argument contract stays intact.
function minimalLayout(me,people,size,kind,gap,options){
  if(!options&&['rings','flower','rays','core'].includes(kind))return legacyLayout(me,people,size,kind,gap)
  const o=options||{},n=people.length,tau=Math.PI*2,center=o.centerDiameter|| (size<=8?200:size<=24?140:size<=50?106:86)
  let result
  const ringCount=o.ringCount||0
  if(['rings','flower','rays','core'].includes(kind)&&!(kind==='rings'&&(ringCount||o.capacities))){
    result=legacyLayout(me,people,size,kind,0)
  }else{
    result=[{u:me,x:300,y:300,d:center}]
    const put=(u,x,y,d=64)=>result.push({u,x:300+x,y:300+y,d})
    const polar=(u,r,a,d)=>put(u,r*Math.cos(a),r*Math.sin(a),d)
    const columns=Math.max(1,o.columns||Math.ceil(Math.sqrt(n+1))),petals=o.petals||5,turns=o.turns||3
    if(kind==='rings'){
      const capacities=String(o.capacities||'').split(',').map(Number).filter(v=>Number.isInteger(v)&&v>0).slice(0,10)
      const count=ringCount||Math.max(1,capacities.length)||3
      let index=0,level=0
      while(index<n){
        const capacity=capacities[level]||Math.ceil((n-index)/Math.max(1,count-level)),group=people.slice(index,index+capacity)
        const r=center/2+45+level*65
        group.forEach((u,i)=>polar(u,r,-Math.PI/2+tau*i/group.length,80));index+=group.length;level++
      }
    }else if(kind==='grid'||kind==='honeycomb'){
      const coords=[]
      for(let row=-n;row<=n;row++)for(let col=0;col<columns;col++){
        const x=(col-Math.floor(columns/2)+(kind==='honeycomb'&&Math.abs(row)%2?.5:0))*75,y=row*(kind==='honeycomb'?65:75)
        if(x||y)coords.push({x,y})
      }
      coords.sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y)||a.y-b.y||a.x-b.x)
      coords.slice(0,n).forEach((p,i)=>put(people[i],p.x,p.y,65))
    }else if(kind==='tree'){
      const branches=o.branches||3,levels=Math.ceil(Math.log(n*(branches-1)+1)/Math.log(branches))||1
      result[0].y=65
      let i=0
      for(let level=1;i<n;level++){
        const count=Math.min(branches**level,n-i)
        for(let j=0;j<count;j++)put(people[i++],(j+.5)*540/count-270,65+level*460/levels-300,Math.min(65,500/count))
      }
    }else if(kind==='bubbles'){
      // Deterministic phyllotaxis with seeded radial jitter, never Math.random().
      let seed=(o.seed||1)>>>0
      people.forEach((u,i)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;polar(u,105+160*Math.sqrt((i+.4)/Math.max(1,n)),i*2.399963+(seed/4294967296-.5)*.3,85)})
    }else people.forEach((u,i)=>{
      const f=(i+.5)/Math.max(1,n),a=-Math.PI/2+tau*f
      if(kind==='spiral')polar(u,100+175*f,-Math.PI/2+tau*turns*f*(o.clockwise===false?-1:1),80)
      else if(kind==='rose')polar(u,125+145*Math.abs(Math.cos(petals*a)),a,70)
      else if(kind==='ellipses'){
        const track=i%3,r=140+track*65,angle=-Math.PI/2+tau*Math.floor(i/3)/Math.max(1,Math.ceil((n-track)/3)),tilt=(o.tilt||0)*Math.PI/180+track*Math.PI/3
        const x=r*Math.cos(angle),y=r*(o.ellipse||.6)*Math.sin(angle)
        put(u,x*Math.cos(tilt)-y*Math.sin(tilt),x*Math.sin(tilt)+y*Math.cos(tilt),70)
      }else if(kind==='wave')put(u,-265+530*f,135+80*Math.sin(tau*turns*f),70)
      else if(kind==='doubleHelix')put(u,-265+530*f,(i%2?1:-1)*(140+70*Math.sin(tau*turns*f)),70)
      else polar(u,220,a,70)
    })
  }
  result[0].d=center
  const radial=1+(o.ringGap||0)/100,angle=(o.rotation||0)*Math.PI/180
  for(const [i,p] of result.entries()){
    const x=(p.x-300)*radial,y=(p.y-300)*radial
    p.x=300+x*Math.cos(angle)-y*Math.sin(angle);p.y=300+x*Math.sin(angle)+y*Math.cos(angle)
    if(i){p.d=o.diameter||p.d;if(o.sizeBy!=='uniform'&&o.sizeBy){const f=o.sizeBy==='score'?Math.max(0,p.u.points||0)/Math.max(1,...people.map(u=>u.points||0)):1-(p.u.rank-1||i-1)/Math.max(1,n-1);p.d*=((o.minRatio||40)/100+(1-(o.minRatio||40)/100)*f)}}
  }
  if(o.showSelf===false)result.shift()
  else if(result.length>1){
    const self=result[0],nearest=Math.min(...result.slice(1).map(p=>Math.hypot(p.x-self.x,p.y-self.y))),expand=Math.max(1,(self.d/2+20)/Math.max(.001,nearest))
    for(const p of result.slice(1)){p.x=self.x+(p.x-self.x)*expand;p.y=self.y+(p.y-self.y)*expand}
  }
  // Fit positions and diameters together, then enforce a non-overlap diameter cap.
  let extent=1
  for(const p of result)extent=Math.max(extent,Math.abs(p.x-300)+p.d/2,Math.abs(p.y-300)+p.d/2)
  const fit=Math.min(1,294/extent)
  for(const p of result){p.x=300+(p.x-300)*fit;p.y=300+(p.y-300)*fit;p.d*=fit}
  for(const p of result){
    if(p.u===me)continue
    let cap=p.d
    for(const q of result)if(p!==q){const dist=Math.hypot(q.x-p.x,q.y-p.y);cap=Math.min(cap,q.u===me?2*dist-q.d:dist)}
    p.d=Math.max(.1,cap-gap)
  }
  return result
}
