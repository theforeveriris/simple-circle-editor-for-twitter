import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'

// Visual-only review. Uses the sample scene; never sends connection credentials.
const base=process.argv[2]||'http://127.0.0.1:3231'
const phase=process.argv[3]||'after'
mkdirSync('test-results',{recursive:true})
assert.notEqual(readFileSync('style.css').subarray(0,3).toString('hex'),'efbbbf','CSS must not have a BOM')
const browser=await chromium.launch({channel:'msedge'})
const report=[]
try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  for(const width of [320,375,768,1440,1920]){
    await page.setViewportSize({width,height:1000})
    await page.goto(base)
    await page.waitForSelector('button.face')
    await page.screenshot({path:`test-results/design-${phase}-${width}.png`,fullPage:true})
    await page.click('#settings')
    await page.locator('#options').screenshot({path:`test-results/design-${phase}-${width}-groups.png`})
    await page.evaluate(()=>document.querySelectorAll('.editor-section').forEach(d=>d.open=true))
    assert.equal(await page.locator('.section-title').count(),6)
    assert.equal(await page.locator('.section-description').count(),6)
    const inspect=async(state)=>{
      const result=await page.evaluate(()=>({
        viewport:innerWidth,width:document.documentElement.scrollWidth,
        boxSizing:getComputedStyle(document.body).boxSizing,
        stagePosition:getComputedStyle(document.querySelector('#orbit')).position,
        facePosition:getComputedStyle(document.querySelector('button.face')).position,
        clipped:[...document.querySelectorAll('#options input:not([type=range]):not([type=file]),#options select,#options button,.tools button,.tools select,.editor-section summary')].filter(n=>{
          const r=n.getBoundingClientRect();return r.width&&r.height&&(r.left<0||r.right>innerWidth+1)
        }).map(n=>n.id||n.className)
      }))
      report.push({width,state,...result})
      assert.ok(result.width<=width,`${state} overflow at ${width}`)
      assert.equal(result.boxSizing,'border-box')
      assert.equal(result.stagePosition,'relative')
      assert.equal(result.facePosition,'absolute')
      assert.deepEqual(result.clipped,[])
    }
    await inspect('settings-zh')
    await page.locator('.editor-section').first().screenshot({path:`test-results/design-${phase}-${width}-panel-detail.png`})
    if([375,1440].includes(width)){
      for(const index of [1,2,3,5])await page.locator('.editor-section').nth(index).screenshot({path:`test-results/design-${phase}-${width}-chapter-${index+1}.png`})
    }
    if(width===1440){
      await page.locator('.editor-section summary').first().hover()
      await page.locator('.editor-section').first().screenshot({path:`test-results/design-${phase}-hover.png`})
      await page.locator('#hex-color').focus()
      assert.notEqual(await page.locator('#hex-color').evaluate(n=>getComputedStyle(n).outlineStyle),'none')
      await page.locator('.editor-section').first().screenshot({path:`test-results/design-${phase}-focus.png`})
    }
    await page.screenshot({path:`test-results/design-${phase}-${width}-settings.png`,fullPage:true})
    await page.click('#lang')
    await inspect('settings-en')
    await page.screenshot({path:`test-results/design-${phase}-${width}-en.png`,fullPage:true})
    await page.click('#members')
    await page.fill('#search','no-such-member-design-review')
    assert.ok(await page.locator('#search').evaluate(n=>n.getBoundingClientRect().width>=200),'search must fill its grid track')
    await inspect('empty-members-en')
    await page.screenshot({path:`test-results/design-${phase}-${width}-empty.png`,fullPage:true})
  }
  assert.deepEqual(errors,[])
  writeFileSync(`test-results/design-${phase}-checks.json`,JSON.stringify(report,null,2))
  console.log(`design ${phase} OK: 320 / 375 / 768 / 1440 / 1920, settings, English, empty members, CSS BOM and scene positioning`)
}finally{await browser.close()}
