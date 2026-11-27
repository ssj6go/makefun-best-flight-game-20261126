// The screenshot scenes behind ?shot=start|play|rings|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (bank toward the next target,
// climb or descend toward its height, throttle to hold speed), so the frame is what a real
// flight looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_CRASHED, EVENT_LANDED } from './world.js';
import { clamp, wrapAngle } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 0;
const PLAY_SECONDS = 24;
const RINGS_LIMIT_SECONDS = 70;
const END_LIMIT_SECONDS = 300;

/** Steer toward the mission target: bank to the heading, pitch to the height, throttle to speed.
 * The target height is never below the terrain plus a safety margin, so the autopilot cannot
 * fly the plane into a ridge on the way to a low ring or down a long glide slope. For the
 * landing it steers at a point past the middle of the runway (z=400, not the centre 320):
 * aiming at the centre makes the plane turn back for the point the moment it flies past it,
 * still a few metres up, and it leaves the strip. */
function autopilot(state, target, groundAt) {
  const steer = target.kind === 'land' ? { x: 0, z: 400 } : target;
  const dx = steer.x - state.x;
  const dz = steer.z - state.z;
  const desired = Math.atan2(-dx, -dz);
  const err = wrapAngle(desired - state.heading);
  // Banking right lowers the heading, so a negative error (target to the right) banks right.
  const roll = clamp(-err * 1.6, -0.9, 0.9);
  const ground = groundAt(state.x, state.z);
  let pitch;
  let throttle;
  if (target.kind === 'land') {
    // A shallow glide slope down to the runway, slowing for the touchdown; stay clear of the
    // terrain until close in, then follow the slope to the strip.
    const dist = Math.sqrt(dx * dx + dz * dz);
    const glideAlt = Math.max(0, dist * 0.12);
    const wantAlt = dist > 150 ? Math.max(glideAlt, ground + 18) : Math.max(glideAlt, ground + 2);
    pitch = clamp((wantAlt - state.y) / 18, -0.45, 0.45);
    // Final phase: a proportional controller alone only asymptotes onto the slope and never
    // quite touches down before the runway runs out, so command a firm sink (5.5 m/s at
    // approach speed, inside the 11 m/s gentle-landing limit).
    if (dist < 120 && state.y < 20) pitch = Math.min(pitch, -0.25);
    throttle = clamp((40 - state.speed) * 0.06, -1, 1);
  } else {
    const wantAlt = Math.max(target.y, ground + 18);
    pitch = clamp((wantAlt - state.y) / 28, -0.7, 0.7);
    throttle = clamp((62 - state.speed) * 0.06, -1, 1);
  }
  return { throttle, pitch, roll };
}

/**
 * Set `world` to the named scene (start, play, rings or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'rings' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { throttle: 0, pitch: 0, roll: 0 });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, world.missionTarget(), world.groundAt));
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'rings') {
    // Stop just before the last ring, with the plane past the second one and the gold ring ahead.
    for (let index = 0; index < RINGS_LIMIT_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(world.state, world.missionTarget(), world.groundAt));
      const target = world.missionTarget();
      if (world.state.ringsPassed >= 2 && target.kind === 'ring') {
        const dx = target.x - world.state.x;
        const dy = target.y - world.state.y;
        const dz = target.z - world.state.z;
        if (dx * dx + dy * dy + dz * dz < 150 * 150) break;
      }
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: fly the whole course and land; the panel shows the result either way.
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, world.missionTarget(), world.groundAt));
    if (events & (EVENT_LANDED | EVENT_CRASHED)) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
