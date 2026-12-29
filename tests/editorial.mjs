import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const base=process.argv[2]||'http://127.0.0.1:3231'
mkdirSync('test-results',{recursive:true})
const browser=await chromium.launch({channel:'msedge'})
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let status=200
  const users=Array.from({length:100},(_,i)=>({id:String(i),username:'friend'+i}))
  const fixture={me:{id:'self',username:'tester'},users,events:users.map((u,i)=>({id:u.id,type:['reply','mention','quote','repost'][i%4],date:Date.now()-i*3600000})),coverage:{tweets:121,replies:38,mentions:50,quotes:21,reposts:12},replyTimeline:{status:'ok'},pages:{tweets:3,replies:3}}
  await page.route('**/api/circle',route=>route.fulfill({status,json:status===200?fixture:{}}))
  await page.goto(base)
  await page.screenshot({path:'test-results/editorial-desktop-expanded.png',fullPage:true})
  for(const width of [320,375,768,1440]){
    await page.setViewportSize({width,height:1000})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'expanded overflow at '+width)
  }
  await page.fill('#name','tester');await page.fill('#auth','fixture');await page.fill('#csrf','fixture');await page.click('#go')
  await page.waitForSelector('#connection[data-connected=true]')
  assert.equal(await page.locator('#connection summary').count(),0)
  assert.ok(await page.isVisible('#auth'))
  await page.screenshot({path:'test-results/editorial-desktop-connected.png',fullPage:true})
  await page.setViewportSize({width:375,height:900})
  await page.screenshot({path:'test-results/editorial-mobile-connected.png',fullPage:true})
  assert.equal(await page.inputValue('#layout'),'rings')
  assert.ok(await page.isHidden('#layout'))
    for(const size of [8,16,24,36,50,75,100]){
      await page.click(`#sizes button[aria-label="${size} 人"]`)
      assert.equal(await page.locator('button.face').count(),size)
      assert.equal(await page.textContent('#portrait-count'),String(size))
    }
  for(const width of [320,375,768,1440]){
    await page.setViewportSize({width,height:1000})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'100-person overflow at '+width)
  }
  await page.screenshot({path:'test-results/editorial-100-desktop.png',fullPage:true})
  await page.setViewportSize({width:375,height:900})
  await page.screenshot({path:'test-results/editorial-100-mobile.png',fullPage:true})
  status=401
  await page.click('#go')
  await page.waitForSelector('#connection[data-connected=false]')
  assert.ok(await page.isVisible('#auth'))
  assert.ok(await page.isHidden('#importer'))
  await page.fill('#auth','another-fixture')
  status=502
  await page.click('#go');await page.waitForSelector('dialog[open]')
  await page.click('#close')
  assert.ok(await page.isVisible('#auth'))
  assert.deepEqual(errors,[])
  console.log('editorial OK: simplified/connected desktop and mobile, default rings only, visible credential form, expired session and error recovery')
}finally{await browser.close()}
