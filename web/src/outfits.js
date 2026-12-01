import * as THREE from 'three';
import { Avatar, DEFAULT_LOOK } from './player.js';

export const outfits = [
  ['Burgundy blazer', '#863848', '#d6a17b', '#372b28', 'short', 'jacket'],
  ['Cricket whites', '#ece9d6', '#a26a45', '#2b2524', 'curly', 'tshirt'],
  ['Navy pullover', '#294864', '#ebc298', '#754a2a', 'long', 'hoodie'],
  ['Rowing green', '#436951', '#805133', '#282222', 'bun', 'jacket'],
  ['Ochre jersey', '#bd8a43', '#9e6d4e', '#282629', 'short', 'tshirt'],
  ['River blue', '#6d9cae', '#e2b48f', '#815337', 'bun', 'hoodie'],
];
export function lookFor(id) {
  const [,topColor,skin,hairColor,hair,top] = outfits[id] || outfits[0];
  return { ...DEFAULT_LOOK, topColor, skin, hairColor, hair, top, legColor: id === 1 ? '#c9c4ab' : '#303e42' };
}
export function createPortrait(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 15);
  const avatar = new Avatar(lookFor(0));
  const fill = new THREE.HemisphereLight('#ffffff', '#c4bbab', 2.05);
  const sun = new THREE.DirectionalLight('#fff2d5', 1.85);
  sun.position.set(3, 5, 4);
  scene.add(avatar.root, fill, sun);
  camera.position.set(1.1, 1.42, 3.85);
  camera.lookAt(0, 1, 0);
  return (id) => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    avatar.setLook(lookFor(id));
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.render(scene, camera);
  };
}
