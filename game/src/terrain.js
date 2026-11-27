// The valley: one height function shared by the physics and the mesh, so the ground the
// plane can hit is exactly the ground the player sees. Rolling hills, a mountain rim at the
// edges, a flat strip for the runway, and lakes in the lowest valleys.
import * as THREE from 'three';
import { PALETTE, RUNWAY, WORLD } from './config.js';
import { clamp, smoothstep } from './random.js';

/** Build the deterministic height function for a seed. */
export function makeHeightAt(seed) {
  function hash(ix, iz) {
    let n = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (((n ^ (n >>> 16)) >>> 0) / 4294967296);
  }
  function noise(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const a = hash(ix, iz);
    const b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1);
    const d = hash(ix + 1, iz + 1);
    const ux = smoothstep(0, 1, fx);
    const uz = smoothstep(0, 1, fz);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }
  function fbm(x, z) {
    return noise(x, z) * 0.6 + noise(x * 2.3 + 11, z * 2.3 + 5) * 0.3 + noise(x * 5.1 + 3, z * 5.1 + 9) * 0.1;
  }
  return function heightAt(x, z) {
    let h = (fbm(x * 0.004, z * 0.004) - 0.5) * 72;
    h += (fbm(x * 0.02 + 7, z * 0.02 + 3) - 0.5) * 12;
    const dist = Math.sqrt(x * x + z * z);
    if (dist > 380) h += (dist - 380) * 0.35;
    // Flatten the runway corridor to sea level so takeoffs and landings are level.
    const rx = Math.max(0, Math.abs(x - RUNWAY.x) - RUNWAY.halfWidth);
    const rz = Math.max(0, Math.max(RUNWAY.zMin - z, z - RUNWAY.zMax));
    const flat = 1 - smoothstep(0, 70, Math.sqrt(rx * rx + rz * rz));
    return h * (1 - flat);
  };
}

/** True when (x, z) is over the runway strip. */
export function overRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.zMin && z <= RUNWAY.zMax;
}

function colorFor(height, slope, out) {
  // Sand near the water, meadow and grass on the slopes, rock on the steep and high ground,
  // snow on the peaks. A little variation keeps the valley from looking flat.
  const jitter = (Math.sin(height * 12.9898) * 43758.5453) % 1;
  const shade = 0.92 + Math.abs(jitter) * 0.16 - slope * 0.35;
  let r;
  let g;
  let b;
  if (height < 1.5) { r = 0.76; g = 0.66; b = 0.47; }
  else if (height < 14) { r = 0.5; g = 0.68; b = 0.34; }
  else if (height < 26) { r = 0.37; g = 0.54; b = 0.29; }
  else if (height < 44) { r = 0.28; g = 0.42; b = 0.22; }
  else if (height < 62) { r = 0.54; g = 0.5; b = 0.45; }
  else { r = 0.93; g = 0.95; b = 0.96; }
  out[0] = clamp(r * shade, 0, 1);
  out[1] = clamp(g * shade, 0, 1);
  out[2] = clamp(b * shade, 0, 1);
}

/** Build the terrain mesh, the lake, the runway strip and the clouds for a seed. */
export function createTerrain(seed, heightAt) {
  const group = new THREE.Group();
  const segments = 120;
  const size = WORLD.size;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const tmp = [0, 0, 0];
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const h = heightAt(x, z);
    positions.setY(i, h);
    // Slope from the height difference to the next vertex east.
    const east = heightAt(x + size / segments, z);
    const slope = clamp(Math.abs(east - h) / (size / segments), 0, 1);
    colorFor(h, slope, tmp);
    colors[i * 3] = tmp[0];
    colors[i * 3 + 1] = tmp[1];
    colors[i * 3 + 2] = tmp[2];
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  group.add(ground);

  // The lake in the lowest valley, just below runway level.
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshLambertMaterial({ color: PALETTE.water, transparent: true, opacity: 0.85 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.5;
  group.add(water);

  // The runway: a dark strip with a dashed centre line, laid flat at y = 0.15.
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.halfWidth * 2, RUNWAY.zMax - RUNWAY.zMin),
    new THREE.MeshLambertMaterial({ color: PALETTE.runway }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, 0.15, (RUNWAY.zMin + RUNWAY.zMax) / 2);
  group.add(strip);
  const dashGeometry = new THREE.PlaneGeometry(1.2, 14);
  const dashMaterial = new THREE.MeshBasicMaterial({ color: PALETTE.runwayLine });
  for (let z = RUNWAY.zMin + 20; z < RUNWAY.zMax - 10; z += 34) {
    const dash = new THREE.Mesh(dashGeometry, dashMaterial);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, 0.22, z);
    group.add(dash);
  }

  // Drifting low-poly clouds: flattened warm-white puffs, high enough to fly under.
  // Unlit, so they stay bright against the sunset instead of going muddy in shadow.
  const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0.92 });
  const cloudSpots = [
    [-320, 130, -300], [-120, 150, -420], [180, 120, -350], [350, 145, -120],
    [-380, 125, 80], [260, 155, 120], [-180, 135, 260], [420, 130, 320],
    [-60, 150, 420], [140, 120, -40], [-260, 140, -160], [60, 155, -480],
  ];
  for (const [cx, cy, cz] of cloudSpots) {
    const cloud = new THREE.Group();
    for (let i = 0; i < 3; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(16 + i * 5, 10, 8), cloudMaterial);
      puff.position.set((i - 1) * 18, (i % 2) * 4, (i - 1) * 6);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set(cx, cy, cz);
    group.add(cloud);
  }

  // The sunset sky dome: a gradient that reads warm on the horizon and blue overhead.
  const skyGeometry = new THREE.SphereGeometry(1400, 24, 12);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.skyTop) },
      mid: { value: new THREE.Color(PALETTE.skyMid) },
      bottom: { value: new THREE.Color(PALETTE.skyHorizon) },
    },
    vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vPos; uniform vec3 top; uniform vec3 mid; uniform vec3 bottom;'
      + 'void main() { float h = normalize(vPos).y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.65, h)) : mix(bottom, mid, smoothstep(-0.08, 0.12, h)); gl_FragColor = vec4(c, 1.0); }',
  });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  group.add(sky);

  // The low sun itself, a warm disc on the horizon to the west.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(46, 32),
    new THREE.MeshBasicMaterial({ color: PALETTE.sun, fog: false }),
  );
  sun.position.set(-820, 120, -620);
  sun.lookAt(0, 60, 0);
  group.add(sun);

  return group;
}
