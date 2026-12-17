import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const root = resolve('../.private/review')
const [base = 'before', candidate = 'after'] = process.argv.slice(2)
const valid = /^[a-zA-Z0-9_-]+$/
if (!valid.test(base) || !valid.test(candidate) || base === candidate)
  throw Error('Choose two distinct capture names')
const pages: string[] = []
const links: string[] = []
const results: Record<string, string> = {}
let failures = 0
for (const folder of readdirSync(join(root, base)).filter((dir) => valid.test(dir))) {
  const files = readdirSync(join(root, base, folder))
  const title = folder.replace(/^journeys-/, '').replaceAll('-', ' ')
  if (files.includes('video.webm')) {
    links.push(`<li>${title} <a href="${base}/${folder}/video.webm">Before</a>
      <a href="${candidate}/${folder}/video.webm">After</a></li>`)
  }
  for (const file of files.filter((name) => /^[\w-]+\.png$/.test(name))) {
    const path = folder + '/' + file
    const a = PNG.sync.read(readFileSync(join(root, base, path)))
    const next = join(root, candidate, path)
    let status = 'Missing'
    let passed = false
    if (existsSync(next)) {
      const b = PNG.sync.read(readFileSync(next))
      if (a.width === b.width && a.height === b.height) {
        const pixels = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 })
        status = pixels + ' changed pixels'
        passed = pixels === 0
      } else status = 'Dimensions changed'
    }
    if (!passed) {
      failures++
      console.log(path, status)
    }
    results[path] = status
    const label = file.replace('.png', '').replaceAll('-', ' ')
    const frames = [base, candidate]
      .map(
        (dir) => `
      <a href="${dir}/${path}"><strong>${dir}</strong>
      <img loading="lazy" src="${dir}/${path}" alt="${label}"></a>`,
      )
      .join('')
    pages.push(`<article class="${passed ? 'ok' : 'review'}">
      <small>${title}</small><h2>${label}</h2><p>${status}</p>
      <section>${frames}</section></article>`)
  }
}
if (!pages.length) throw Error('No reference images')
if (!pages.length) throw Error('No baseline screenshots found')
const heading = pages.length + ' screens, ' + failures + ' to review'
const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Time Tracker � Regression review</title>
<style>
body{background:#fbf8f2;color:#29201a;font:16px system-ui;margin:4vw auto;padding:0 5%;max-width:1440px}
article{border-top:1px solid #d7c5b8;margin:32px auto;padding-top:22px}
h1,h2{letter-spacing:-.04em;margin:6px 0}h1{font-size:clamp(30px,4vw,52px)}
section{display:grid;grid-template-columns:1fr 1fr;gap:2vw}
a{color:#831b2a}section a{min-width:0;text-decoration:none;text-align:center}
img{display:block;max-width:100%;box-shadow:0 0 0 1px #d7c5b8;margin:12px auto}
.ok p{color:#246546}.review p{color:#983500}
small,strong{font-size:12px;text-transform:uppercase;letter-spacing:.09em}
h2,li::first-letter{text-transform:capitalize}li{line-height:2}li a{margin-left:12px}
body:has(#filter:checked) .ok{display:none}
label{display:block;position:sticky;top:0;background:#fbf8f2;padding:16px 0;border-bottom:3px double #29201a}
</style>
<header><small>Time Tracker � Regression review</small><h1>${heading}</h1>
<p>Open a frame for full resolution. The comparison ignores minor color and anti-aliasing differences.</p>
<h2>Recordings</h2><ul>${links.join('')}</ul></header>
<label><input type="checkbox" id="filter"> Show changed screens only</label>
${pages.join('')}
</html>`
writeFileSync(join(root, 'comparison.html'), html)
writeFileSync(join(root, 'comparison.json'), JSON.stringify(results, null, 2))
console.log(heading)
if (failures) process.exitCode = 1
