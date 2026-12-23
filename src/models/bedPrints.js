import { noise } from './kit.js'
import { woven } from './finishes.js'

function shape(ctx, fill, d, outline, width=2) {
  const path=new Path2D(d)
  if(fill) {
    ctx.fillStyle=fill
    ctx.fill(path)
  }
  if(outline) {
    ctx.lineWidth=width
    ctx.strokeStyle=outline
    ctx.stroke(path)
  }
}
function ellipse(ctx, fill, x, y, rx, ry, rotation=0) {
  ctx.fillStyle=fill
  ctx.beginPath()
  ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2)
  ctx.fill()
}
function star(ctx,x,y,r,fill){
  ctx.fillStyle=fill
  ctx.beginPath()
  for(let i=0;i<10;i++){
    const a=Math.PI*i/5
    const l=i%2?r*.46:r
    ctx.lineTo(x+l*Math.sin(a),y-l*Math.cos(a))
  }
  ctx.fill()
}

// Offset rows of blue, inked comic panels. Each panel clips its own art.
export function patchwork(ctx,w,h){
  const rand=noise(86)
  const palette=['#142c54','#204468','#486e95','#83b4c9','#b4d3dc','#e4e8df']
  ctx.fillStyle=palette[4]
  ctx.fillRect(0,0,w,h)
  const widths=[[2,3,2,1],[3,1,2,2],[1,2,3,2],[2,2,1,3]]
  const stamps=[
    'M-180 91L-56 -9 -119 -43 -46 -34 -22 -87 3 -47 60 -64 44 -26 184 -77 67 9 156 76 16 36 -60 84 -39 35Z',
    'M-213 107L-71 7 -45 -54 7 -91 78 -88 116 -44 53 -67 34 -28 79 -19 26 9 24 42 -27 82 -33 122Z',
    'M-180 -108L-27 -40 19 -66 70 -39 180 -92 98 -23 169 23 64 26 9 114 -24 47 -133 43 -87 -8Z',
    'M-179 73L-88 9 -122 -15 -43 -27 -59 -91 25 -48 122 -99 81 -30 165 11 45 11 25 87 -42 46Z',
  ]
  for(let row=0;row<4;row++){
    let start=0
    for(const span of widths[row]){
      const dx=w*span/8,dy=h/4
      ctx.save()
      ctx.translate(start+dx/2,(row+.5)*dy)
      ctx.beginPath()
      ctx.rect(6-dx/2,6-dy/2,dx-12,dy-12)
      ctx.clip()
      const index=Math.floor(rand()*4)
      const base=palette[index],ink=palette[index===0?2:0],blue=palette[index===1?3:1]
      ctx.fillStyle=base
      ctx.fillRect(-dx/2,-dy/2,dx,dy)
      ctx.lineWidth=6
      ctx.strokeStyle=palette[3]
      ctx.strokeRect(10-dx/2,10-dy/2,dx-20,dy-20)
      ctx.scale(dx/300,dy/230)
      ctx.rotate((rand()-.5)*.59)
      for(let i=0;i<23;i++){
        const y=rand()*320-160
        shape(ctx,i%2?'#d3f4ff31':'#05193b27',`M-210 ${y}l420 -75 -420 ${76+rand()*8}Z`)
      }
      ellipse(ctx,blue,32,12,94,94)
      ellipse(ctx,base,58,9,83,83)
      if(rand()>.5)ctx.scale(-1,1)
      shape(ctx,ink,stamps[(row+span)%4],palette[3],3)
      shape(ctx,blue,'M-103 81L-42 -9 8 -29 -12 -3 79 -44 2 19 -49 32Z')
      shape(ctx,rand()>.67?palette[5]:palette[3],'M-71 54L13 -13 -12 -24 63 -39 -1 5 29 4Z')
      if(rand()>.48) star(ctx,-62,4,39,rand()>.6?palette[5]:palette[2])
      for(let i=0;i<550;i++){
        const x=(i%37)*7-130,y=Math.floor(i/37)*6+26
        ellipse(ctx,'#071b3938',x,y,1.65,1.65)
      }
      ctx.restore()
      start+=dx
    }
  }
  woven(ctx,w,h,132)
}

export function blueCase(ctx,w,h){
  ctx.fillStyle='#79abc5'
  ctx.fillRect(0,0,w,h)
  ctx.textAlign='center'
  ctx.lineJoin='round'
  ctx.font='1000 260px Impact, Arial Black, sans-serif'
  ctx.save()
  ctx.translate(w*.5,h*.56)
  ctx.scale(1.08,1.5)
  ctx.rotate(-.065)
  for(const [i,letter] of [...'NAVY'].entries()){
    ctx.strokeStyle='#c6dedc'
    ctx.lineWidth=19
    ctx.strokeText(letter,(i-1.5)*202,82,183)
    ctx.fillStyle=i%2?'#1b4773':'#142338'
    ctx.fillText(letter,(i-1.5)*202,82,183)
  }
  ctx.restore()
  for(let i=0;i<5;i++)star(ctx,104+i*199,h*.86,25,'#b6d5dd')
  woven(ctx,w,h,32)
}

function spaceSuit(ctx) {
  const ink='#355e96', light='#fffbee', green='#b3d552', shade='#c4dddf'
  const part=(color,d,thick=2)=>shape(ctx,color,d,ink,thick)
  ctx.lineJoin='round'
  part('#9695c8','M-32 -21L-132 -50 -127 -34 -49 -6 -45 25 130 43 128 27 52 6Z')
  part(light,'M-130 -52L115 14 115 27 -130 -39Z')
  for(let i=0;i<13;i++)shape(ctx,'#db7281',`M${i*18-130} ${-52+i*4.85}l8 2 -5 12 -8 -2Z`)
  part(ink,'M-24 12L22 13 30 58 -26 58Z')
  for(const side of [-1,1]){
    ctx.save()
    ctx.scale(side,1)
    part(light,'M1 45L26 38 32 72 26 98 37 127 20 129 15 91 2 80Z')
    part(green,'M20 117L36 111 52 129 50 139 22 139Z')
    part(shade,'M7 76L28 69 31 81 13 88Z')
    ctx.rotate(side<0? -1.91:.46)
    part(light,'M33 -14Q59 -18 63 6L62 24 79 55 72 65 57 58 40 27 32 13Z')
    part(green,'M38 -16L59 -8 64 8 43 10Z')
    part('#8778ae','M55 51L74 41 80 53 60 64Z')
    part(light,'M61 62L80 50 95 65 87 78 69 76Z')
    ctx.restore()
  }
  part(light,'M-49 -22Q0 -34 48 -22L43 12 26 39 -28 35 -44 13Z')
  part(green,'M-53 -18L-20 -26 34 -25 49 -18 35 3 5 12 -36 1Z')
  part(green,'M-29 37H30V52L4 64 -30 48Z')
  ellipse(ctx,ink,0,-36,44,39)
  ellipse(ctx,'#bef0f3',0,-36,42,37)
  ellipse(ctx,'#7866a3',1,-35,28,30)
  part('#ffdba8','M-21 -47Q0 -63 21 -46L19 -31 12 -15 -4 -12 -23 -32Z')
  for(const s of [-1,1]){
    ellipse(ctx,'white',s*10,-40,7,5)
    ellipse(ctx,ink,s*10+2,-40,2.7,3.8)
    shape(ctx,null,`M${s*3} -46l${s*15} -6`,ink,3)
    ellipse(ctx,green,s*35,-32,6,10)
  }
  part(light,'M-8 -28L15 -31Q5 -18 -8 -28Z')
  part(light,'M-41 -50Q-34 -74 1 -73L-10 -67Q-32 -65 -41 -50Z',1)
  ellipse(ctx,'#f36965',26,-5,6,6)
  for(let i=0;i<3;i++){
    ctx.fillStyle=['#497bb6','#54ac91','#dc6d56'][i]
    ctx.fillRect(-32+i*6,-10,5,7)
  }
  part('#efd370','M-14 0L0 4 14 0 0 10Z',1)
}

export function skyThrow(ctx,w,h){
  ctx.fillStyle='#60b2e6'
  ctx.fillRect(0,0,w,h)
  ctx.scale(w/1024,h/1024)
  for(let i=0;i<3;i++){
    ctx.strokeStyle=i===0?'#b0e3f088':'#3985c2ac'
    ctx.lineWidth=i===0?13:3
    for(let j=0;j<4;j++){
      const p=j*256+i*17+9
      ctx.beginPath()
      ctx.moveTo(0,p)
      ctx.lineTo(1024,p)
      ctx.moveTo(p,0)
      ctx.lineTo(p,1024)
      ctx.stroke()
    }
  }
  for(let i=0;i<4;i++){
    for(let j=0;j<4;j++){
      ctx.save()
      ctx.translate(128+i*256,128+j*256)
      ctx.rotate(((j*5+i*7)%9-4)*.28)
      if((i+j)%2){
        star(ctx,0,0,72,'#3f87b9')
        star(ctx,0,0,65,'#f1db78')
        star(ctx,-9,-9,34,'#fff1aa')
        ellipse(ctx,'#e8eee8',-32,-56,6,8)
      }else{
        ctx.scale(.89,.89)
        ctx.translate(0,-20)
        spaceSuit(ctx)
      }
      ctx.restore()
    }
  }
  woven(ctx,w,h,58)
}
