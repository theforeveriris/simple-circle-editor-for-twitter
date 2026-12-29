import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const base=process.argv[2]||'http://127.0.0.1:3231'
for(const payload of [{name:'tester'},{name:'tester',authToken:'one'}]){
  assert.equal((await fetch(base+'/api/circle',{method:'POST',body:JSON.stringify(payload)})).status,401)
}
assert.equal((await fetch(base+'/api/circle?name=tester')).status,405)
assert.equal((await fetch(base+'/api/circle',{method:'POST',body:JSON.stringify({name:'tester',authToken:'bad;',ct0:'x'})})).status,400)
mkdirSync('test-results',{recursive:true})
const browser=await chromium.launch({channel:'msedge'})
try{
  const page=await browser.newPage({viewport:{width:1320,height:900}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const fixture={me:{id:'me',username:'tester'},users:[{id:'123',username:'friend'}],events:[{id:'123',type:'reply',date:Date.now()-1000,tweetId:'1'}],coverage:{tweets:12,replies:1},replyTimeline:{status:'ok'},pages:{tweets:3,replies:3,requested:6}}
  let requests=0
  await page.route('**/api/circle',async route=>{
    requests++
    assert.equal(route.request().method(),'POST')
    assert.equal(new URL(route.request().url()).search,'')
    assert.deepEqual(route.request().postDataJSON(),{name:'tester',authToken:'fixture',ct0:'fixture'})
    await route.fulfill({json:fixture})
  })
  await page.goto(base)
  assert.ok(await page.isVisible('#connection form'))
  assert.equal(await page.locator('#connection summary').count(),0)
  assert.ok(await page.isHidden('#importer'))
  await page.fill('#name','tester');await page.fill('#auth','fixture');await page.click('#go')
  assert.equal(requests,0)
  await page.fill('#csrf','fixture');await page.click('#go')
  await page.waitForSelector('button[title="@friend"]')
  assert.ok(await page.isVisible('#importer'))
  assert.equal(await page.getAttribute('#connection','data-connected'),'true')
  assert.ok(await page.isVisible('#auth'))
  assert.match(await page.textContent('#coverage'),/3 页/)
  await page.click('#lang');assert.match(await page.textContent('#coverage'),/Reply timeline read/)
  for(const width of [320,375,390,768,1320]){
    await page.setViewportSize({width,height:900})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.screenshot({path:'test-results/desktop.png',fullPage:true})
  await page.setViewportSize({width:375,height:812})
  await page.screenshot({path:'test-results/mobile.png',fullPage:true})
  await page.click('#logout')
  assert.ok(await page.isVisible('#connection form'))
  assert.ok(await page.isHidden('#importer'));assert.equal(await page.inputValue('#auth'),'')
  assert.equal(await page.evaluate(()=>localStorage.getItem('circle:creds')),null)
  assert.deepEqual(errors,[])
  console.log('browser OK: required credentials, POST privacy, import gate, coverage, language, responsive, logout')
}finally{await browser.close()}
