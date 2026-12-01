import * as THREE from 'three';
import { Player } from './player.js';
import { lookFor } from './outfits.js';

function nameplate(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 48;
  const g = canvas.getContext('2d');
  g.fillStyle = '#24392fee';
  g.beginPath(); g.roundRect(2,2,252,44,16); g.fill();
  g.font = '600 24px "DM Sans", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fcf5e1';
  g.fillText(name,128,24,230);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthWrite:false}));
  sprite.scale.set(1.8,.34,1);
  sprite.position.y = 2.27;
  return sprite;
}

export function createPeers(scene, world) {
  const peers = new Map();
  function set(list) {
    const present = new Set(list.map(p => p.id));
    for (const [id, peer] of peers) {
      if (!present.has(id)) {
        scene.remove(peer.model.object);
        peer.model.object.traverse(object => { if (object.isMesh) object.geometry.dispose(); });
        peer.label.material.map.dispose();
        peer.label.material.dispose();
        peers.delete(id);
      }
    }
    for (const pose of list) {
      let peer = peers.get(pose.id);
      if (!peer) {
        const model = new Player(world, lookFor(pose.avatar));
        scene.add(model.object);
        model.place(pose.x, pose.z, pose.y, pose.yaw);
        const label = nameplate(pose.name);
        model.object.add(label);
        peer = { model, label, avatar:pose.avatar };
        peers.set(pose.id, peer);
      } else if (peer.avatar !== pose.avatar) {
        peer.model.avatar.setLook(lookFor(pose.avatar));
        peer.avatar = pose.avatar;
      }
      peer.pose = pose;
      peer.model.setRiding(pose.bike);
    }
  }
  function update(dt, localPosition) {
    const k = 1 - Math.exp(-dt * 15);
    for (const { model, pose, label } of peers.values()) {
      label.visible = Math.hypot(pose.x-localPosition.x, pose.z-localPosition.z) < 30;
      const pos = model.object.position;
      if (Math.hypot(pos.x-pose.x, pos.z-pose.z)>12) pos.set(pose.x,pose.y,pose.z);
      else { pos.x+=(pose.x-pos.x)*k; pos.y+=(pose.y-pos.y)*k; pos.z+=(pose.z-pos.z)*k; }
      const diff = pose.yaw - model.object.rotation.y;
      model.object.rotation.y += Math.atan2(Math.sin(diff),Math.cos(diff))*k;
      model.avatar.animate(dt, pose.moving ? (pose.bike ? 7 : 3.4) : 0, pos.y <= world.heightAt(pos.x,pos.z)+.18, pose.bike);
    }
  }
  return {set,update};
}
