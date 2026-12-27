import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const site = 'http://localhost:5173/'
async function available(url, marker) {
  try {
    const response = await fetch(url,{signal: AbortSignal.timeout(900)})
    return response.ok && (await response.text()).includes(marker)
  } catch { return false }
}

const serving = () => available(site,'War of Kings')
const online = () => available('http://localhost:3210/health','OK')
const children = []
function run(task) {
  const child = spawn('cmd.exe',['/d','/c','npm.cmd','run',task],{stdio:'inherit'})
  children.push(child)
}
const [frontend,server] = await Promise.all([serving(),online()])
if (!frontend && !server) run('dev')
else if (!server) run('server')
else if (!frontend) {
  await import('./engine.mjs')
  run('client')
}
for (let i=0; i<60; i++) {
  if (await serving() && await online()) {
    console.log('War of Kings is ready at ' + site)
    spawn('cmd.exe',['/c','start','',site],{stdio:'ignore',windowsHide:true}).unref()
    break
  }
  if (children.every(c=>c.exitCode!==null) || i===59) {
    console.error('Unable to open the game. Check ports 5173 and 3210.')
    process.exitCode=1
    break
  }
  await delay(500)
}
