import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { writeFileSync } from 'node:fs'
const [bundle] = await build({
  plugins: [vue()],
  configFile: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: { write: false, lib: { entry: 'entry.ts', name: 'LaiChia', formats: ['iife'] } },
})
const js = bundle.output.find((x) => x.type === 'chunk').code
if (/\bprocess\.env\b/.test(js)) throw new Error('Browser bundle contains Node-only globals')
const css = bundle.output.find((x) => x.fileName.endsWith('css')).source
writeFileSync(
  'LaiChia.html',
  '<!doctype html><html lang="zh-Hant"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>來企呷飯｜親子美食街</title><style>' +
    css +
    '</style><body><div id="app"><p style="margin:8%;font-size:18px">來企呷飯載入中。若停留在此，請下載 HTML 後用 Chrome 或 Safari 開啟，並允許 JavaScript。</p></div><script>' +
    js.replaceAll('</script', '<\\/script') +
    '</script></body></html>',
)
