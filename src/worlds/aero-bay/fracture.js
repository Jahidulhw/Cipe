import { Float32BufferAttribute, Vector3 } from 'three'
import { bay } from '../../config.js'

// Give each triangle its own pivot. Shared vertices would stretch into
// sheets as the pieces separate. All copies still use one instanced draw.
export function fractureGeometry(geometry) {
  const pieces = geometry.index ? geometry.toNonIndexed() : geometry
  const position = pieces.attributes.position
  const pivot = new Float32Array(position.count*3)
  const center = new Vector3(), point = new Vector3()
  for (let i=0;i<position.count;i+=3) {
    center.set(0,0,0)
    for (let j=i;j<i+3;j++) center.add(point.fromBufferAttribute(position,j))
    center.divideScalar(3)
    for (let j=i;j<i+3;j++) center.toArray(pivot,j*3)
  }
  pieces.setAttribute('pivot',new Float32BufferAttribute(pivot,3))
  return pieces
}

const gravity = bay.corruption.gravity.toFixed(3)
const spread = bay.corruption.collapseSpread.toFixed(3)
const ground = 'texture2D(land,center.xz/(' + bay.terrainSize.toFixed(1) + '+cellSize)+.5).r'

// A gust strips each crown in a different order. The motion is evaluated
// from the hunt clock, so pausing doesn't advance any of the debris.
export const shatter = {
  declarations: 'attribute vec3 pivot;',
  vertex: `
    if (elapsed >= 0.) {
      vec3 origin = transform[3].xyz;
      vec3 center = origin + m*pivot;
      vec2 id = center.xz + center.y*.613;
      float seed = hash(id);
      float delay = ${spread}*hash(origin.xz) + .32*seed;
      float t = max(0.,elapsed-delay);
      if (t > 0.) {
        vec3 local = P-center;
        float spin = (seed-.5)*t*18.;
        mat2 turn = mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
        local.xy = turn*local.xy;
        local.yz = turn*local.yz;
        N.xy = turn*N.xy;
        N.yz = turn*N.yz;
        vec3 impulse = (center-origin)*(.42+seed) + vec3(1.+seed,hash(-id)*3.,seed-.5);
        center += impulse*t + vec3(1.4,-.5*${gravity},.21)*t*t;
        float floorY = ${ground};
        float fade = smoothstep(floorY,floorY+.48,center.y)*(1.-smoothstep(1.6,2.7,t));
        P = center + local*fade*(1.-.73*smoothstep(0.,.83,t));
      }
    }
  `,
}

// Long pieces of actual branches break free, tip over and settle at the
// local slope. Short stubs remain attached to the standing forks.
export const snap = `
  if (elapsed >= 0.) {
    vec3 center = transform[3].xyz;
    float seed = hash(center.xz);
    float t = max(0.,elapsed-${spread}*seed);
    vec3 axis = normalize(m[1]);
    vec2 along = normalize(axis.xz);
    vec3 across = vec3(along.y,0.,-along.x);
    float fall = min(t,2.);
    center.xz += along*(.6+seed)*min(fall,1.18);
    center.y += fall*(.7-.5*${gravity}*fall);
    float floorY = ${ground};
    center.y = max(center.y,floorY+.026);
    float tip = smoothstep(.0,1.,fall);
    vec3 down = normalize(mix(axis,vec3(along.x,0.,along.y),tip));
    P = center + down*position.y*length(m[1])
      + (across*position.x + cross(across,down)*position.z)*length(m[0]);
    float soil = texture2D(land,P.xz/(${bay.terrainSize.toFixed(1)}+cellSize)+.5).r;
    P.y += (soil-floorY)*tip;
    N = normalize(across*normal.x+down*normal.y+cross(across,down)*normal.z);
  }
`

// The distant skyline sits on its own island. Towers buckle at the base
// while parapets and roof panels slip loose and fall into the sea.
export const buckle = `
  if (elapsed >= 0. && transform[3].z < -108. && transform[3].y > -7.) {
    vec3 origin = transform[3].xyz;
    vec2 needle = vec2(${bay.skyline.x.toFixed(1)},${bay.skyline.z.toFixed(1)});
    bool mainTower = length(origin.xz-needle) < 10.5;
    vec2 foot = mainTower ? needle : origin.xz;
    float seed = hash(foot);
    float age = max(0.,elapsed-(mainTower ? .36 : seed*4.));
    float t = smoothstep(0.,${bay.corruption.skylineFall.toFixed(2)},age);
    float angle = t*t*(mainTower ? -.79 : (seed-.5)*1.64);
    vec2 hinge = vec2(foot.x,${bay.sea.toFixed(1)});
    P.xy = hinge + mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(P.xy-hinge);
    float loose = step(length(m[1]),3.);
    P.y -= loose*min(145.,max(0.,age-1.)*max(0.,age-1.)*${gravity}*.5);
    P.y -= mainTower ? 13.*t : t*min(15.,seed*30.);
  }
`

export const plunge = `
  if (elapsed >= 0.) {
    vec3 origin = transform[3].xyz;
    float drop = max(0.,elapsed-2.1*hash(origin.xz));
    P.x += 2.3*drop;
    P.y -= .5*${gravity}*drop*drop;
    P.xz = mix(P.xz,origin.xz+vec2(2.3*drop,0.),.72*smoothstep(.2,1.8,drop));
  }
`
