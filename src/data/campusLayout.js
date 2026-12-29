/*
 * CUET campus layout: where things are. No geometry lives here.
 *
 * All positions are [east, north] in metres from the Main Gate (see geo.js),
 * at ground level. In satellite images tall buildings lean away from their
 * bases, so roofs were traced and then moved back to the base.
 *
 * `source` says what a position rests on:
 *   satellite  traced from Google satellite view; about +-1 m between things on
 *              the ground, +-2 m for building bases. Esri imagery shows the same
 *              shapes but sits about 4 m further west at the incubator (1 m at
 *              the gate), so that is the limit on absolute position.
 *   osm        OpenStreetMap, used where trees hide the ground; about +-5 m
 *   frames     side and order seen in the tour frames, distance judged by eye;
 *              used only for small street furniture
 * `seen` lists the tour folders (01-04) that show the place. `context` marks
 * neighbours known only from above: they get plain massing, not invented detail.
 *
 * Contains information from OpenStreetMap, (c) OpenStreetMap contributors, ODbL.
 */

export const mainGate = {
  name: 'CUET Main Gate',
  source: 'satellite',
  seen: [1, 2, 3],
  // CuetMainGate.js is 21.7 units wide; the gate is 28.3 m wide on the ground.
  scale: 1.305,
  modelCentreX: 10.84,
  front: [0.1, -5.0], // middle of the front face
  yaw: 0, // faces due south
  // Brick boundary wall either side, left to right as seen from the highway.
  wallLeft: [[-33, -14.6], [-20, -3.7], [-13, -3.9]],
  wallRight: [[13.4, -3.4], [22.3, -3.2], [32.9, -10.3]],
  seatLeft: [[-14.7, -6.6], [-20.9, -6.2], [-31.6, -15.2]],
  lampLeft: [-23.2, -7.4],
};

export const roads = [
  {
    id: 'highway', name: 'Chittagong-Kaptai Road (R163)', surface: 'asphalt', source: 'satellite', seen: [2],
    // [east, north, width]
    path: [[-176, -47.5, 9.5], [-150, -44, 9.5], [-120, -38.8, 9.8], [-100, -35.9, 9.4], [-80, -33.4, 9], [-60, -30.8, 8.4], [-40, -28, 8.4], [-20, -25.7, 7.4], [0, -24.7, 6.6], [30, -21.4, 6], [60, -18.4, 5.8], [80, -16.3, 6.4], [105, -13.8, 6.6], [154, -10.5, 6.8], [200, -8.2, 6.8], [240, -6.8, 6.8], [290, -5.5, 6.8], [330, -5.8, 6.8]],
  },
  { id: 'mainRoadNorthbound', name: 'CUET Main Road', surface: 'asphalt', source: 'satellite', seen: [3, 4], path: [[-4.4, -4, 7.6], [-4.6, 8, 6.4], [-4.2, 30, 6], [-3.8, 60, 5.6], [-4.2, 95, 5.6], [-5.2, 125, 6.2], [-5.6, 145, 6], [-4.4, 165, 4.6], [-6.2, 185, 5.4], [-9.5, 196, 6]] },
  { id: 'mainRoadSouthbound', name: 'CUET Main Road', surface: 'asphalt', source: 'osm', seen: [3, 4], path: [[4.6, -4, 6.4], [4.8, 8, 6], [4.4, 30, 5.4], [4, 60, 5], [3.6, 95, 5], [3.4, 130, 5.4], [2.6, 165, 4.6], [3, 185, 5], [5.5, 196, 6]] },
  { id: 'mainFootpath', name: 'Footpath beside CUET Main Road', surface: 'brick', source: 'frames', seen: [4], path: [[-9.2, 10, 1.8], [-8.6, 30, 1.8], [-8, 60, 1.8], [-8.4, 95, 1.8], [-9.6, 125, 1.8]] },
  { id: 'pmeRoadBrick', name: 'PME Road', surface: 'brick', source: 'osm', seen: [3], path: [[5, 12.4, 4.4], [8, 13.6, 4.2], [27.3, 24.1, 4], [52.9, 35.9, 4], [72.6, 42.9, 4], [108.1, 45.9, 4], [140, 51, 4], [156, 52, 4.6]] },
  { id: 'pmeRoadConcrete', name: 'PME Road', surface: 'concrete', source: 'satellite', seen: [3, 4], path: [[155.8, 56, 4.8], [156.7, 45, 4.8], [158.2, 30, 4.4], [160.2, 17, 4.8], [161.8, 11, 5.6], [167, 8.2, 5.6], [185, 8.6, 6], [205, 9.6, 6], [226, 12, 5.6], [232.4, 16, 5], [234.6, 22, 4.4], [235.6, 29.5, 4], [248.7, 32.5, 4], [262, 34.5, 4]] },
  { id: 'medicalRoad', name: 'Medical Road', surface: 'asphalt', source: 'osm', seen: [4], path: [[-35.3, 63.6, 4], [-9.4, 63.9, 4], [-6, 63.9, 4]] },
  { id: 'hallRoad', name: 'Bangabandhu and Shah Hall Road', surface: 'asphalt', source: 'osm', context: true, path: [[-90.5, 99.6, 4], [-9.4, 112.2, 4], [-6, 112.7, 4]] },
];

export const paving = [
  { id: 'gateApron', surface: 'asphalt', source: 'satellite', outline: [[-8.6, -3.5], [8, -3.5], [8.3, -13], [11.5, -19.5], [11.5, -22], [-14, -23.5], [-10.5, -17], [-8.8, -13]] },
  { id: 'gatePaversWest', surface: 'pavers', source: 'satellite', outline: [[-8.8, -5], [-8.8, -14], [-24, -15], [-28, -16.6], [-33, -15], [-20, -4], [-14, -4]] },
  { id: 'gatePaversEast', surface: 'pavers', source: 'satellite', outline: [[8.2, -5], [14, -3.5], [22.3, -3.3], [32.8, -10.3], [27, -12.8], [8.4, -12.8]] },
  { id: 'gateInner', surface: 'asphalt', source: 'satellite', outline: [[-8, -3.6], [8, -3.6], [7.8, 9], [6, 14], [-1, 9.4], [-1.6, 9.4], [-8, 9]] },
  { id: 'crossPath', surface: 'concrete', source: 'satellite', outline: [[157.5, 48.8], [222.4, 50], [221.6, 54.4], [213, 54], [210, 57], [209.8, 64], [185.5, 62.5], [184.8, 70], [182, 70], [182.6, 55.5], [180, 53], [160, 52], [157.5, 53.5]] },
  { id: 'driveWest', surface: 'concrete', source: 'satellite', outline: [[187.6, 20], [191.2, 20], [191.2, 49], [186, 49], [187.6, 44]] },
  { id: 'driveEast', surface: 'concrete', source: 'satellite', outline: [[194.8, 20], [198.6, 20], [198.6, 45], [201, 49], [194.8, 49]] },
  { id: 'gatehouseApron', surface: 'concrete', source: 'satellite', outline: [[185.8, 11], [203, 12], [201.5, 21], [187, 20]] },
  { id: 'bankForecourt', surface: 'brick', source: 'osm', outline: [[38, 20.5], [49, 23.6], [47, 32], [36, 27]] },
];

export const incubator = {
  name: 'Sheikh Kamal IT Business Incubator, CUET',
  tower: {
    name: 'Incubation Building (oval tower)', source: 'satellite', seen: [3, 4],
    centre: [199, 90.2], podiumRadius: 12.6, radius: 13.2, height: 41,
  },
  portico: { source: 'satellite', seen: [3, 4], centre: [201.3, 73.4], width: 10.4, depth: 9.2, yaw: 3.5 },
  plaza: { source: 'satellite', seen: [4], centre: [200, 89], radius: 21, level: 1.2 },
  steps: { source: 'satellite', seen: [4], centre: [202.4, 66.2], width: 15.4, depth: 4.4, yaw: 3.5 },
  // Outline of the ground between plaza and steps, at plaza level.
  landing: [[194.9, 72], [194.9, 68], [210, 68.9], [211, 73]],
  pond: { name: 'Octagonal pond', source: 'satellite', seen: [3, 4], centre: [192.1, 53.1], width: 6.2 },
  gatehouse: { name: 'Incubator gatehouse', source: 'satellite', seen: [3], centre: [194, 19], width: 16.6, yaw: 4.5 },
  // Red-brick base, pink posts, white pickets.
  fence: {
    source: 'satellite', seen: [3],
    west: [[160.2, 48.4], [160.6, 34], [163.4, 20], [166, 14.8], [169.6, 12.4], [185.9, 15.2]],
    east: [[202, 17], [218, 15.7], [225, 17.6], [227.6, 21], [222.6, 49.6]],
    northEast: [[221.8, 54.8], [226.5, 61]],
    northWest: [[157.4, 54], [156.8, 63.5]],
  },
  planters: [
    { id: 'steps', source: 'satellite', seen: [4], height: 0.95, shrubs: true, outline: [[186.4, 62.9], [193.4, 62.9], [194.6, 65.4], [194.6, 70.4], [189.5, 72.2], [185, 72], [184.9, 66]] },
    { id: 'wing', source: 'satellite', seen: [4], height: 0.7, outline: [[161, 52.8], [179.8, 53.6], [182, 56], [181.3, 69.4], [180.6, 71.6], [163, 58]] },
    { id: 'east', source: 'satellite', seen: [4], height: 0.7, outline: [[212.6, 54.8], [218.6, 55], [218.6, 67], [211, 67.6], [210.8, 57.4]] },
  ],
  gardens: [
    { id: 'west', source: 'satellite', outline: [[163.6, 48], [180, 48.4], [185.6, 46], [187, 43], [187, 24], [184.6, 20.5], [170, 17], [165.4, 22], [162.8, 36]] },
    { id: 'east', source: 'satellite', outline: [[199.4, 44], [202, 48.8], [219.6, 49], [224, 24], [222.6, 19], [204, 19.6], [199.4, 22]] },
    { id: 'median', source: 'satellite', outline: [[191.4, 27.5], [194.6, 27.5], [194.6, 46.4], [191.4, 46.4]] },
  ],
  // `sides` run counter-clockwise seen from above.
  wings: [
    {
      id: 'westWing', name: 'BDSET Training Center wing', levels: 6, height: 22.5, source: 'satellite', seen: [3, 4], style: 'grid',
      sides: [
        { face: 'grid', pts: [[161.8, 58.8], [179.3, 72.6]] },
        { face: 'windows', curved: true, pts: [[179.3, 72.6], [175.8, 78.3], [173.8, 83.3], [173.1, 90]] },
        { face: 'plain', pts: [[173.1, 90], [150.8, 90.5]] },
        { face: 'windows', curved: true, pts: [[150.8, 90.5], [150.9, 83.3], [152.7, 76.3], [156.8, 66.3], [161.8, 58.8]] },
      ],
    },
    {
      id: 'westRearInner', name: 'West gallery block (inner)', levels: 4, height: 14.5, source: 'satellite', seen: [3, 4], style: 'gallery',
      sides: [
        { face: 'gallery', curved: true, pts: [[173.4, 90.2], [174.4, 94], [176.4, 99.5], [178.6, 104.5], [179.6, 110.5], [179.7, 116.8]] },
        { face: 'panel', pts: [[179.7, 116.8], [172.2, 110.1]] },
        { face: 'plain', curved: true, pts: [[172.2, 110.1], [170.6, 107], [167, 99.5], [166, 90.4]] },
        { face: 'plain', pts: [[166, 90.4], [173.4, 90.2]] },
      ],
    },
    {
      id: 'westRearOuter', name: 'West gallery block (outer)', levels: 4, height: 14.5, source: 'satellite', context: true, style: 'gallery',
      sides: [
        { face: 'plain', curved: true, pts: [[160.6, 90.6], [161.2, 99.5], [165, 108.3], [170.8, 113.6]] },
        { face: 'plain', pts: [[170.8, 113.6], [174.4, 114.4], [173, 120.2], [168.5, 125.7]] },
        { face: 'plain', curved: true, pts: [[168.5, 125.7], [161.5, 118.5], [156.5, 111], [152.3, 99.5], [151, 90.6]] },
        { face: 'plain', pts: [[151, 90.6], [160.6, 90.6]] },
      ],
    },
    {
      id: 'eastInner', name: 'East gallery block (inner)', levels: 4, height: 14.5, source: 'satellite', seen: [3, 4], style: 'gallery',
      sides: [
        { face: 'panel', pts: [[225.1, 75.3], [231, 71.2]] },
        { face: 'plain', curved: true, pts: [[231, 71.2], [234.3, 77], [235.4, 83], [235.7, 88], [237.2, 96.5], [236, 103.1]] },
        { face: 'plain', pts: [[236, 103.1], [229.1, 101.4], [227.8, 99.8]] },
        { face: 'gallery', curved: true, pts: [[227.8, 99.8], [228.5, 95.5], [228.5, 89.5], [227.1, 82.5], [225.1, 75.3]] },
      ],
    },
    {
      id: 'eastOuter', name: 'East gallery block (outer)', levels: 4, height: 14.5, source: 'satellite', seen: [4], style: 'gallery',
      sides: [
        { face: 'panel', pts: [[237, 67.9], [243.5, 63.8]] },
        { face: 'windows', curved: true, pts: [[243.5, 63.8], [247.3, 72.5], [249.9, 80], [251.4, 87.5], [251.5, 95]] },
        { face: 'plain', pts: [[251.5, 95], [244.8, 94.8], [242.8, 93.5]] },
        { face: 'gallery', curved: true, pts: [[242.8, 93.5], [243.4, 88], [242.3, 82], [240.3, 77], [237, 67.9]] },
      ],
    },
    { id: 'eastLink', name: 'Link between the east blocks', levels: 4, height: 14.5, source: 'satellite', context: true, style: 'plain', outline: [[235.5, 86.5], [243.4, 86.2], [243.2, 91], [236.2, 91]] },
    { id: 'towerAnnex', name: 'Annex behind the tower', levels: 2, height: 8, source: 'satellite', context: true, style: 'plain', outline: [[190, 98], [210, 98], [204.6, 109.5], [198.6, 123.6], [188.8, 123.6], [188.2, 121], [183, 119], [181.4, 113]] },
  ],
};

export const buildings = [
  { id: 'sonaliBank', name: 'Sonali Bank PLC', kind: 'bank', levels: 1, height: 3.4, source: 'osm', seen: [3], outline: [[38.9, 12.9], [58.8, 18.2], [57.3, 24.7], [37.4, 19.4]] },
  { id: 'postOffice', name: 'CUET Post Office', kind: 'postOffice', levels: 1, height: 3.2, source: 'osm', seen: [3], outline: [[59.8, 18.4], [69.5, 20.9], [67.7, 27.7], [58.1, 25]] },
  { id: 'medicalCentre', name: 'CUET Medical Centre', kind: 'medical', levels: 2, height: 8, source: 'satellite', seen: [4], outline: [[-34, 71.5], [-28.6, 71.2], [-18.2, 73], [-18.5, 90.3], [-33, 90.3], [-34, 84]] },
  { id: 'pmeBuilding', name: 'PME Building', kind: 'pme', levels: 5, height: 19.5, source: 'satellite', seen: [4], outline: [[236.3, 36], [265, 41], [266.5, 27.6], [253.8, 24.6], [257, 12.4], [326, 27.5], [324.2, 36.8], [286.4, 30.6], [285, 44], [298, 46.5], [295.5, 57], [234, 46]] },

  { id: 'shahHallExtA', name: 'Shah Hall Extension (west shed)', kind: 'context', levels: 1, height: 5, source: 'satellite', context: true, outline: [[29.6, 83.6], [46.6, 83.6], [46.4, 104], [29.6, 104.4]] },
  { id: 'shahHallExtB', name: 'Shah Hall Extension', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[48.6, 88], [97.6, 86.4], [95, 98.6], [48.4, 101]] },
  { id: 'hallExtension', name: 'Bangabandhu Hall Extension', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[131.8, 58.4], [152, 58.4], [150, 67], [131.6, 62.4]] },
  { id: 'ictDivision', name: 'ICT Division', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[261.8, 71], [269.6, 71], [270.2, 88], [262.2, 88]] },
  { id: 'incubatorPlant', name: 'Incubator service building', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[212.6, 104.2], [215.2, 108.2], [209.4, 112.2], [206.6, 108.2]] },
  { id: 'shops', name: 'Shops opposite the gate', kind: 'shops', levels: 1, height: 3.4, source: 'satellite', seen: [2], outline: [[-29.6, -42], [-7, -41], [-6.6, -33.6], [-29.6, -34.6]] },
  { id: 'busShelter', name: 'Bus stop shops', kind: 'shops', levels: 1, height: 3.2, source: 'osm', seen: [2], outline: [[-4.8, -38], [9.1, -37], [7.6, -31.5], [-5.7, -32]] },
  { id: 'roadsideBlock', name: 'Five-storey building south of the highway', kind: 'context', levels: 5, height: 17, source: 'satellite', context: true, outline: [[-45, -69.6], [-24.4, -69], [-24.6, -58.4], [-45, -59.4]] },
  { id: 'gazzaliNorth', name: 'Imam Gazzali University College', kind: 'context', levels: 2, height: 8, roof: 'redTile', source: 'satellite', context: true, outline: [[174.4, -32], [205, -30.6], [204.4, -18.6], [173.6, -19.6]] },
  { id: 'gazzaliEast', name: 'Imam Gazzali University College', kind: 'context', levels: 1, height: 4, source: 'osm', context: true, outline: [[210, -28.8], [283.8, -25.4], [284.4, -16.7], [209.6, -20]] },
];

export const water = [
  { id: 'cuetLake', name: 'CUET Lake', source: 'satellite', context: true, outline: [[18, 106], [27, 108], [29.6, 119], [29, 129], [36, 134], [35, 150], [31, 160], [33, 169], [27, 168], [20, 158], [17, 140], [19, 126], [15, 116]] },
];

// Campus boundary beyond the brick walls beside the gate.
export const boundary = [
  { id: 'southWest', source: 'satellite', path: [[-177, -33.2], [-140, -27.6], [-100, -22.6], [-60, -17.6], [-39.7, -15.8], [-33, -14.6]] },
  { id: 'southEast', source: 'satellite', path: [[32.9, -10.3], [45, -9], [60, -7.2], [80, -5], [110, -2], [140, -1], [162, -0.8], [190, 1], [222, 3], [245, 5.4], [270, 8], [300, 10.6], [312, 16], [331, 27]] },
];

export const street = {
  utilityPoles: { source: 'satellite', seen: [2, 3], at: [[-22.6, -13.6], [19.6, -11.8], [178.6, 3.4], [219, 4.6]] },
  streetLights: { source: 'frames', seen: [3, 4], at: [[178, 58], [203.4, 18.6], [230, 26]] },
  bins: { source: 'frames', seen: [2, 4], blue: [[1.6, -13.4]], orange: [[195.2, 64.2]] },
  barriers: { source: 'frames', seen: [2, 3], at: [[-6.6, -7.6, 12], [-1.7, 7.5, -8], [1.5, 8.6, 14]] },
  postBox: { source: 'frames', seen: [3], at: [57.4, 29.4] },
};

/*
 * Ground covered by trees in the satellite images. Areas are traced; the
 * trunks inside them are not surveyed, only spread evenly.
 */
export const canopy = [
  { id: 'west', spacing: 7.5, outline: [[-68, 4], [-36, -8], [-21, 0], [-10, 10], [-10, 60], [-24, 60], [-25, 38], [-46, 34], [-68, 14]] },
  { id: 'northWest', spacing: 8, outline: [[-60, 68], [-38, 68], [-38, 96], [-9.5, 96], [-9.5, 172], [-30, 185], [-60, 150]] },
  { id: 'medical', spacing: 7, outline: [[-17, 66], [-9.5, 66], [-9.5, 95], [-17, 95]] },
  { id: 'southWood', spacing: 7.5, outline: [[16, 13], [30, 8], [38, 2], [60, 2], [66, 12], [100, 18], [100, 1], [132, 3], [150, 4], [152, 47], [108, 41], [75, 38], [55, 31], [30, 19]] },
  { id: 'northWood', spacing: 7.5, outline: [[9, 18], [28, 29], [52, 40], [72, 47], [108, 50], [150, 56], [130, 57], [128, 80], [100, 84], [72, 84], [46, 82], [24, 82], [8, 80]] },
  { id: 'lakeWood', spacing: 8, outline: [[46, 108], [98, 104], [120, 116], [118, 170], [40, 172], [38, 132]] },
  { id: 'lakeWest', spacing: 7.5, outline: [[8, 92], [22, 86], [27, 104], [14, 104], [16, 130], [14, 165], [8, 168]] },
  { id: 'northEast', spacing: 8, outline: [[214, 122], [228, 108], [254, 104], [256, 72], [260, 96], [288, 98], [280, 150], [214, 150]] },
  { id: 'east', spacing: 8, outline: [[328, 44], [334, 20], [372, 10], [374, 120], [334, 100]] },
  { id: 'highwaySouth', spacing: 9, outline: [[18, -30], [70, -26], [166, -20], [164, -72], [120, -60], [20, -56]] },
  { id: 'fenceEast', spacing: 5, outline: [[220, 26], [227, 24], [222, 49], [219, 49]] },
  { id: 'gardenEast', spacing: 5.5, outline: [[206, 28], [212, 28], [212, 47], [206, 47]] },
];

/*
 * In the frames, but left out because no source shows where they are:
 *   - the red-roofed kiosk and the sculpture in folder 01
 *   - the yellow building and billboard beyond the shops in folder 02
 *   - the small sheds beyond the post office in folder 03
 */
