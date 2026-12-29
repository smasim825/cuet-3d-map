import * as THREE from 'three';
import { mainGate, street } from '../data/campusLayout.js';
import { Part, box, rod } from './gateGeometry.js';
import { campusMaterials, place, run } from './campus/kit.js';

/*
 * Small things around the Main Gate seen in the photographs and in tour
 * folders 02-03. Positions come from src/data/campusLayout.js.
 */

function makeBarrier(materials) {
  const p = new Part('barrier', materials);
  p.add('barrier', box(-0.7, 0.7, 0, 0.28, -0.26, 0.26), box(-0.66, 0.66, 0.28, 0.85, -0.12, 0.12));
  return p.build();
}

function makeUtilityPole(materials) {
  const p = new Part('utilityPole', materials);
  const pole = new THREE.CylinderGeometry(0.11, 0.17, 9.2, 10);
  pole.translate(0, 4.6, 0);
  p.add('greyRender', pole);
  p.add('darkMetal', box(-0.8, 0.8, 8.36, 8.44, -0.04, 0.04), box(-0.6, 0.6, 7.7, 7.78, -0.04, 0.04));
  return p.build();
}

/** Blue litter bin hung between two posts. */
function makeBin(materials) {
  const p = new Part('litterBin', materials);
  p.add('blueBin', box(-0.42, 0.42, 0.35, 0.95, -0.28, 0.28), box(-0.46, 0.46, 0.95, 1.2, -0.32, 0.1));
  p.add('darkMetal', rod([-0.48, 0, 0], [-0.48, 0.9, 0], 0.03), rod([0.48, 0, 0], [0.48, 0.9, 0], 0.03));
  p.add('greyRender', box(-0.65, 0.65, 0, 0.1, -0.45, 0.45));
  return p.build();
}

export function createGateSurroundings() {
  const materials = campusMaterials();
  const group = new THREE.Group();
  group.name = 'gateSurroundings';

  for (const [e, n, turn] of street.barriers.at) group.add(place(makeBarrier(materials), [e, n], turn));
  for (const at of street.bins.blue) group.add(place(makeBin(materials), at));
  // poles stand along the highway, so their arms point across it
  for (const at of street.utilityPoles.at) group.add(place(makeUtilityPole(materials), at, 95));

  // The campus side of the gate's brick walls is pale plaster.
  const backs = new Part('wallBacks', materials);
  for (const wall of [mainGate.wallLeft, mainGate.wallRight]) backs.add('paleRender', ...run(wall, 0, 2.2, -0.26, -0.14));
  group.add(backs.build());
  return group;
}
