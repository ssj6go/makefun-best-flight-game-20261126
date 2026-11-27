// Drawing only: the Three.js scene, the chase camera and the DOM HUD. The world's state
// and the current screen in, pixels out. The HUD is plain DOM so its numbers stay crisp in
// screenshots; the 3D view is a chase camera behind the plane over the valley.
import * as THREE from 'three';
import { PALETTE, RINGS, RUNWAY } from './config.js';
import { clamp } from './random.js';
import { createTerrain, makeHeightAt, overRunway } from './terrain.js';
import { createPlane } from './plane.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, seed) {
  const heightAt = makeHeightAt(seed);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(PALETTE.fog), 320, 1150);

  const sun = new THREE.DirectionalLight(0xffd9a0, 1.6);
  sun.position.set(-300, 420, -260);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffd9a8, 0x4a5d3a, 0.85));

  scene.add(createTerrain(seed, heightAt));

  // The rings: gold toruses standing on the course, green once flown through.
  const rings = [];
  const ringGeometry = new THREE.TorusGeometry(15, 1.3, 12, 40);
  const ringWaypoints = [
    { x: RUNWAY.x, y: 0, z: RUNWAY.zMax - 30 },
    ...RINGS,
    { x: RUNWAY.x, y: 0, z: (RUNWAY.zMin + RUNWAY.zMax) / 2 },
  ];
  for (let i = 0; i < RINGS.length; i += 1) {
    const ring = RINGS[i];
    const mesh = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshLambertMaterial({ color: PALETTE.ring, emissive: 0x664400 }),
    );
    mesh.position.set(ring.x, ring.y, ring.z);
    // Face the waypoint the pilot comes from, so the hole faces the flight path.
    const prev = ringWaypoints[i];
    mesh.lookAt(prev.x, prev.y, prev.z);
    scene.add(mesh);
    rings.push(mesh);
  }

  const plane = createPlane();
  scene.add(plane.group);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 3000);
  const cameraTarget = new THREE.Vector3();
  const cameraGoal = new THREE.Vector3();
  let cameraPlaced = false;

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  // HUD nodes, cached once: numbers are rebuilt only when they change.
  const el = (id) => document.getElementById(id);
  const hud = {
    alt: el('hud-alt'), spd: el('hud-spd'), hdg: el('hud-hdg'),
    thr: el('hud-thr'), fuel: el('hud-fuel'), fuelBar: el('hud-fuel-bar'),
    score: el('hud-score'), rings: el('hud-rings'), mission: el('hud-mission'),
    panelTitle: el('screen-title'), panelOver: el('screen-over'), panelPaused: el('screen-paused'),
    overTitle: el('over-title'), overLines: el('over-lines'), titleBest: el('title-best'),
  };
  const altLabel = cachedLabel('ALT ');
  const spdLabel = cachedLabel('SPD ');
  const hdgLabel = cachedLabel('HDG ');
  const scoreLabel = cachedLabel('SCORE ');
  const ringsLabel = cachedLabel('RINGS ');
  let lastMission = '';
  let lastFuel = -1;
  let lastThr = -1;

  function show(element, visible) {
    element.classList.toggle('hidden', !visible);
  }

  function drawHud(state, screen, missionText) {
    const groundY = heightAt(state.x, state.z);
    hud.alt.textContent = altLabel(`${Math.max(0, Math.round(state.y - groundY))} m`);
    hud.spd.textContent = spdLabel(`${Math.round(state.speed * 3.6)} km/h`);
    const bearing = Math.round(((-state.heading * 180) / Math.PI % 360 + 360) % 360);
    hud.hdg.textContent = hdgLabel(`${String(bearing).padStart(3, '0')}°`);
    hud.score.textContent = scoreLabel(String(state.score));
    hud.rings.textContent = ringsLabel(`${state.ringsPassed}/${RINGS.length}`);
    const thrPct = Math.round(state.throttle * 100);
    if (thrPct !== lastThr) {
      lastThr = thrPct;
      hud.thr.style.width = `${thrPct}%`;
    }
    const fuelPct = Math.round(state.fuel);
    if (fuelPct !== lastFuel) {
      lastFuel = fuelPct;
      hud.fuel.textContent = `FUEL ${fuelPct}%`;
      hud.fuelBar.style.width = `${fuelPct}%`;
      hud.fuelBar.style.background = fuelPct > 25 ? PALETTE.hudGood : PALETTE.hudBad;
    }
    if (missionText !== lastMission) {
      lastMission = missionText;
      hud.mission.textContent = missionText;
    }
    show(hud.panelTitle, screen === SCREEN_TITLE);
    show(hud.panelPaused, screen === SCREEN_PAUSED);
    show(hud.panelOver, screen === SCREEN_OVER);
  }

  function drawOver(state, best, landed) {
    hud.overTitle.textContent = landed ? 'Mission complete' : 'Crashed';
    hud.overLines.innerHTML = '';
    const lines = landed
      ? [`Score ${state.score}  ·  Best ${best}`, 'All rings flown — and the plane is back on the runway.', 'Press Space or click to fly again']
      : [`Score ${state.score}  ·  Best ${best}`, 'The valley wins this time. Mind the terrain and the fuel.', 'Press Space or click to fly again'];
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      hud.overLines.appendChild(p);
    }
  }

  /** Paint one frame: move the plane and the camera, then the HUD and the panels. */
  function draw(state, screen, best, missionText, elapsed, dt) {
    // The plane follows the world state exactly; the propeller spins with speed.
    plane.group.position.set(state.x, state.y, state.z);
    plane.group.rotation.y = state.heading;
    plane.group.rotation.x = state.pitch;
    plane.group.rotation.z = -state.roll;
    plane.propeller.rotation.z += state.speed * dt * 0.55;

    // Ring colours: gold ahead, green behind; the next ring breathes.
    for (let i = 0; i < rings.length; i += 1) {
      const mesh = rings[i];
      const done = i < state.ringsPassed;
      mesh.material.color.set(done ? PALETTE.ringDone : PALETTE.ring);
      mesh.material.emissive.set(done ? 0x0a4426 : 0x664400);
      const s = i === state.ringIndex ? 1 + Math.sin(elapsed * 3) * 0.04 : 1;
      mesh.scale.set(s, s, s);
    }

    const forwardX = -Math.sin(state.heading);
    const forwardZ = -Math.cos(state.heading);
    if (screen === SCREEN_TITLE) {
      // A slow orbit around the parked plane, so the title shows the valley behind it.
      const angle = elapsed * 0.12;
      cameraGoal.set(
        state.x + Math.sin(angle) * 26,
        state.y + 7,
        state.z + Math.cos(angle) * 26,
      );
      if (!cameraPlaced) {
        camera.position.copy(cameraGoal);
        cameraPlaced = true;
      } else {
        camera.position.lerp(cameraGoal, 1 - Math.exp(-2 * dt));
      }
      camera.lookAt(state.x, state.y + 2, state.z);
    } else {
      // Chase camera: behind and above the plane, looking ahead down the course.
      // On the game-over screen the camera pulls back and looks a little higher, so the
      // parked plane sits below the result panel instead of behind it.
      const isOver = screen === SCREEN_OVER;
      const back = isOver ? 24 : 17;
      const up = isOver ? 8 : 5.5;
      cameraGoal.set(
        state.x - forwardX * back,
        state.y + up,
        state.z - forwardZ * back,
      );
      const groundBelow = heightAt(cameraGoal.x, cameraGoal.z);
      if (cameraGoal.y < groundBelow + 2.5) cameraGoal.y = groundBelow + 2.5;
      if (!cameraPlaced) {
        camera.position.copy(cameraGoal);
        cameraPlaced = true;
      } else {
        camera.position.lerp(cameraGoal, 1 - Math.exp(-6 * dt));
      }
      cameraTarget.set(state.x + forwardX * 14, state.y + (isOver ? 6 : 1.5), state.z + forwardZ * 14);
      camera.lookAt(cameraTarget);
    }

    renderer.render(scene, camera);
    drawHud(state, screen, missionText);
  }

  return { draw, drawOver, heightAt, resize };
}
