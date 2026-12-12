// Draws the poured tea as one liquid body from its particles
// (screen-space fluid rendering, after van der Laan et al. 2009):
// sphere depth -> bilateral smoothing -> normals; additive thickness;
// then one composite with refraction, Beer–Lambert colour, Fresnel and a highlight.
// Without float render targets it falls back to lit sphere impostors.
import { THREE } from './stage.js';

const FULLSCREEN_VS = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// shared by the depth, thickness and impostor passes
const POINT_VS = /* glsl */ `
  uniform float uRadius;
  uniform float uScale; // pixels per unit at distance 1
  varying vec3 vCentre;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vCentre = mv.xyz;
    gl_PointSize = uRadius * uScale * 2.0 / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const SPHERE = /* glsl */ `
  // view-space point on the sphere under this fragment, or discard
  vec3 spherePoint(out vec3 n) {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    c.y = -c.y;
    float q = dot(c, c);
    if (q > 1.0) discard;
    n = vec3(c, sqrt(1.0 - q));
    return vCentre + n * uRadius;
  }
  // in front of the opaque scene?
  float sceneViewZ(vec2 fragCoord) {
    float d = texture2D(uSceneDepth, fragCoord / uSize).x;
    return perspectiveDepthToViewZ(d, uNear, uFar);
  }`;

const DEPTH_FS = /* glsl */ `
  #include <packing>
  uniform mat4 projectionMatrix;
  uniform float uRadius, uNear, uFar;
  uniform vec2 uSize;
  uniform sampler2D uSceneDepth;
  varying vec3 vCentre;
  ${SPHERE}
  void main() {
    vec3 n;
    vec3 p = spherePoint(n);
    if (p.z < sceneViewZ(gl_FragCoord.xy) - uRadius * 0.5) discard;
    vec4 clip = projectionMatrix * vec4(p, 1.0);
    gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
    gl_FragColor = vec4(-p.z, 0.0, 0.0, 1.0);
  }`;

const THICK_FS = /* glsl */ `
  #include <packing>
  uniform float uRadius, uNear, uFar;
  uniform vec2 uSize;
  uniform sampler2D uSceneDepth;
  varying vec3 vCentre;
  ${SPHERE}
  void main() {
    vec3 n;
    vec3 p = spherePoint(n);
    if (p.z < sceneViewZ(gl_FragCoord.xy) - uRadius * 0.5) discard;
    gl_FragColor = vec4(2.0 * n.z * uRadius * 0.6, 0.0, 0.0, 1.0);
  }`;

// separable bilateral blur of the depth; radius shrinks with distance
const BLUR_FS = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec2 uTexel, uDir;
  uniform float uRadius, uScale;
  varying vec2 vUv;
  void main() {
    float d = texture2D(uDepth, vUv).x;
    if (d <= 0.0) { gl_FragColor = vec4(0.0); return; }
    float px = clamp(uRadius * uScale / d * 2.5, 1.0, 24.0);
    float sigma = px * 0.5, range = uRadius * 3.0;
    float sum = 0.0, wsum = 0.0;
    for (int i = -24; i <= 24; i++) {
      float x = float(i);
      if (abs(x) > px) continue;
      float s = texture2D(uDepth, vUv + uDir * uTexel * x).x;
      if (s <= 0.0) continue;
      float w = exp(-x * x / (2.0 * sigma * sigma)) * exp(-pow((s - d) / range, 2.0));
      sum += s * w; wsum += w;
    }
    gl_FragColor = vec4(sum / wsum, 0.0, 0.0, 1.0);
  }`;

const COMPOSITE_FS = /* glsl */ `
  uniform sampler2D uScene, uDepth, uThick;
  uniform vec2 uTexel;
  uniform float uP00, uP11, uRef;
  uniform vec3 uColour, uLight;
  varying vec2 vUv;

  vec3 viewPos(vec2 uv, float d) {
    vec2 ndc = uv * 2.0 - 1.0;
    return vec3(ndc.x * d / uP00, ndc.y * d / uP11, -d);
  }
  void main() {
    vec4 bg = texture2D(uScene, vUv);
    float d = texture2D(uDepth, vUv).x;
    if (d <= 0.0) { gl_FragColor = bg; }
    else {
      vec3 P = viewPos(vUv, d);
      // normal from the smoothed depth, taking the smaller step on each axis
      float dl = texture2D(uDepth, vUv - vec2(uTexel.x, 0.0)).x, dr = texture2D(uDepth, vUv + vec2(uTexel.x, 0.0)).x;
      float db = texture2D(uDepth, vUv - vec2(0.0, uTexel.y)).x, dt = texture2D(uDepth, vUv + vec2(0.0, uTexel.y)).x;
      vec3 ddx = (dr > 0.0 && (dl <= 0.0 || abs(dr - d) < abs(d - dl))) ? viewPos(vUv + vec2(uTexel.x, 0.0), dr) - P : P - viewPos(vUv - vec2(uTexel.x, 0.0), dl > 0.0 ? dl : d);
      vec3 ddy = (dt > 0.0 && (db <= 0.0 || abs(dt - d) < abs(d - db))) ? viewPos(vUv + vec2(0.0, uTexel.y), dt) - P : P - viewPos(vUv - vec2(0.0, uTexel.y), db > 0.0 ? db : d);
      vec3 n = normalize(cross(ddx, ddy));
      if (n.z < 0.0) n = -n;
      vec3 v = normalize(-P);

      float t = texture2D(uThick, vUv).x;
      // tea seen through t units of tea: Beer–Lambert, tinted at least a little
      vec3 trans = pow(max(uColour, vec3(0.002)), vec3(t / uRef));
      trans = clamp(trans, uColour * 0.55, mix(vec3(1.0), uColour, 0.35));
      float cover = 1.0 - dot(trans, vec3(0.3333));

      vec4 behind = texture2D(uScene, vUv + n.xy * min(t, 0.06) * 0.6);
      // porcelain or pot behind: refract it; the page behind (alpha 0): the tea's own colour
      vec3 rgb = behind.rgb * trans + (1.0 - behind.a) * uColour * 0.85 * cover;
      float a = behind.a + (1.0 - behind.a) * cover;

      float F = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      vec3 rv = reflect(-v, n);
      vec3 env = mix(vec3(0.32, 0.26, 0.2), vec3(1.0, 0.94, 0.84), smoothstep(-0.3, 0.8, rv.y)) * 1.25;
      vec3 h = normalize(uLight + v);
      float spec = pow(max(dot(n, h), 0.0), 140.0) * 2.2;
      vec3 add = F * env + spec;
      rgb += add;
      a = clamp(a + dot(add, vec3(0.3333)) * (1.0 - a), 0.0, 1.0);
      float edge = smoothstep(0.0, 0.004, t);
      gl_FragColor = mix(bg, vec4(rgb, a), edge);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const IMPOSTOR_FS = /* glsl */ `
  uniform float uRadius;
  uniform vec3 uColour, uLight;
  varying vec3 vCentre;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    c.y = -c.y;
    float q = dot(c, c);
    if (q > 1.0) discard;
    vec3 n = vec3(c, sqrt(1.0 - q));
    vec3 v = normalize(-(vCentre + n * uRadius));
    float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    float spec = pow(max(dot(n, normalize(uLight + v)), 0.0), 90.0) * 1.6;
    vec3 rgb = uColour * (0.55 + 0.45 * max(dot(n, uLight), 0.0)) + F * vec3(0.9, 0.85, 0.78) + spec;
    gl_FragColor = vec4(rgb, 0.9);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createFluid(stage, { slots, radius }) {
  const { renderer, camera } = stage;
  const screenMode = renderer.extensions.has('EXT_color_buffer_float') && !new URLSearchParams(location.search).has('impostor');
  const R = radius * 2.2; // drawn larger than the collision radius so a stretched stream stays whole

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(slots * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setDrawRange(0, 0);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

  const colour = new THREE.Color('#c88a3c');
  const light = new THREE.Vector3();
  const lightWorld = new THREE.Vector3(-2.5, 4, 3).normalize();
  const shared = { uRadius: { value: R }, uScale: { value: 1 } };
  const points = (fs, extra = {}, opts = {}) => {
    const m = new THREE.Points(geometry, new THREE.ShaderMaterial({ vertexShader: POINT_VS, fragmentShader: fs, uniforms: { ...shared, ...extra }, ...opts }));
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(m);
    return { mesh: m, scene };
  };
  let count = 0;

  function setScale(h) { shared.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)); }
  function updateLight() { light.copy(lightWorld).transformDirection(camera.matrixWorldInverse); }

  if (!screenMode) {
    const imp = points(IMPOSTOR_FS, { uColour: { value: colour }, uLight: { value: light } }, { transparent: true, depthWrite: true });
    const offResize = stage.onResize((w, h, pr) => setScale(h * pr));
    const offDraw = stage.onDraw((r, scene, cam) => {
      r.render(scene, cam);
      if (!count) return;
      updateLight();
      const auto = r.autoClear;
      r.autoClear = false;
      r.render(imp.scene, cam);
      r.autoClear = auto;
    });
    return {
      mode: 'impostor',
      setParticles(pos, n, matrixWorld) { set(pos, n, matrixWorld, [imp.mesh]); },
      setColour(hex) { colour.set(hex); stage.render(); },
      dispose() { offDraw(); offResize(); geometry.dispose(); imp.mesh.material.dispose(); },
    };
  }

  // ---- screen-space mode ----
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  sceneRT.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const floatRT = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const depthRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const blurA = floatRT(), blurB = floatRT();
  const thickRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false });

  // what hides the tea: the objects without their paper edges, so a stream
  // leaving the spout is not cut off by the spout's own scissor border
  const occRT = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat });
  occRT.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });

  const size = new THREE.Vector2(1, 1);
  const depthUniforms = { uNear: { value: camera.near }, uFar: { value: camera.far }, uSize: { value: size }, uSceneDepth: { value: occRT.depthTexture } };
  const depthPass = points(DEPTH_FS, depthUniforms);
  const thickPass = points(THICK_FS, depthUniforms, { blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const texel = new THREE.Vector2();
  const blur = new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VS, fragmentShader: BLUR_FS, uniforms: { uDepth: { value: null }, uTexel: { value: texel }, uDir: { value: new THREE.Vector2() }, uRadius: shared.uRadius, uScale: shared.uScale }, depthTest: false, depthWrite: false });
  const composite = new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VS, fragmentShader: COMPOSITE_FS, depthTest: false, depthWrite: false,
    uniforms: { uScene: { value: sceneRT.texture }, uDepth: { value: blurB.texture }, uThick: { value: thickRT.texture }, uTexel: { value: texel }, uP00: { value: 1 }, uP11: { value: 1 }, uRef: { value: 0.03 }, uColour: { value: colour }, uLight: { value: light } },
  });

  const offResize = stage.onResize((w, h, pr) => {
    const W = Math.round(w * pr), H = Math.round(h * pr);
    sceneRT.setSize(W, H);
    // the liquid passes run below CSS resolution: the surface is smoothed anyway,
    // and on an integrated GPU this is what keeps the pour near 60 fps
    const fw = Math.max(1, Math.round(w * 0.6)), fh = Math.max(1, Math.round(h * 0.6));
    occRT.setSize(fw, fh); depthRT.setSize(fw, fh); blurA.setSize(fw, fh); blurB.setSize(fw, fh); thickRT.setSize(fw, fh);
    size.set(fw, fh);
    texel.set(1 / fw, 1 / fh);
    setScale(fh);
  });

  if (new URLSearchParams(location.search).has('debug')) globalThis.__fluid = { renderer, occRT, depthRT, blurB, thickRT, size, depthPass, thickPass, geometry, depthUniforms };
  const quadPass = (r, material, target) => { quad.material = material; r.setRenderTarget(target); r.render(quadScene, quadCam); };
  const clear = new THREE.Color(0, 0, 0);

  const draw = (r, scene, cam) => {
    if (!count) { r.setRenderTarget(null); r.render(scene, cam); return; }
    updateLight();
    composite.uniforms.uP00.value = cam.projectionMatrix.elements[0];
    composite.uniforms.uP11.value = cam.projectionMatrix.elements[5];
    const oldClear = r.getClearColor(new THREE.Color()), oldAlpha = r.getClearAlpha();
    r.setClearColor(clear, 0);
    // 1. the table without the tea
    r.setRenderTarget(sceneRT); r.clear(); r.render(scene, cam);
    // 1b. its depth without the paper edges
    const edges = [];
    scene.traverse((o) => { if (o.userData.isEdge && o.visible) { edges.push(o); o.visible = false; } });
    scene.overrideMaterial = depthOnly;
    r.setRenderTarget(occRT); r.clear(); r.render(scene, cam);
    scene.overrideMaterial = null;
    edges.forEach((o) => { o.visible = true; });
    // 2. nearest sphere depth per pixel
    r.setRenderTarget(depthRT); r.clear(); r.render(depthPass.scene, cam);
    // 3. smooth it into a surface
    blur.uniforms.uDepth.value = depthRT.texture;
    for (let k = 0; k < 2; k++) {
      blur.uniforms.uDir.value.set(1, 0); quadPass(r, blur, blurA);
      blur.uniforms.uDepth.value = blurA.texture; blur.uniforms.uDir.value.set(0, 1); quadPass(r, blur, blurB);
      blur.uniforms.uDepth.value = blurB.texture;
    }
    // 4. how much tea each pixel looks through
    r.setRenderTarget(thickRT); r.clear(); r.render(thickPass.scene, cam);
    // 5. everything together, to the canvas
    r.setClearColor(oldClear, oldAlpha);
    quadPass(r, composite, null);
  };
  const offDraw = stage.onDraw(draw);
  if (globalThis.__fluid) globalThis.__fluid.draw = draw;

  function set(pos, n, matrixWorld, meshes) {
    count = n;
    posAttr.array.set(pos.subarray(0, n * 3));
    posAttr.clearUpdateRanges();
    posAttr.addUpdateRange(0, n * 3);
    posAttr.needsUpdate = true;
    geometry.setDrawRange(0, n);
    // the points sit alone in their own scene, so their local matrix is their world matrix
    // (render() recomputes matrixWorld from it every frame)
    for (const m of meshes) { m.matrix.copy(matrixWorld); m.matrixWorld.copy(matrixWorld); }
    stage.render();
  }

  return {
    mode: 'screen',
    setParticles(pos, n, matrixWorld) { set(pos, n, matrixWorld, [depthPass.mesh, thickPass.mesh]); },
    setColour(hex) { colour.set(hex); stage.render(); },
    dispose() {
      offDraw(); offResize();
      [sceneRT, occRT, depthRT, blurA, blurB, thickRT].forEach((t) => t.dispose());
      geometry.dispose();
      [depthPass.mesh.material, thickPass.mesh.material, blur, composite].forEach((m) => m.dispose());
    },
  };
}
