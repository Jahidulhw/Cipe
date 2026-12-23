import {createRequire} from "node:module"
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch({ channel:'msedge', headless:true, args:['--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
try {
const page=await browser.newPage({ viewport:{width:760,height:720}})
page.on('pageerror', e => console.log('ERROR',e))
page.on('console', e=>{if(e.type()==='error'|| e.type()==='warning')console.log(e.text().slice(0,180))})
await page.goto('http://localhost:5173/')
await page.waitForFunction(()=>window.__room, null,{timeout:60000})
const ev=async f=>console.log(await page.evaluate(f)), key=k=>page.keyboard.press(k)
const shot=async (name, delay=350)=>{await page.waitForTimeout(delay); await page.screenshot({path:'scratch-tmp/'+name+'.jpg', quality:89})}
const pose=async(...args)=>{await page.evaluate(([x,z,yaw=0,pitch=0])=>{const {camera}=window.__room;camera.position.set(x,1.57,z);camera.rotation.set(pitch,yaw,0,'YXZ')},args)}
await page.click('#enter')
const snap=async(name,point,focus)=>{const url=await page.evaluate(([point,focus])=>{const {camera,renderer,scene}=__room; const c=camera.clone();c.layers.enable(1);c.position.set(...point);c.lookAt(...focus);renderer.render(scene,c);return renderer.domElement.toDataURL('image/jpeg',.9)},[point,focus]);(await import("node:fs")).writeFileSync("scratch-tmp/"+name+".jpg",Buffer.from(url.split(',')[1],"base64"))}
const aim=async(x,z,tx,ty,tz)=>{await page.evaluate(([x,z,tx,ty,tz])=>{const {camera}=__room;camera.position.set(x,1.57,z);camera.lookAt(tx,ty,tz)},[x,z,tx,ty,tz]);await page.waitForTimeout(460)}
const setLook=async(yaw,pitch)=>page.evaluate(([yaw,pitch])=>{__room.camera.rotation.set(pitch,yaw,0,'YXZ')},[yaw,pitch])
const state=async()=>ev(()=>{const {camera,scene,items,controls}=__room
const p=n=>scene.getObjectByName(n)?.getWorldPosition(camera.position.clone()).toArray().map(v=>+v.toFixed(3))
return [camera.position.toArray(),camera.rotation.toArray(),items.holding,document.querySelector('#prompt').textContent,p('pillow'),p("wristL"),p("wristR"),p("held-pillow"),controls.resting()]})
const frame=async(name,delay=450)=>{await shot(name,delay);await state()}
const fps=async()=>ev(async()=>{let ts=[]; for(let i=0;i<150;i++)ts.push(await new Promise(requestAnimationFrame));const avg=(ts.length-1)*1000/(ts.at(-1)-ts[0]),times=ts.slice(1).map((t,i)=>t-ts[i]).sort((a,b)=>a-b);return [avg,times[75],times[140],times.at(-1),__room.renderer.info.render]})
const tag='lean'
await pose(-.58,.62,-Math.PI/2,0)
await page.waitForTimeout(620)
for (const [label,where] of [['Front',[.72,1.2,.62]],['Back',[-1.68,1.3,.62]],['Side',[.08,1.31,-.116]]])await snap(tag+label,where,[-.58,1.15,.62])
await pose(1.03,-.56,0,-.145)
await shot(tag+'Mirror',650)
await key('v');await shot(tag+'Third')

await aim(.88,-.585,.726,.94,-1.006)
await key("e");await pose(1.03,-.55,0,-.15);await key("v");await shot(tag+"Can",720)
await key('1')
await aim(.15,.63,.85,.5,.15)
await key('e'); await page.waitForTimeout(740)
await snap(tag+'Seat',[1.29,.98,.99],[.89,1.04,.14])
}finally{await browser.close()}
