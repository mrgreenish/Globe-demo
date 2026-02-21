import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { netflixSeries } from "./data.js";

// ── Constants ───────────────────────────────────────────────
const GLOBE_RADIUS = 5;
const LABEL_ALT = 0.15; // how far labels float above surface
const NETFLIX_RED = 0xe50914;
const ARC_SEGMENTS = 64;

// ── Scene setup ─────────────────────────────────────────────
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 0, 16);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.getElementById("app").appendChild(renderer.domElement);

// ── Lighting ────────────────────────────────────────────────
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
dirLight.position.set(5, 3, 8);
scene.add(dirLight);

const backLight = new THREE.DirectionalLight(0x4466ff, 0.3);
backLight.position.set(-5, -3, -5);
scene.add(backLight);

// ── Globe geometry ──────────────────────────────────────────
function createGlobe() {
  const group = new THREE.Group();

  // Solid dark sphere
  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
  const sphereMat = new THREE.MeshPhongMaterial({
    color: 0x111122,
    transparent: true,
    opacity: 0.92,
    shininess: 25,
  });
  const sphere = new THREE.Mesh(sphereGeo, sphereMat);
  group.add(sphere);

  // Atmosphere glow
  const glowGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.02, 64, 64);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x2244aa,
    transparent: true,
    opacity: 0.08,
    side: THREE.BackSide,
  });
  group.add(new THREE.Mesh(glowGeo, glowMat));

  // Wireframe grid overlay
  const wireGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.002, 36, 18);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x334466,
    wireframe: true,
    transparent: true,
    opacity: 0.15,
  });
  group.add(new THREE.Mesh(wireGeo, wireMat));

  // Latitude / longitude arcs
  addGraticule(group);

  return group;
}

function addGraticule(group) {
  const material = new THREE.LineBasicMaterial({
    color: 0x2a3a5c,
    transparent: true,
    opacity: 0.25,
  });
  const r = GLOBE_RADIUS * 1.003;

  // Latitude lines every 30 degrees
  for (let lat = -60; lat <= 60; lat += 30) {
    const phi = (90 - lat) * (Math.PI / 180);
    const points = [];
    for (let i = 0; i <= ARC_SEGMENTS; i++) {
      const theta = (i / ARC_SEGMENTS) * Math.PI * 2;
      points.push(
        new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.Line(geo, material));
  }

  // Longitude lines every 30 degrees
  for (let lng = 0; lng < 360; lng += 30) {
    const theta = lng * (Math.PI / 180);
    const points = [];
    for (let i = 0; i <= ARC_SEGMENTS; i++) {
      const phi = (i / ARC_SEGMENTS) * Math.PI;
      points.push(
        new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.Line(geo, material));
  }
}

// ── Convert lat/lng to 3D position ──────────────────────────
function latLngToVector3(lat, lng, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

// ── Create label sprites ────────────────────────────────────
function createLabelSprite(text) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const fontSize = 42;
  const padding = 20;

  ctx.font = `bold ${fontSize}px Helvetica Neue, Arial, sans-serif`;
  const textWidth = ctx.measureText(text).width;

  canvas.width = textWidth + padding * 2;
  canvas.height = fontSize + padding * 2;

  // Background
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  const radius = 8;
  roundRect(ctx, 0, 0, canvas.width, canvas.height, radius);
  ctx.fill();

  // Left red accent bar
  ctx.fillStyle = "#e50914";
  ctx.fillRect(0, 0, 4, canvas.height);

  // Text
  ctx.font = `bold ${fontSize}px Helvetica Neue, Arial, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(text, padding, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;

  const spriteMat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(spriteMat);

  const aspect = canvas.width / canvas.height;
  const scale = 0.9;
  sprite.scale.set(scale * aspect, scale, 1);

  return sprite;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── Create dots at each series location ─────────────────────
function createDot(position) {
  const geo = new THREE.SphereGeometry(0.04, 12, 12);
  const mat = new THREE.MeshBasicMaterial({ color: NETFLIX_RED });
  const dot = new THREE.Mesh(geo, mat);
  dot.position.copy(position);
  return dot;
}

// ── Create connection line (pole from surface to label) ─────
function createPole(surfacePos, labelPos) {
  const points = [surfacePos, labelPos];
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color: NETFLIX_RED,
    transparent: true,
    opacity: 0.4,
  });
  return new THREE.Line(geo, mat);
}

// ── Ring pulse at each pin location ─────────────────────────
function createPulseRing(position, normal) {
  const geo = new THREE.RingGeometry(0.06, 0.1, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: NETFLIX_RED,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.position.copy(position);
  ring.lookAt(position.clone().multiplyScalar(2)); // face outward
  return ring;
}

// ── Build everything ────────────────────────────────────────
const globe = createGlobe();
scene.add(globe);

const labelGroup = new THREE.Group();
const seriesObjects = []; // for raycasting hover
const pulseRings = [];

netflixSeries.forEach((series) => {
  const surfacePos = latLngToVector3(series.lat, series.lng, GLOBE_RADIUS);
  const labelPos = latLngToVector3(
    series.lat,
    series.lng,
    GLOBE_RADIUS + LABEL_ALT
  );

  // Dot on surface
  const dot = createDot(surfacePos);
  globe.add(dot);

  // Pulse ring
  const ring = createPulseRing(surfacePos, surfacePos);
  globe.add(ring);
  pulseRings.push(ring);

  // Pole line
  const pole = createPole(surfacePos, labelPos);
  globe.add(pole);

  // Label sprite
  const label = createLabelSprite(series.title);
  label.position.copy(labelPos);
  label.userData = {
    title: series.title,
    genre: series.genre,
    region: series.region,
  };
  globe.add(label);
  seriesObjects.push(label);
});

// ── Orbit Controls (drag to rotate) ────────────────────────
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.5;
controls.enablePan = false;
controls.minDistance = 8;
controls.maxDistance = 25;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.4;

// ── Raycaster for hover tooltip ─────────────────────────────
const raycaster = new THREE.Raycaster();
raycaster.params.Sprite = { threshold: 0.5 };
const mouse = new THREE.Vector2();
const tooltip = document.getElementById("tooltip");
const ttTitle = tooltip.querySelector(".tt-title");
const ttRegion = tooltip.querySelector(".tt-region");
const ttGenre = tooltip.querySelector(".tt-genre");

let hoveredSprite = null;

function onMouseMove(event) {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(seriesObjects);

  if (intersects.length > 0) {
    const obj = intersects[0].object;
    if (obj.userData.title) {
      hoveredSprite = obj;
      ttTitle.textContent = obj.userData.title;
      ttRegion.textContent = obj.userData.region;
      ttGenre.textContent = obj.userData.genre;
      tooltip.style.display = "block";
      tooltip.style.left = event.clientX + 16 + "px";
      tooltip.style.top = event.clientY - 16 + "px";

      // Pause auto-rotate while hovering
      controls.autoRotate = false;
      document.body.style.cursor = "pointer";
      return;
    }
  }

  // No hit
  if (hoveredSprite) {
    hoveredSprite = null;
    tooltip.style.display = "none";
    controls.autoRotate = true;
    document.body.style.cursor = "grab";
  }
}

window.addEventListener("mousemove", onMouseMove);

renderer.domElement.addEventListener("mousedown", () => {
  document.body.style.cursor = "grabbing";
  controls.autoRotate = false;
});

renderer.domElement.addEventListener("mouseup", () => {
  document.body.style.cursor = "grab";
  if (!hoveredSprite) controls.autoRotate = true;
});

document.body.style.cursor = "grab";

// ── Starfield background ────────────────────────────────────
function createStars() {
  const count = 2000;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 200;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 200;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 200;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.15,
    transparent: true,
    opacity: 0.7,
  });
  return new THREE.Points(geo, mat);
}
scene.add(createStars());

// ── Handle resize ───────────────────────────────────────────
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Animation loop ──────────────────────────────────────────
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  // Pulse rings animation
  pulseRings.forEach((ring, i) => {
    const t = (elapsed * 0.8 + i * 0.3) % 2;
    const scale = 1 + t * 2;
    ring.scale.set(scale, scale, scale);
    ring.material.opacity = Math.max(0, 0.6 - t * 0.35);
  });

  controls.update();
  renderer.render(scene, camera);
}

animate();
