// The aircraft, built from primitives in one style: a red-and-cream bush plane with a
// spinning propeller, fixed landing gear and a glass canopy. Nothing is loaded from a file,
// so the plane is the same on every machine and in every screenshot.
import * as THREE from 'three';
import { PALETTE } from './config.js';

function material(color) {
  return new THREE.MeshLambertMaterial({ color });
}

/** Build the plane group. The nose points along -Z; rotation order is YXZ (yaw, pitch, roll). */
export function createPlane() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  const red = material(PALETTE.planeRed);
  const cream = material(PALETTE.planeCream);
  const dark = material(PALETTE.planeDark);
  const glass = material(PALETTE.glass);

  // Fuselage: a tapered body, red with a cream belly stripe.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 4.6, 12), red);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.2;
  group.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 12), red);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -2.8;
  group.add(nose);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 10), red);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = 3.1;
  group.add(tail);

  // Canopy: a glass bubble over the cockpit.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), glass);
  canopy.scale.set(1, 0.75, 1.5);
  canopy.position.set(0, 0.62, -0.4);
  group.add(canopy);

  // Main wing across the top of the fuselage, cream with red tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.18, 1.7), cream);
  wing.position.set(0, 0.35, -0.2);
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 1.7), red);
    tip.position.set(side * 3.75, 0.35, -0.2);
    group.add(tip);
  }

  // Tail: a horizontal stabiliser and a vertical fin.
  const stabiliser = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 1.0), cream);
  stabiliser.position.set(0, 0.3, 3.6);
  group.add(stabiliser);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 1.1), red);
  fin.position.set(0, 0.85, 3.6);
  group.add(fin);

  // Propeller: a hub and two blades that spin with speed.
  const propeller = new THREE.Group();
  propeller.position.set(0, 0, -3.55);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10), dark);
  hub.rotation.x = Math.PI / 2;
  propeller.add(hub);
  for (const angle of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.08), dark);
    blade.rotation.z = angle;
    propeller.add(blade);
  }
  group.add(propeller);

  // Fixed landing gear: two struts and wheels.
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), dark);
    strut.position.set(side * 0.7, -0.85, -0.6);
    group.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.7, -1.35, -0.6);
    group.add(wheel);
  }

  return { group, propeller };
}
