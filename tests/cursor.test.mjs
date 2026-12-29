import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bottomCursor} from '../lib/timeline.mjs'
test('pagination selects bottom cursor, including replacement entries',()=>{
  const content=(cursorType,value)=>({entryType:'TimelineTimelineCursor',cursorType,value})
  const wrap=instructions=>({user:{result:{timeline:{timeline:{instructions}}}}})
  assert.equal(bottomCursor(wrap([{entries:[{content:content('Top','top')},{content:content('Bottom','next')}]}])),'next')
  assert.equal(bottomCursor(wrap([{entry:{content:content('Bottom','replacement')}}])),'replacement')
  assert.equal(bottomCursor(wrap([{entries:[{content:content('Top','top')}]}])),null)
})
