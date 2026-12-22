import { MeshBasicMaterial } from 'three'
import { black, block, cylinder, group, noise, plane, printed } from './kit.js'

function landscape(ctx, x,y,w,h) {
  const rand=noise(78)
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(w/800,h/420)
  ctx.beginPath()
  ctx.rect(0,0,800,420)
  ctx.clip()
  const sky=ctx.createLinearGradient(0,0,0,420)
  for (const [t,color] of [[0,'#181553'],[0.38,'#7643b1'],[0.65,'#ff7896'],[0.72,'#ffb46b'],[1,'#36277a']]) {
    sky.addColorStop(t,color)
  }
  ctx.fillStyle=sky
  ctx.fillRect(0,0,800,420)
  ctx.fillStyle='#feeada'
  for (let i=0;i<110;i++) ctx.fillRect(rand()*800,rand()*175,2,2)
  ctx.beginPath()
  ctx.arc(506,208,82,0,Math.PI*2)
  ctx.fill()
  for(let i=0;i<6;i++){
    ctx.fillStyle='#ff9988'
    ctx.fillRect(421,215+i*12,170,2+i)
  }
  for(let i=0;i<3;i++) {
    ctx.fillStyle=['#9550aa','#573995','#25205c'][i]
    for(let j=0;j<60;j++) {
      const x=rand()*800
      const height=12+rand()*(52+Math.abs(507-x)*0.37)-i*16
      ctx.fillRect(x,293-height,rand()*65,height)
    }
  }
  for(let i=0;i<210;i++) {
    ctx.fillStyle=i%3?'#efa8b66b':'#a591ed66'
    ctx.fillRect(rand()*800,297+rand()*122,3+rand()*67,1+rand()*2)
  }
  ctx.fillStyle='#151633'
  for(let i=0;i<24;i++) {
    const x=i*36
    const a=42+Math.cos(i*0.54)*23+rand()*33
    ctx.fillRect(x,420-a,38,a)
    for(let j=0;j<4;j++) {
      ctx.fillStyle=j%2?'#f7a666':'#937ddb'
      ctx.fillRect(x+rand()*27,428-a+rand()*22,4,5)
    }
    ctx.fillStyle='#151633'
  }
  ctx.restore()
}

function studio(second) {
  const map=printed(1024,540,(ctx,w,h)=>{
    const rand=noise(501)
    const pink='#ea76ad', blue='#6ec5ff', mint='#70dac5', gray='#abaac0'
    function rect(color,x,y,a,b) {
      ctx.fillStyle=color
      ctx.fillRect(x,y,a,b)
    }
    function text(str,x,y,color=gray,size=12) {
      ctx.fillStyle=color
      ctx.font='600 '+size+'px Segoe UI, sans-serif'
      ctx.fillText(str,x,y)
    }
    rect('#11121f',0,0,w,h)
    rect('#222433',0,0,w,32)
    text('◈   NIGHT DRIVE   /   '+(second?'MIXER':'EDITOR'),12,21,'#f8efef',14)
    text('File       Edit       View       Playback       Window',244,21)
    rect(second?pink:mint,922,6,85,20)
    text(second?'●   LIVE':'EXPORT',941,21,'#14151c')
    if (!second) {
      landscape(ctx,185,44,525,275)
      rect('#1a1d2f',0,32,172,309)
      text('MEDIA POOL',12,58)
      for(let i=0;i<4;i++) {
        landscape(ctx,12,74+i*61,77,42)
        rect(['#f09b8844','#193ca873','#ffadd477','#21334766'][i],12,74+i*61,77,42)
        text('Shot 0'+(i+1),98,92+i*61)
        text('00 : 12',98,108+i*61,'#777991',10)
      }
      rect('#1d2031',724,32,300,309)
      text('COLOR AND LIGHT',742,57)
      for(let i=0;i<3;i++) {
        const x=776+i*92
        const wheel=ctx.createConicGradient(0,x,114)
        for(let j=0;j<=6;j++) wheel.addColorStop(j/6,'hsl('+j*60+',66%,62%)')
        ctx.fillStyle=wheel
        ctx.beginPath()
        ctx.arc(x,114,36,0,Math.PI*2)
        ctx.fill()
        ctx.fillStyle='#1d2031'
        ctx.beginPath()
        ctx.arc(x,114,26,0,Math.PI*2)
        ctx.fill()
        rect(gray,x-2,112,4,4)
      }
      for(let i=0;i<5;i++) {
        const y=182+i*31
        text(['Balance','Highlights','Shadows','Gain','Saturation'][i],743,y)
        rect('#58596e',840,y-6,147,4)
        rect(i%2?blue:pink,852+rand()*108,y-10,8,12)
      }
      text('◀         ▶         ▶▶          00 : 01 : 42 : 08',337,336,'#d9d9e7')
    } else {
      text('AUDIO LEVELS',22,66,mint,14)
      text('MONITOR',610,66,blue,14)
      landscape(ctx,610,79,388,205)
      for(let i=0;i<11;i++) {
        const level=52+rand()*110
        const x=27+i*50
        rect('#333447',x,91,34,187)
        for(let j=0;j<level;j+=7) rect(j>141?pink:j>108?'#ffd796':mint,x,271-j,34,4)
        text('CH '+(i+1),x,298)
        rect(gray,x,306+rand()*10,32,7)
      }
      text('●   REC    00 : 01 : 42',610,312,pink)
    }
    rect('#27293b',0,345,w,195)
    for(let i=0;i<34;i++) rect('#737386',104+i*27,350,1,i%4===0?14:6)
    for(let j=0;j<4;j++) {
      const y=370+j*39
      text(['VIDEO 2','VIDEO 1','VOICE','MUSIC'][j],13,y+21,gray,12)
      let x=103
      while(x<1012) {
        const width=Math.min(35+rand()*168,1013-x)
        const color=[pink,blue,mint,'#9589f1'][j]
        rect(color+'aa',x,y,width,34)
        for(let k=0;k<width;k+=3) {
          const s=2+rand()*26
          rect(color,x+k,y+17-s/2,2,s)
        }
        x+=width+3
      }
    }
    rect('#ffdb9d',459,347,2,190)
  })
  return new MeshBasicMaterial({ map, toneMapped:false })
}

export function monitors(desk,connect) {
  for(const [i,x] of [-0.258,0.258].entries()) {
    const display=group(desk,x,0, -0.146)
    display.rotation.y=i?-0.26:0.13
    block(display,black,0,0.012,0.002,0.231,0.02,0.151,0.012)
    block(display,'#393942',0,0.104,-0.022,0.038,0.19,0.031,0.005)
    block(display,black,0,0.198,0,0.51,0.289,0.034,0.009)
    block(display,black,0,0.198,-0.021,0.284,0.164,0.038,0.017)
    plane(display,studio(i),0.493,0.264,0,0.201,0.0172)
    block(display,'#938e9e',0,0.061,0.0173,0.035,0.002,0.001)
    cylinder(display,'#9edaf3',0.218,0.061,0.018,0.002,0.002).rotation.x=Math.PI/2
    connect(display,[0.065,0.15,-0.035],i?4:1,0.0036,[
      [x+0.069,0.11,-0.228],[x+0.079,0.022,-0.251],[x+0.094,0.005,-0.283],
      [x+0.096,0.0038,-0.302],
    ])
  }
}
