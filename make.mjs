import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const page=read('view.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*APP*/',()=>['scoring.js','layout-minimal.js','editor-model.js','circle.js','editor.js'].map(read).join('\n'))
writeFileSync('circle.html',page)
writeFileSync('preview.html',page.replace('<html lang','<html data-preview lang'))
