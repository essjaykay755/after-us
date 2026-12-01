// ════════════════════════════════════════════════════════════════════
//  PAINTERLY MATERIALS — Lambert, re-voiced: soft banded light, cool
//  shadows, world-space brushwork, moss & fading that follow the century
// ════════════════════════════════════════════════════════════════════
const BAND_LIGHT = THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
  `float _d = dot( geometryNormal, directLight.direction );
  #ifdef PAINT_FOLIAGE
    float dotNL = 0.36 + 0.64 * smoothstep(-0.45, 0.75, _d);
  #else
    float dotNL = smoothstep(-0.04, 0.16, _d) * 0.5 + smoothstep(0.28, 0.52, _d) * 0.28 + smoothstep(0.62, 0.92, _d) * 0.22;
  #endif`);

function paintMat(o = {}) {
  const m = new THREE.MeshLambertMaterial({
    map: o.map || null, color: o.color !== undefined ? new C3(o.color) : new C3(0xffffff),
    vertexColors: !!o.vertexColors, side: o.side ?? THREE.FrontSide,
    alphaTest: o.alphaTest || 0, transparent: !!o.transparent, opacity: o.opacity ?? 1,
    emissive: o.emissive ? new C3(o.emissive) : new C3(0), depthWrite: o.depthWrite ?? true,
  });
  const mu = {
    uBrushAmt: { value: o.brush ?? 0.22 }, uBrushScale: { value: o.brushScale ?? 0.13 },
    uMoss: { value: o.moss ?? 0 }, uFade: { value: o.fade ?? 0 }, uGrime: { value: o.grime ?? 0 },
    uSway: { value: o.sway ?? 0 }, uThick: { value: 1 }, uAtlas: { value: new THREE.Vector2(o.atlas?.[0] || 1, o.atlas?.[1] || 1) },
    uRust: { value: o.rust ?? 0 }, uSteel: { value: col(o.steel || '#8d8c88') },
    uMap1: { value: o.map1 || null }, uOrder: { value: o.order || null }, uLush: { value: 0 },
    uMossBias: { value: o.mossBias ?? 0 },
  };
  m.userData.u = mu;
  const flags = { fol: !!o.foliage, sway: o.swayMode || '', grow: !!o.grow, die: !!o.die, atlas: !!o.atlas, ground: !!o.ground, rust: !!o.rust, nolight: !!o.nolight, hang: !!o.hang };
  m.customProgramCacheKey = () => 'paint' + JSON.stringify(flags);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, mu);
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    const defs = (flags.fol ? '#define PAINT_FOLIAGE\n' : '') + (flags.sway ? `#define SWAY_${flags.sway.toUpperCase()}\n` : '') + (flags.grow ? '#define PAINT_GROW\n' : '') + (flags.die ? '#define PAINT_DIE\n' : '') + (flags.atlas ? '#define PAINT_ATLAS\n' : '') + (flags.ground ? '#define PAINT_GROUND\n' : '') + (flags.rust ? '#define PAINT_RUST\n' : '') + (flags.hang ? '#define PAINT_HANG\n' : '');
    vs = defs + `
      uniform float uTime, uStep, uSway, uThick, uYear, uWind; uniform vec2 uAtlas;
      varying vec3 vWP; varying float vLocalY;
      #ifdef PAINT_GROW
        attribute vec3 aCenter;
      #endif
      #ifdef PAINT_DIE
        attribute vec3 aCenter; attribute float aDie;
      #endif
      #ifdef PAINT_HANG
        attribute float aHang;
      #endif
      #ifdef PAINT_ATLAS
        attribute float aTile;
      #endif
      ` + vs;
    vs = vs.replace('#include <uv_vertex>', `#include <uv_vertex>
      #if defined(PAINT_ATLAS) && defined(USE_MAP)
        vMapUv += vec2(mod(aTile, uAtlas.x), floor(aTile / uAtlas.x)) / uAtlas;
      #endif`);
    vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLocalY = position.y;
      #ifdef PAINT_GROW
        transformed = aCenter + (transformed - aCenter) * uThick;
      #endif
      #ifdef PAINT_DIE
        if (uYear > aDie) transformed = aCenter;
      #endif
      vec3 _io = vec3(0.0);
      #ifdef USE_INSTANCING
        _io = instanceMatrix[3].xyz;
      #endif
      float _ph = dot(_io, vec3(0.37, 0.11, 0.53));
      float _st = floor((uTime + fract(_ph * 0.17) * 0.083) * 12.0) / 12.0; // stepped clock, own phase
      #ifdef SWAY_GRASS
        { float h = max(position.y, 0.0); float b = h * h * uSway * uWind;
          float t = uTime;
          transformed.x += b * (sin(t * 1.3 + _ph) * 0.8 + sin(t * 2.9 + _ph * 1.7) * 0.25);
          transformed.z += b * (cos(t * 1.1 + _ph * 0.7) * 0.5); }
      #endif
      #ifdef SWAY_STEP
        { float h = max(position.y, 0.0); float b = h * uSway * uWind;
          transformed.x += b * sin(_st * 2.3 + _ph); transformed.z += b * cos(_st * 1.9 + _ph * 1.3) * 0.6; }
      #endif
      #ifdef SWAY_FLUTTER
        { float a = sin(_st * 2.1 + _ph) * uSway * uWind, c = cos(_st * 1.7 + _ph * 1.3) * uSway * 0.7 * uWind;
          mat3 rx = mat3(1.0,0.0,0.0, 0.0,cos(a),sin(a), 0.0,-sin(a),cos(a));
          mat3 rz = mat3(cos(c),sin(c),0.0, -sin(c),cos(c),0.0, 0.0,0.0,1.0);
          transformed = rz * rx * transformed; }
      #endif
      #ifdef PAINT_HANG
        { float w = aHang * aHang * uSway * uWind; transformed.x += w * sin(_st * 1.6 + _ph + aHang * 1.5); transformed.z += w * 0.6 * cos(_st * 1.3 + _ph); }
      #endif`);
    vs = vs.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 _wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _wp = instanceMatrix * _wp;
        #endif
        vWP = (modelMatrix * _wp).xyz; }`);

    fs = defs + `
      uniform sampler2D uBrush, uNoise; uniform float uBrushAmt, uBrushScale, uAge, uMoss, uFade, uGrime, uRust, uYear, uLush, uMossBias;
      uniform vec3 uMossCol, uMossCol2, uSteel;
      #ifdef PAINT_GROUND
        uniform sampler2D uMap1, uOrder;
      #endif
      varying vec3 vWP; varying float vLocalY;
      vec3 triN(vec3 p, vec3 w, float s) {
        return texture2D(uNoise, p.zy * s).rgb * w.x + texture2D(uNoise, p.xz * s).rgb * w.y + texture2D(uNoise, p.xy * s).rgb * w.z;
      }
      ` + fs;
    fs = fs.replace('#include <lights_lambert_pars_fragment>', BAND_LIGHT);
    fs = fs.replace('#include <map_fragment>', `
      #ifdef PAINT_GROUND
        { vec4 a = texture2D(map, vMapUv), b = texture2D(uMap1, vMapUv); float ord = texture2D(uOrder, vMapUv).r;
          float jitter = (texture2D(uNoise, vMapUv * 9.0).r - 0.5) * 0.08;
          float k = smoothstep(ord - 0.035, ord + 0.035, uLush + jitter);
          vec3 c = mix(a.rgb, b.rgb, k);
          float rim = smoothstep(0.0, 0.5, k) * (1.0 - smoothstep(0.5, 1.0, k));
          c *= 1.0 - rim * 0.28; // pigment pooling at the advancing edge
          diffuseColor.rgb *= c; }
      #else
        #include <map_fragment>
      #endif
      #ifdef PAINT_RUST
        { float r = clamp(uAge * 3.2 + (texture2D(uNoise, vWP.xz * 0.11).g - 0.5) * 0.6, 0.0, 1.0);
          diffuseColor.rgb = mix(uSteel * (0.8 + 0.4 * texture2D(uNoise, vWP.xz * 0.9).r), diffuseColor.rgb, mix(uRust, 1.0, r)); }
      #endif`);
    fs = fs.replace('#include <lights_lambert_fragment>', `
      { vec3 wN = normalize(inverseTransformDirection(normal, viewMatrix));
        vec3 tw = pow(abs(wN), vec3(4.0)); tw /= (tw.x + tw.y + tw.z + 1e-4);
        float s = uBrushScale;
        float br = texture2D(uBrush, vWP.zy * s).r * tw.x + texture2D(uBrush, vWP.xz * s).r * tw.y + texture2D(uBrush, vWP.xy * s).r * tw.z;
        diffuseColor.rgb *= 1.0 + (br - 0.5) * uBrushAmt;
        vec3 nz = triN(vWP, tw, 0.045);
        vec3 nf = triN(vWP, tw, 0.21);
        if (uFade > 0.0) { float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          vec3 faded = mix(vec3(l), diffuseColor.rgb, 0.5) * 1.06 + vec3(0.035, 0.03, 0.02);
          diffuseColor.rgb = mix(diffuseColor.rgb, faded, clamp(uAge * 1.6, 0.0, 1.0) * uFade * (0.6 + 0.6 * nz.g)); }
        if (uGrime > 0.0) { float g = (1.0 - smoothstep(0.6, 2.6, vWP.y)) * 0.5 + nf.r * 0.3;
          diffuseColor.rgb *= 1.0 - clamp(uAge * 1.5, 0.0, 1.0) * uGrime * g; }
        if (uMoss > 0.0) {
          float up = wN.y, low = 1.0 - smoothstep(0.3, 4.5, vWP.y);
          float m = nz.b * 0.9 + nf.g * 0.35 + up * 0.38 + low * 0.3 + uMossBias;
          float thr = 1.95 - uAge * 1.2 * uMoss;
          float mk = smoothstep(thr, thr + 0.07, m);
          vec3 mc = mix(uMossCol2, uMossCol, nf.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, mc * (0.9 + 0.25 * br), mk * 0.92);
        }
      }
      #include <lights_lambert_fragment>`);
    fs = fs.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= vec3(0.93, 0.99, 1.1);`);
    sh.vertexShader = vs; sh.fragmentShader = fs;
  };
  return m;
}

// depth material for shadow casters whose vertices move in the shader
function depthFor(mat, flags) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: mat.alphaTest });
  d.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, mat.userData.u);
    let vs = sh.vertexShader;
    const defs = (flags.grow ? '#define PAINT_GROW\n' : '') + (flags.die ? '#define PAINT_DIE\n' : '');
    vs = defs + `uniform float uThick, uYear;
      #ifdef PAINT_GROW
        attribute vec3 aCenter;
      #endif
      #ifdef PAINT_DIE
        attribute vec3 aCenter; attribute float aDie;
      #endif
      ` + vs;
    vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef PAINT_GROW
        transformed = aCenter + (transformed - aCenter) * uThick;
      #endif
      #ifdef PAINT_DIE
        if (uYear > aDie) transformed = aCenter;
      #endif`);
    sh.vertexShader = vs;
  };
  d.customProgramCacheKey = () => 'depth' + JSON.stringify(flags);
  return d;
}

const MAT = {};
function buildMaterials() {
  MAT.brick = paintMat({ map: TEX.brick, atlas: [2, 2], moss: 0.62, fade: 0.2, grime: 0.3, brush: 0.18 });
  MAT.plaster = paintMat({ map: TEX.plaster, moss: 0.6, grime: 0.3, brush: 0.15 });
  MAT.tile = paintMat({ map: TEX.tile, moss: 1.0, fade: 0.4, brush: 0.2, mossBias: 0.05 });
  MAT.wood = paintMat({ map: TEX.wood, moss: 0.9, fade: 0.5, grime: 0.3, brush: 0.2 });
  MAT.woodDark = paintMat({ map: TEX.wood, color: '#8a7058', moss: 0.9, grime: 0.3, brush: 0.2 });
  MAT.cream = paintMat({ map: TEX.paintCream, moss: 0.7, fade: 0.8, grime: 0.4, brush: 0.18 });
  MAT.sage = paintMat({ map: TEX.paintSage, moss: 0.7, fade: 0.9, grime: 0.3, brush: 0.18 });
  MAT.ox = paintMat({ map: TEX.paintOx, moss: 0.6, fade: 0.9, grime: 0.3, brush: 0.18 });
  MAT.stone = paintMat({ map: TEX.stone, moss: 1.0, grime: 0.25, brush: 0.2, mossBias: 0.05 });
  MAT.rust = paintMat({ map: TEX.rust, moss: 0.4, brush: 0.2 });
  MAT.iron = paintMat({ map: TEX.rust, color: '#5a6660', rust: 0.15, steel: '#3f4b47', moss: 0.5, brush: 0.15 });
  MAT.rail = paintMat({ map: TEX.rust, rust: 0.0, steel: '#9a9790', moss: 0.25, brush: 0.12 });
  MAT.glass = paintMat({ map: TEX.glass, transparent: true, opacity: 0.88, brush: 0.05, moss: 0.3 });
  MAT.sign = paintMat({ map: TEX.sign, fade: 0.9, moss: 0.5, brush: 0.1 });
  MAT.sign2 = paintMat({ map: TEX.sign2, fade: 0.9, moss: 0.5, brush: 0.1 });
  MAT.clock = paintMat({ map: TEX.clock, fade: 0.7, brush: 0.08 });
  MAT.ink = paintMat({ color: '#2a2622', brush: 0.1 });
  MAT.debris = paintMat({ map: TEX.stone, color: '#e0c9b4', moss: 1.1, brush: 0.2, mossBias: 0.12 });
  MAT.ballast = paintMat({ map: TEX.stone, moss: 1.0, brush: 0.25, mossBias: -0.05 });
  MAT.rock = paintMat({ map: TEX.stone, moss: 1.1, brush: 0.25, mossBias: 0.1 });
  MAT.soil = paintMat({ map: TEX.soil, brush: 0.12 });
  MAT.bark = paintMat({ map: TEX.bark, grow: true, moss: 0.6, brush: 0.18, mossBias: -0.1 });
  MAT.mossClump = paintMat({ map: TEX.moss, brush: 0.2 });
  MAT.ivyStem = paintMat({ color: '#5b4b38', die: true, brush: 0.1 });
}

