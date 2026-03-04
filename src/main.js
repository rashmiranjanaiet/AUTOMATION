import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

const canvas = document.getElementById("game");
const speedValue = document.getElementById("speedValue");
const altitudeValue = document.getElementById("altitudeValue");
const startBtn = document.getElementById("startBtn");
const statusLine = document.getElementById("statusLine");

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa9d6ff, 180, 7000);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 18000);
camera.position.set(0, 8, 18);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const hemi = new THREE.HemisphereLight(0xd9efff, 0x4f89a8, 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff7e8, 1.25);
sun.position.set(260, 380, -120);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x64afff) },
    midColor: { value: new THREE.Color(0x9dd5ff) },
    bottomColor: { value: new THREE.Color(0xeef8ff) }
  },
  vertexShader: `
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    varying vec3 vWorld;
    uniform vec3 topColor;
    uniform vec3 midColor;
    uniform vec3 bottomColor;
    void main() {
      float h = normalize(vWorld).y * 0.5 + 0.5;
      vec3 c1 = mix(bottomColor, midColor, smoothstep(0.0, 0.58, h));
      vec3 c2 = mix(c1, topColor, smoothstep(0.56, 1.0, h));
      gl_FragColor = vec4(c2, 1.0);
    }
  `
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), skyMat);
scene.add(skyDome);

const oceanUniforms = {
  uTime: { value: 0 },
  deepColor: { value: new THREE.Color(0x1f5d96) },
  shallowColor: { value: new THREE.Color(0x3d8fd1) },
  horizonColor: { value: new THREE.Color(0xaad8ff) }
};

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(18000, 18000, 300, 300),
  new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        float w1 = sin((p.x * 0.025) + (uTime * 1.0));
        float w2 = cos((p.y * 0.02) - (uTime * 0.8));
        float w3 = sin((p.x + p.y) * 0.015 + uTime * 0.6);
        p.z += (w1 + w2 * 0.7 + w3 * 0.5) * 2.8;
        vWave = p.z;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 deepColor;
      uniform vec3 shallowColor;
      uniform vec3 horizonColor;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        float h = clamp((vWorld.y + 20.0) / 80.0, 0.0, 1.0);
        float wave = clamp((vWave + 4.0) / 8.0, 0.0, 1.0);
        vec3 water = mix(deepColor, shallowColor, wave * 0.7 + h * 0.2);
        float horizonBlend = smoothstep(800.0, 6000.0, length(vWorld.xz));
        vec3 col = mix(water, horizonColor, horizonBlend * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  })
);
ocean.rotation.x = -Math.PI / 2;
ocean.position.y = 0;
scene.add(ocean);

const cloudGroup = new THREE.Group();
scene.add(cloudGroup);

function createCloud() {
  const g = new THREE.Group();
  const puffGeo = new THREE.SphereGeometry(1, 11, 9);
  const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
  const count = 4 + Math.floor(Math.random() * 5);
  for (let i = 0; i < count; i += 1) {
    const puff = new THREE.Mesh(puffGeo, puffMat);
    puff.position.set((Math.random() - 0.5) * 10, Math.random() * 2.4, (Math.random() - 0.5) * 8);
    puff.scale.setScalar(1.2 + Math.random() * 2.6);
    g.add(puff);
  }
  g.position.set((Math.random() - 0.5) * 5200, 130 + Math.random() * 460, (Math.random() - 0.5) * 5200);
  g.userData.drift = 2 + Math.random() * 4;
  return g;
}

for (let i = 0; i < 95; i += 1) {
  cloudGroup.add(createCloud());
}

const islandGroup = new THREE.Group();
scene.add(islandGroup);

function createIsland() {
  const radius = 26 + Math.random() * 80;
  const height = 20 + Math.random() * 95;
  const geo = new THREE.ConeGeometry(radius, height, 20, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x6f7f58, roughness: 0.88, metalness: 0.02 });
  const island = new THREE.Mesh(geo, mat);
  island.position.set((Math.random() - 0.5) * 7000, (height * 0.5) - 7, (Math.random() - 0.5) * 7000);
  island.rotation.y = Math.random() * Math.PI;
  island.castShadow = true;
  island.receiveShadow = true;
  islandGroup.add(island);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.45, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x7b8f61, roughness: 0.9, metalness: 0 })
  );
  cap.position.copy(island.position).add(new THREE.Vector3(0, height * 0.43, 0));
  cap.scale.set(1, 0.5, 1);
  cap.castShadow = true;
  cap.receiveShadow = true;
  islandGroup.add(cap);
}

for (let i = 0; i < 44; i += 1) {
  createIsland();
}

const planeRoot = new THREE.Group();
scene.add(planeRoot);

const planeState = {
  speed: 0,
  throttle: 0,
  throttleVel: 0,
  minSpeed: -120,
  maxSpeed: 245,
  yawVel: 0,
  pitchVel: 0,
  rollVel: 0,
  turnRate: 1.85,
  pitchRate: 1.35,
  rollRate: 2.25,
  climbForce: 24,
  forward: new THREE.Vector3(0, 0, -1),
  velocity: new THREE.Vector3()
};

let running = false;
let planeMesh = null;
const propellers = [];
const keys = {};
const dragState = { active: false, lastX: 0, lastY: 0 };
const cameraModes = ["back", "side", "front"];
const cameraPresets = {
  back: { offset: new THREE.Vector3(0.0, 4.8, 14.0), lookForward: 7.0 },
  side: { offset: new THREE.Vector3(8.0, 5.0, 10.0), lookForward: 6.0 },
  front: { offset: new THREE.Vector3(0.0, 4.0, -11.0), lookForward: 0.0 }
};
let cameraModeIndex = 2;

function getCameraModeLabel() {
  const mode = cameraModes[cameraModeIndex];
  if (mode === "back") return "Back view";
  if (mode === "side") return "Side view";
  return "Front view";
}

function setStatus(msg) {
  statusLine.textContent = msg;
}

function makeFallbackPlane() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc13b2e, roughness: 0.52, metalness: 0.2 });
  const light = new THREE.MeshStandardMaterial({ color: 0xe7e0d4, roughness: 0.84, metalness: 0.04 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.35, metalness: 0.58 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 10.5, 16), red);
  fuselage.rotation.z = Math.PI / 2;
  g.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.5, 16), red);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 6.4;
  g.add(nose);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 11.8), light);
  wing.position.set(0.5, 0.15, 0);
  g.add(wing);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 3.1), light);
  tailWing.position.set(-4.8, 0.8, 0);
  g.add(tailWing);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 0.15), light);
  fin.position.set(-5.05, 1.35, 0);
  g.add(fin);

  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 2.8), dark);
  prop.position.set(7.4, 0, 0);
  prop.rotation.x = Math.PI / 2;
  g.add(prop);
  propellers.push(prop);

  g.rotation.y = Math.PI;
  return g;
}

function mountPlane(root) {
  if (planeMesh) planeRoot.remove(planeMesh);
  propellers.length = 0;
  planeMesh = root;

  planeMesh.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const n = obj.name.toLowerCase();
    if (n.includes("prop") || n.includes("blade") || n.includes("rotor")) {
      propellers.push(obj);
    }
  });

  const box = new THREE.Box3().setFromObject(planeMesh);
  const size = box.getSize(new THREE.Vector3());
  const maxSize = Math.max(size.x, size.y, size.z) || 1;
  const scale = 34 / maxSize;
  planeMesh.scale.setScalar(scale);

  const centeredBox = new THREE.Box3().setFromObject(planeMesh);
  const center = centeredBox.getCenter(new THREE.Vector3());
  planeMesh.position.sub(center);

  if (propellers.length === 0) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.05, 3.1),
      new THREE.MeshStandardMaterial({ color: 0x1f1f1f, roughness: 0.34, metalness: 0.6 })
    );
    const ext = new THREE.Box3().setFromObject(planeMesh).getSize(new THREE.Vector3());
    p.position.set(0, 0, -ext.z * 0.5);
    planeMesh.add(p);
    propellers.push(p);
  }

  planeRoot.add(planeMesh);
  setStatus("Plane ready");
  resetGame();
}

function resetGame() {
  if (!planeMesh) {
    setStatus("Plane still loading...");
    return;
  }

  running = true;
  planeState.speed = 25;
  planeState.throttle = 0.15;
  planeState.throttleVel = 0;
  planeState.yawVel = 0;
  planeState.pitchVel = 0;
  planeState.rollVel = 0;
  planeState.velocity.set(0, 0, 0);

  planeRoot.position.set(0, 120, 180);
  planeRoot.rotation.set(0, Math.PI, 0);

  const forwardNow = new THREE.Vector3(0, 0, -1).applyQuaternion(planeRoot.quaternion).normalize();
  planeState.forward.copy(forwardNow);

  const startCam = planeRoot.position.clone()
    .add(forwardNow.clone().multiplyScalar(-10))
    .add(new THREE.Vector3(0, 4.2, 0));
  camera.position.copy(startCam);
  const startLook = planeRoot.position.clone().add(new THREE.Vector3(0, 1.6, 0));
  camera.lookAt(startLook);
  camera.userData.smoothLook = startLook.clone();
  camera.userData.snapFrames = 10;

  // Clear sticky key states on restart.
  for (const key of Object.keys(keys)) {
    keys[key] = false;
  }

  setStatus(`Running | ${getCameraModeLabel()}`);
}

const gltfLoader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath("/draco/");
gltfLoader.setDRACOLoader(draco);

setStatus("Loading GLB model...");
gltfLoader.load(
  "/assets/plane.glb",
  (gltf) => mountPlane(gltf.scene),
  undefined,
  () => {
    setStatus("GLB failed, using fallback plane");
    mountPlane(makeFallbackPlane());
  }
);

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function updateFlight(dt) {
  const w = keys.KeyW || keys.ArrowUp ? 1 : 0;
  const s = keys.KeyS || keys.ArrowDown ? 1 : 0;
  const a = keys.KeyA || keys.ArrowLeft ? 1 : 0;
  const d = keys.KeyD || keys.ArrowRight ? 1 : 0;

  const throttleInput = (w * 1.35) - (s * 1.35);
  planeState.throttle = THREE.MathUtils.clamp(
    planeState.throttle + throttleInput * dt * 0.85,
    -0.55,
    1
  );

  const targetSpeed = THREE.MathUtils.lerp(planeState.minSpeed, planeState.maxSpeed, planeState.throttle);
  planeState.speed = damp(planeState.speed, targetSpeed, 4.8, dt);

  // Only left/right yaw turn is enabled.
  const yawInput = a - d;
  const yawTarget = yawInput * 1.35;
  planeState.yawVel = damp(planeState.yawVel, yawTarget, 5.5, dt);
  planeState.pitchVel = damp(planeState.pitchVel, 0, 8, dt);
  planeState.rollVel = damp(planeState.rollVel, 0, 8, dt);
  planeRoot.rotateOnAxis(new THREE.Vector3(0, 1, 0), planeState.yawVel * dt);

  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(planeRoot.quaternion).normalize();
  planeState.forward.copy(forward);

  planeState.velocity.copy(forward).multiplyScalar(planeState.speed);
  planeState.velocity.y = 0;

  planeRoot.position.addScaledVector(planeState.velocity, dt);

  if (planeRoot.position.y < 22) {
    planeRoot.position.y = 22;
  }

  const spin = 25 + Math.abs(planeState.speed) * 3.2;
  for (const prop of propellers) {
    prop.rotateX(spin * dt);
  }

  speedValue.textContent = `${planeState.speed.toFixed(0)} km/h`;
  altitudeValue.textContent = `${planeRoot.position.y.toFixed(0)} m`;
}

function updateCamera(dt) {
  const moveDir = planeState.forward.clone();
  const mode = cameraModes[cameraModeIndex];
  const preset = cameraPresets[mode];
  const desiredPos = planeRoot.position.clone().add(preset.offset.clone().applyQuaternion(planeRoot.quaternion));

  camera.position.lerp(desiredPos, 1 - Math.exp(-6.2 * dt));

  let lookAt;
  if (mode === "front") {
    lookAt = planeRoot.position.clone().add(new THREE.Vector3(0, 1.8, 0));
  } else {
    lookAt = planeRoot.position.clone()
      .add(moveDir.clone().multiplyScalar(preset.lookForward))
      .add(new THREE.Vector3(0, 2.0, 0));
  }

  if ((camera.userData.snapFrames || 0) > 0) {
    camera.position.copy(desiredPos);
    camera.userData.smoothLook = lookAt.clone();
    camera.lookAt(lookAt);
    camera.userData.snapFrames -= 1;
    return;
  }

  const smoothLook = camera.userData.smoothLook || lookAt.clone();
  smoothLook.lerp(lookAt, 1 - Math.exp(-8 * dt));
  camera.userData.smoothLook = smoothLook;
  camera.lookAt(smoothLook);
}

function updateClouds(dt) {
  for (const cloud of cloudGroup.children) {
    cloud.position.x += cloud.userData.drift * dt;
    if (cloud.position.x > 2600) {
      cloud.position.x = -2600;
      cloud.position.z = (Math.random() - 0.5) * 5200;
      cloud.position.y = 130 + Math.random() * 460;
    }
  }
}

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.repeat) return;

  if (e.code === "KeyC") {
    cameraModeIndex = (cameraModeIndex + 1) % cameraModes.length;
    camera.userData.snapFrames = 8;
    setStatus(`Running | ${getCameraModeLabel()}`);
    return;
  }
  if (e.code === "Digit1") {
    cameraModeIndex = 0;
    camera.userData.snapFrames = 8;
    setStatus(`Running | ${getCameraModeLabel()}`);
    return;
  }
  if (e.code === "Digit2") {
    cameraModeIndex = 1;
    camera.userData.snapFrames = 8;
    setStatus(`Running | ${getCameraModeLabel()}`);
    return;
  }
  if (e.code === "Digit3") {
    cameraModeIndex = 2;
    camera.userData.snapFrames = 8;
    setStatus(`Running | ${getCameraModeLabel()}`);
    return;
  }

  // Tap-turn behavior: one press changes heading, then it flies straight.
  if (e.code === "KeyA" || e.code === "ArrowLeft") planeState.yawVel += 0.55;
  if (e.code === "KeyD" || e.code === "ArrowRight") planeState.yawVel -= 0.55;

  if (e.code === "KeyW" || e.code === "ArrowUp") {
    planeState.throttle = THREE.MathUtils.clamp(planeState.throttle + 0.08, -0.55, 1);
  }
  if (e.code === "KeyS" || e.code === "ArrowDown") {
    planeState.throttle = THREE.MathUtils.clamp(planeState.throttle - 0.08, -0.55, 1);
  }
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  dragState.active = true;
  dragState.lastX = e.clientX;
  dragState.lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointerup", (e) => {
  dragState.active = false;
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragState.active || !planeMesh) return;
  dragState.lastX = e.clientX;
  dragState.lastY = e.clientY;
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

startBtn.addEventListener("click", () => {
  resetGame();
});

const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(0.033, clock.getDelta());
  oceanUniforms.uTime.value += dt;

  if (running && planeMesh) {
    updateFlight(dt);
    updateCamera(dt);
    updateClouds(dt);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
