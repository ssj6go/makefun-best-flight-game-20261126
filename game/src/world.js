// The game's rules and state, with no drawing and no browser in it: the plane, its speed and
// fuel, the ring course, the runway landing and the score. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
//
// Heading: forward is (-sin(heading), 0, -cos(heading)), so heading 0 faces north (-Z) along
// the runway. Banking right (roll > 0) turns the nose right, which lowers the heading.
import { PLANE, RINGS, RUNWAY } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { overRunway } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_LANDED = 2;
export const EVENT_CRASHED = 4;
export const EVENT_FUEL_EMPTY = 8;

export function createWorld(heightAt) {
  const start = {
    x: RUNWAY.x,
    y: 0,
    z: RUNWAY.zMax - 30,
  };
  const state = {
    x: start.x,
    y: start.y,
    z: start.z,
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: PLANE.fuel,
    score: 0,
    ringsPassed: 0,
    ringIndex: 0,
    airborne: false,
    landed: false,
    crashed: false,
    fuelEmptyAnnounced: false,
    elapsed: 0,
    verticalSpeed: 0,
  };

  function reset() {
    state.x = start.x;
    state.y = start.y;
    state.z = start.z;
    state.heading = 0;
    state.pitch = 0;
    state.roll = 0;
    state.speed = 0;
    state.throttle = 0;
    state.fuel = PLANE.fuel;
    state.score = 0;
    state.ringsPassed = 0;
    state.ringIndex = 0;
    state.airborne = false;
    state.landed = false;
    state.crashed = false;
    state.fuelEmptyAnnounced = false;
    state.elapsed = 0;
    state.verticalSpeed = 0;
  }

  /** The ring the player is flying toward right now, or null once the course is done. */
  function currentRing() {
    return state.ringIndex < RINGS.length ? RINGS[state.ringIndex] : null;
  }

  /** Where the mission points next: the next ring, then the middle of the runway. */
  function missionTarget() {
    const ring = currentRing();
    if (ring !== null) return { x: ring.x, y: ring.y, z: ring.z, kind: 'ring' };
    return { x: RUNWAY.x, y: 0, z: (RUNWAY.zMin + RUNWAY.zMax) / 2, kind: 'land' };
  }

  /**
   * One fixed step. `control` is { throttle: -1|0|1, pitch: -1..1, roll: -1..1 } where pitch
   * +1 climbs and roll +1 banks right. Returns event flags.
   */
  function step(dt, control) {
    if (state.landed || state.crashed) return 0;
    let events = 0;
    state.elapsed += dt;

    // Throttle: W/S move it, and it stays where the pilot leaves it.
    state.throttle = clamp(state.throttle + control.throttle * PLANE.throttleRate * dt, 0, 1);
    if (state.fuel <= 0) state.throttle = 0;

    // Speed chases the throttle, climbing bleeds a little and descending gains a little.
    const targetSpeed = 12 + state.throttle * (PLANE.maxSpeed - 12);
    const climbBleed = Math.max(0, state.pitch) * 6;
    const descendGain = Math.max(0, -state.pitch) * 4;
    state.speed += clamp(targetSpeed - climbBleed + descendGain - state.speed, -26 * dt, 34 * dt);
    state.speed = Math.max(0, state.speed);

    // Pitch and roll ease toward what the pilot asks for.
    const pitchTarget = control.pitch * PLANE.maxPitch;
    state.pitch += clamp(pitchTarget - state.pitch, -PLANE.pitchRate * dt, PLANE.pitchRate * dt);
    const rollTarget = control.roll * PLANE.maxRoll;
    state.roll += clamp(rollTarget - state.roll, -PLANE.rollRate * dt, PLANE.rollRate * dt);

    // A banked turn: the heading follows the roll, faster with speed.
    const turnAuthority = clamp(state.speed / PLANE.cruiseSpeed, 0, 1);
    state.heading -= Math.sin(state.roll) * PLANE.turnRate * turnAuthority * dt;
    state.heading = wrapAngle(state.heading);

    // Height: the plane climbs with pitch and speed, and sinks when it is too slow to fly.
    const forwardX = -Math.sin(state.heading);
    const forwardZ = -Math.cos(state.heading);
    let climb = state.speed * Math.sin(state.pitch);
    if (!state.airborne) climb = 0;
    else if (state.speed < PLANE.stallSpeed) climb -= (PLANE.stallSpeed - state.speed) * 0.55;
    state.verticalSpeed = climb;
    const groundY = heightAt(state.x, state.z);
    if (!state.airborne) {
      state.y = groundY;
      state.x += forwardX * state.speed * dt;
      state.z += forwardZ * state.speed * dt;
      if (state.speed >= PLANE.takeoffSpeed && control.pitch > 0.15) {
        state.airborne = true;
        state.y = groundY + 0.5;
      }
    } else {
      state.x += forwardX * state.speed * dt;
      state.z += forwardZ * state.speed * dt;
      state.y += climb * dt;
      if (state.y <= groundY + 0.4) {
        // Touching down: a gentle, slow arrival on the runway is a landing, anything else a crash.
        const gentle = Math.abs(state.verticalSpeed) <= PLANE.landingMaxSink && state.speed <= PLANE.landingMaxSpeed;
        if (overRunway(state.x, state.z) && gentle && state.ringIndex >= RINGS.length) {
          state.landed = true;
          state.airborne = false;
          state.y = groundY;
          state.score += PLANE.landingPoints + Math.round(state.fuel) * 2;
          events |= EVENT_LANDED;
        } else {
          state.crashed = true;
          state.y = groundY;
          events |= EVENT_CRASHED;
        }
      }
    }

    // Fuel burns with throttle; empty tanks are announced once and the engine quits.
    if (state.fuel > 0) {
      state.fuel = Math.max(0, state.fuel - (PLANE.fuelBurn + state.throttle * PLANE.fuelBurnThrottle) * dt);
      if (state.fuel === 0 && !state.fuelEmptyAnnounced) {
        state.fuelEmptyAnnounced = true;
        events |= EVENT_FUEL_EMPTY;
      }
    }

    // Rings: flying through the next ring scores and arms the one after it.
    const ring = currentRing();
    if (ring !== null && state.airborne) {
      const dx = state.x - ring.x;
      const dy = state.y - ring.y;
      const dz = state.z - ring.z;
      if (dx * dx + dy * dy + dz * dz < (ring.radius + 3) * (ring.radius + 3)) {
        state.ringsPassed += 1;
        state.ringIndex += 1;
        state.score += PLANE.ringPoints;
        events |= EVENT_RING;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, currentRing, missionTarget, groundAt: heightAt };
}
