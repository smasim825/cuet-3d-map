import * as THREE from 'three';
import { campusMaterials } from './kit.js';
import { createBoundaryWalls, createGround } from './Ground.js';
import { createIncubatorTower } from './IncubatorTower.js';
import { createIncubatorCourt } from './IncubatorCourt.js';
import { createCampusBuildings, createIncubatorWings } from './CampusBuildings.js';
import { createMedicalCentre } from './MedicalCentre.js';
import { createHangoutGarden } from './HangoutGarden.js';
import { createCentralField } from './CentralField.js';
import { createAdminBuilding } from './AdminBuilding.js';
import { createTrees } from './Trees.js';

/** Everything beyond the Main Gate, placed from src/data/campusLayout.js. */
export function createCampus() {
  const materials = campusMaterials();
  const g = new THREE.Group();
  g.name = 'campus';
  g.add(
    createGround(materials),
    createBoundaryWalls(materials),
    createIncubatorTower(materials),
    createIncubatorWings(materials),
    createIncubatorCourt(materials),
    createCampusBuildings(materials),
    createMedicalCentre(materials),
    createHangoutGarden(materials),
    createCentralField(materials),
    createAdminBuilding(materials),
    createTrees(materials),
  );
  return g;
}
