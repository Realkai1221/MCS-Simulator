// Projected metres, with east on +x and south on +z, as in world.json.
export const featureColours = {
  college: {
    fill: '#72a6a5', line: '#306868', ink: '#224f50',
    photoFill: 'rgba(53,146,145,.26)', photoLine: '#9de0dd'
  },
  parking: {
    fill: '#a7b9c1', line: '#536a77', ink: '#374d58',
    photoFill: 'rgba(103,151,175,.24)', photoLine: '#bbd8e5'
  },
  school: {
    fill: '#ba7784',
    line: '#782c43',
    ink: '#67263d',
    photoFill: 'rgba(167,53,88,.28)',
    photoLine: '#f4aec1'
  },
  court: {
    fill: '#e8be69',
    line: '#916121',
    ink: '#724d14',
    photoFill: 'rgba(223,166,45,.27)',
    photoLine: '#ffd278'
  },
  playground: {
    fill: '#a0b6a3', line: '#526d59', ink: '#36563d',
    photoFill: 'rgba(102,154,110,.27)', photoLine: '#bddeba'
  },
  garden: {
    fill: '#95b784', line: '#4e7449', ink: '#365634',
    photoFill: 'rgba(107,162,88,.27)', photoLine: '#c5dda1'
  },
  'sports-ground': {
    fill: 'rgba(87, 152, 93, .30)',
    line: '#477952',
    ink: '#315c3c',
    photoFill: 'rgba(59,128,71,.15)',
    photoLine: '#9edca9'
  },
};

export function isBuildingFeature(feature) {
  return feature.kind === 'school' || feature.kind === 'college';
}

export function selectedFeatures(features, id) {
  return features.filter(f => id === 'school-site' ? ['school','court','parking','playground','garden'].includes(f.kind) :
    f.id === id || f.kind === id);
}

export function extentOf(features) {
  let west = Infinity, north = Infinity, east = -Infinity, south = -Infinity;
  for (const feature of features) {
    for (const rings of feature.polygons) {
      const outer = rings[0];
      for (let i = 0; i < outer.length; i += 2) {
        west = Math.min(west, outer[i]);
        north = Math.min(north, outer[i + 1]);
        east = Math.max(east, outer[i]);
        south = Math.max(south, outer[i + 1]);
      }
    }
  }
  return Number.isFinite(west) ? [west, north, east, south] : null;
}

export function atlasBounds(playable, features) {
  const extent = extentOf(features);
  if (!extent) return playable;
  return playable.map((value, index) => {
    if (index < 2) return extent[index] < value ? extent[index] - 8 : value;
    return extent[index] > value ? extent[index] + 8 : value;
  });
}

export function frameFeatures(bounds, features, width, height) {
  const extent = extentOf(features);
  if (!extent) return null;
  const overview = Math.min(width / (bounds[2] - bounds[0]), height / (bounds[3] - bounds[1]));
  const fit = Math.min(
      width / Math.max(100, extent[2] - extent[0] + 58), height / Math.max(116, extent[3] - extent[1] + 76));
  return {
    zoom: Math.min(9, Math.max(1, fit / overview)),
    center: {x: (extent[0] + extent[2]) / 2, z: (extent[1] + extent[3]) / 2},
  };
}

export function inCampus(building, parcels) {
  const boundary = building.r[0];
  let x = 0, z = 0;
  for (let i = 0; i < boundary.length; i += 2) {
    x += boundary[i];
    z += boundary[i + 1];
  }
  x /= boundary.length / 2;
  z /= boundary.length / 2;
  return parcels.some(({r}) => {
    let inside = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      if ((r[i + 1] > z) !== (r[j + 1] > z) &&
          x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i])
        inside = !inside;
    }
    return inside;
  });
}
