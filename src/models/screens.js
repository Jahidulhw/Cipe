import { MeshBasicMaterial } from 'three'
import { furniture } from '../config.js'
import { black, block, cylinder, group, metal, noise, paint, printed, rubber, sheet, wire } from './kit.js'
import { board } from './finishes.js'
import { lacquer, rim } from './deskFinish.js'

// An original misty alpine valley, repeated in the capture preview.
function valley(ctx, x, y, w, h, dusk) {
  const rand = noise(dusk ? 748 : 898)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w / 800, h / 445)
  ctx.beginPath()
  ctx.rect(0, 0, 800, 445)
  ctx.clip()
  const sky = ctx.createLinearGradient(0, 0, 0, 445)
  const colors = dusk ? ['#746c98','#e3adac','#ffd2a7','#ac8eaf'] : ['#8fa3c1','#d1e1e5','#fff1e2','#83a3b4']
  colors.forEach((color, i) => sky.addColorStop(i / 3, color))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 800, 445)
  ctx.fillStyle = '#fff8dc'
  ctx.beginPath()
  ctx.arc(533, 121, 35, 0, Math.PI*2)
  ctx.fill()
  for (let i = 0; i < 135; i++) {
    ctx.fillStyle = '#fffcf22b'
    ctx.beginPath()
    ctx.ellipse(rand()*800,rand()*156,10+rand()*130,rand()*9,-0.08,0,6.29)
    ctx.fill()
  }
  const ridges = dusk ? ['#ad8392','#8b6988','#73557a','#463856','#281e39'] :
    ['#94a5b7','#71859b','#495e73','#2e4953','#162c34']
  for (let k = 0; k < 5; k++) {
    ctx.fillStyle = ridges[k]
    let walk = 0
    for (let i = 0; i < 810; i += 2) {
      walk = walk * 0.969 + (rand() - 0.5) * 10
      const b = 224 + 53*k - 0.28*Math.abs(i - 417) + 48*Math.sin(i/89 + 1.8*k) + walk
      ctx.fillRect(i, b, 3, 455-b)
      if (k < 2 || rand() < 0.35) continue
      const t = rand() * (k-1)**2 * 10
      for (let j = 1; j <= 6; j++) {
        ctx.beginPath()
        ctx.moveTo(i,b-t+j*t*0.13)
        ctx.lineTo(i-t*0.018*j,b-t+(j+2)*t*0.14)
        ctx.lineTo(i+t*0.018*j,b-t+(j+2)*t*0.14)
        ctx.fill()
      }
    }
    if (k < 4) {
      const mist = ctx.createLinearGradient(0, 149 + k * 51, 0, 270 + k * 51)
      mist.addColorStop(0, '#f6f3fe00')
      mist.addColorStop(1, '#e7edf687')
      ctx.fillStyle = mist
      ctx.fillRect(0, 0, 800, 445)
    }
  }
  // Cable car and pylons in silhouette.
  ctx.fillStyle = ctx.strokeStyle = '#17212c'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 104)
  ctx.quadraticCurveTo(285, 245, 800, 0)
  ctx.stroke()
  ctx.fillRect(298, 135, 4, 40)
  ctx.fillRect(272, 169, 55, 37)
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 2 ? '#ffac5b' : '#b6c5cb'
    ctx.fillRect(277+16*i,173,13,17)
  }
  ctx.restore()
}

function screen(mixer) {
  const map = printed(mixer ? 1440 : 1728, 810, (ctx, w, h) => {
    const rand = noise(391)
    const grey = '#aeafba', white = '#eceefa', pink = '#fc577a', blue = '#658dfc'
    const rect = (color,x,y,a,b) => {
      ctx.fillStyle = color
      ctx.fillRect(x,y,a,b)
    }
    function text(label,x,y,color=grey,size=15) {
      ctx.fillStyle = color
      ctx.font = '500 ' + size + 'px Segoe UI, sans-serif'
      ctx.fillText(label,x,y)
    }
    function dot(x,y,r,color) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.fill()
    }
    rect('#15161c',0,0,w,h)
    if (!mixer) {
      rect('#2a2a34',0,0,w,34)
      rect('#1d1d26',0,34,w,43)
      for (const [i, tab] of ['Live channels','Creator dashboard','Music queue','Stream settings'].entries()) {
        rect(i ? '#2f2f39' : '#1d1d26',6+i*236,5,230,30)
        dot(24+i*236,20,6,i%2 ? blue : pink)
        text(tab,38+i*236,25)
        text('×',209+i*236,25)
      }
      text('←      →      ↻',17,61)
      rect('#343441',134,40,w-300,30)
      text('  ▣    /    channels    /    following',145,61)
      text('☰',26,120,grey,23)
      text('On air',83,121,white,25)
      rect('#32333b',576,91,636,44)
      text('Search streams',598,119,grey,19)
      dot(w-46,112,20,'#be8497')
      const channels = ['Following','Browse','Library','Saved','Recently watched','Music','Games','Travel','Art and design','Just chatting','Science','Photography','Outdoors','Settings']
      channels.forEach((name,i) => {
        const y = 192 + i * 41
        if (!i) rect('#353641',15,y-26,226,39)
        dot(41,y-6,9,i < 5 ? '#c3c3cb' : ['#cc8762','#73a5ab','#8973bb'][i%3])
        dot(41,y-6,5,'#21212b')
        text(name,74,y,white,17)
      })
      text('Live now',287,197,white,31)
      for (const [i,label] of ['All','Recommended','Recently live','Music','Adventure','Cooperative'].entries()) {
        const x = 295 + i * 161
        rect(i ? '#303039' : '#f0eff3',x,222,149,34)
        text(label,x+14,245,i ? white : '#191923',16)
      }
      for (let i = 0; i < 2; i++) {
        const x = 294 + i * 694
        valley(ctx,x,281,665,365,i)
        rect('#161621',x,640,665,7)
        rect(pink,x,640,431-i*284,7)
        rect('#d93857',x+12,294,60,27)
        text('●  LIVE',x+19,313,white,14)
        dot(x+26,686,24,i ? '#ab758c' : '#628189')
        text(i ? 'Last light at the summit   •   Co-op' : 'Crossing the valley   /   Chapter 04',x+71,683,white,21)
        text(i ? 'Aster   •   742 watching' : 'Northbound   •   2,531 watching',x+71,713,grey,17)
        text('•••',x+618,683)
      }
    } else {
      rect('#262a38',0,0,w,h)
      rect('#161923',0,0,w,27)
      text('Studio     File     Edit     View     Profile     Sources     Tools     Help',12,19,white)
      for (const [x,width,title] of [[6,258,'Activity'],[272,835,'Program'],[1115,318,'Stream chat']]) {
        rect('#191d28',x,37,width,449)
        text(title,x+13,61,white,17)
      }
      valley(ctx,325,74,731,401,false)
      for (let i=0;i<16;i++) {
        const y=91+24*i
        const color=['#84ddaf','#a891ea','#ecbe6e','#e88b9e'][i%4]
        dot(30,y-4,7,color)
        text(['Follow','Subscription','Message','New viewer'][i%4],49,y,color)
        rect('#999ead',151,y-9,42+rand()*48,6)
        text(['misty','rainy','skyline','bluejay'][i%4],1131,y,color)
        rect('#b8c1d3',1200,y-9,43+rand()*169,7)
      }
      const panels = [['Scenes',165],['Sources',236],['Audio mixer',364],['Transitions',267],['Controls',366]]
      let x=8
      for (const [j,[title,width]] of panels.entries()) {
        rect('#383f54',x,496,width,264)
        rect('#222837',x,496,width,35)
        text(title,x+12,519,white,17)
        if (j === 2) {
          for (let i=0;i<3;i++) {
            const y=550+i*71
            text(['Desktop','Microphone','Alerts'][i],x+12,y)
            for(let k=0;k<48;k++) rect(k>43 ? '#dc5f73' : k>35 ? '#ead35e' : k>29-i*6 ? '#39865e' : '#60ef96',x+13+k*7,y+9,6,11)
            rect('#222935',x+16,y+31,width-47,4)
            rect('#bec3d8',x+273-i*34,y+26,10,14)
          }
        } else {
          const rows = [['Live','Starting','Break','Ending'],['Display capture','Camera','Alerts','Chat','Sound'],
            [],['Fade','Duration     300 ms'],['Stop streaming','Start recording','Preview','Settings','Exit']]
          rows[j].forEach((name,i) => {
            const y=541+i*42
            rect(i === 0 ? blue : '#474e66',x+10,y,width-20,34)
            text(name,x+23,y+22,white)
          })
        }
        x += width+7
      }
      text('●    LIVE      01:42:08          60 fps         6,000 kb/s',1090,786,'#68eea4')
    }
    rect('#12141d',0,793,w,17)
    for (let i=0;i<15;i++) rect([blue,white,pink,grey][i%4],16+i*29,796,11,11)
  })
  return new MeshBasicMaterial({ map, toneMapped:false })
}

function monitor(top, connect, second) {
  const display = group(top, second ? 0.468 : -0.11, 0, second ? 0.047 : -0.136)
  display.name = second ? 'angled display' : 'curved display'
  display.rotation.y = second ? -0.59 : 0
  const w = second ? 0.505 : 0.714, h = second ? 0.29 : 0.342
  const y = second ? 0.305 : 0.313
  // A shallow cylindrical panel with a matching curved chassis and chin.
  const bow = x => second ? 0 : 0.052 * (2*x/w)**2
  if (second) block(display, black, 0, y, -0.015, w, h, 0.03, 0.005)
  else {
    // Split across the width so front and rear do not cut through the glass.
    const shell = paint('#15161b', { roughness:0.49 })
    for (const s of [-1,1]) {
      sheet(display,shell,56,2,(u,v) => {
        const x = (u - 0.5)*w*s
        return [x,y+(v-0.5)*h,bow(x)-0.015+s*0.014]
      })
      sheet(display,shell,56,2,(u,v) => {
        const x = (u-0.5)*w
        return [x,y+s*h/2,bow(x)-0.015-s*(v-0.5)*0.028]
      })
      block(display,black,s*(w/2-0.003),y,0.036,0.007,h,0.029,0.002)
    }
  }
  sheet(display,screen(second),56,1,(u,v) => {
    const x = (u-0.5)*(w-0.013)
    return [x,y+0.004+(v-0.5)*(h-0.02),bow(x)+0.0005]
  })
  block(display,black,0,0.0095,-0.022,0.217,0.019,0.112,0.009)
  block(display,'#35353d',0,0.143,-0.049,0.044,0.257,0.031,0.006)
  block(display,black,0,y,-0.039,0.229,0.167,0.041,0.016)
  block(display,'#646169',0,y-h/2+0.007,0.001,0.032,0.002,0.002)
  cylinder(display,new MeshBasicMaterial({color:'#8de2ff'}),w/2-0.031,y-h/2+0.006,bow(w/2-0.031),0.0014,0.003).rotation.x=Math.PI/2
  connect(display,[0.065,y-0.081,-0.043],second ? 4 : 1,second ?
    [[0.505,0.17,-0.03],[0.501,0.053,-0.117],[0.484,0.006,-0.196]] :
    [[-0.043,0.178,-0.193],[-0.038,0.067,-0.201],[-0.032,0.008,-0.214]])
  if (second) return
  const cam = group(display,0.026,y+h/2,0)
  block(cam,rubber,0,0.003,-0.014,0.047,0.012,0.044,0.004)
  block(cam,black,0,0.022,-0.01,0.085,0.032,0.029,0.009)
  cylinder(cam,lacquer,0,0.022,0.007,0.014,0.015).rotation.x=Math.PI/2
  rim(cam,metal,0,0.022,0.015,0.011,0.0008).rotation.x=0
  cylinder(cam,'#12263c',0,0.022,0.015,0.009,0.002).rotation.x=Math.PI/2
  block(cam,new MeshBasicMaterial({color:'#8dd5ff'}),0.031,0.023,0.005,0.002,0.002,0.001)
  wire(cam,black,0.002,[[0,0.025,-0.018],[0,0.02,-0.066],[0,-0.08,-0.076],[-0.03,-0.23,-0.076]])
}

export function monitors(top, connect, oak) {
  const { x,height:y,z,w,d } = furniture.desk.shelf
  const shelf = group(top,x,y,z)
  shelf.name = 'overhead shelf'
  board(shelf,oak,0,-0.0155,0,w,0.021,d,0.004)
  block(shelf,'#373335',0,-0.003,0,w+0.002,0.006,d+0.002,0.002)
  const led = new MeshBasicMaterial({color:'#ffedc0'})
  for (const s of [-1,1]) {
    const end = s*(w/2-0.026)
    block(shelf,black,end,-y/2,-0.067,0.025,y,0.035,0.004)
    block(shelf,black,end,-0.032,0,0.027,0.016,0.188,0.003)
    block(shelf,led,end,-y/2,-0.048,0.008,y-0.058,0.003)
  }
  block(shelf,black,0,-0.028,0.077,w-0.085,0.006,0.017)
  block(shelf,led,0,-0.032,0.077,w-0.087,0.003,0.009)
  monitor(top,connect,false)
  monitor(top,connect,true)
}
