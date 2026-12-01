const metadataUrl = new URL('../data/oxford-aerial.json', import.meta.url);
let pendingMetadata;
let pendingImage;

async function readMetadata() {
  const response = await fetch(metadataUrl);
  if (!response.ok) throw new Error('Aerial metadata unavailable');
  const metadata = await response.json();
  const bounds = metadata.bounds;
  if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
      bounds[2] <= bounds[0] || bounds[3] <= bounds[1] || !metadata.image) {
    throw new Error('Invalid aerial bounds');
  }
  return metadata;
}

// The atlas and the smaller 3D texture share the survey extent.
export function loadAerialMetadata() {
  pendingMetadata ??= readMetadata().catch(error => {
    pendingMetadata = undefined;
    throw error;
  });
  return pendingMetadata;
}

async function readAerial() {
  const metadata = await loadAerialMetadata();
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL(metadata.image, metadataUrl).href;
  await image.decode();
  // Memory-constrained browsers can downsample large images during decode. Their
  // geographic extent is unchanged when the decoded aspect ratio is preserved.
  const pixelRatio = image.naturalWidth / image.naturalHeight;
  const expectedRatio = metadata.width / metadata.height;
  if (!Number.isFinite(pixelRatio) || !(expectedRatio > 0) ||
      Math.abs(pixelRatio / expectedRatio - 1) > .01) {
    throw new Error('Unexpected aerial image dimensions');
  }
  return {image, metadata};
}

// Consumers share one decode. A later request can retry a failed download.
export function loadAerial() {
  pendingImage ??= readAerial().catch(error => {
    pendingImage = undefined;
    throw error;
  });
  return pendingImage;
}

// Switching back to Map while the image is loading must keep Map selected.
export function basemapSelection(load, update) {
  let request = 0;
  let loaded = null;
  return async function select(mode) {
    const current = ++request;
    if (mode === 'map') {
      update('map', null);
      return;
    }
    if (!loaded) {
      update('loading', null);
      try {
        loaded = await load();
      } catch {
        if (request === current) update('error', null);
        return;
      }
    }
    if (request === current) update('aerial', loaded);
  };
}

export function drawGeoImage(context, image, bounds) {
  const [west, north, east, south] = bounds;
  context.drawImage(image, west, north, east - west, south - north);
}
