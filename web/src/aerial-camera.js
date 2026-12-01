import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const radians = THREE.MathUtils.degToRad;
const nearDistance = 58;

export class AerialCamera {
  constructor(world) {
    this.world = world;
    this.bounds = world.bounds;
    const {minX,minZ,maxX,maxZ} = this.bounds;
    this.radius = .5 * Math.hypot(maxX-minX, maxZ-minZ);
    this.startDistance = clamp(.17 * Math.max(maxX-minX,maxZ-minZ), 105, 165);
    this.halfFovTan = Math.tan(radians(53)/2);
    this.maxDistance = Math.max(this.startDistance, this.radius*5);
    this.focus = new THREE.Vector3();
    this.farCorner = new THREE.Vector3();
    this.originalFar = new WeakMap();
    const survey = world.terrain?.metadata;
    const low = survey?.rangeODN?.[0] - survey?.datumODN;
    this.minGround = Number.isFinite(low) ? low : Math.min(0,
      this.ground(minX,minZ),this.ground(minX,maxZ),this.ground(maxX,minZ),this.ground(maxX,maxZ));
    // A constant clearance through an orbit avoids the eye jumping when it
    // crosses a particular roof. Include the relief under its footprint.
    this.roofLevel = -Infinity;
    for (const building of world.data?.buildings ?? []) {
      const ring = building.r?.[0];
      if (!ring?.length || !Number.isFinite(building.h)) continue;
      let highest = -Infinity;
      for (let i=0; i<ring.length; i+=2) highest = Math.max(highest,this.ground(ring[i],ring[i+1]));
      this.roofLevel = Math.max(this.roofLevel,highest + building.h);
    }
    this.start(world.spawn?.x ?? (minX+maxX)/2, world.spawn?.z ?? (minZ+maxZ)/2, 0);
  }

  ground(x,z) {
    const height = this.world.terrain?.height?.(x,z) ?? this.world.heightAt?.(x,z) ?? 0;
    return Number.isFinite(height) ? height : 0;
  }

  setFocus(x,z) {
    const {minX,minZ,maxX,maxZ} = this.bounds;
    x = clamp(x,minX,maxX);
    z = clamp(z,minZ,maxZ);
    this.focus.set(x,this.ground(x,z),z);
  }

  start(x,z,yaw=0) {
    this.yaw = yaw;
    this.distance = this.startDistance;
    this.setFocus(x,z);
  }

  shift(right,forward) {
    // Match the follow camera: yaw zero looks north (-z); a positive yaw
    // swings the eye east and turns the sightline west.
    const s=Math.sin(this.yaw), c=Math.cos(this.yaw);
    this.setFocus(this.focus.x + right*c - forward*s, this.focus.z - right*s - forward*c);
  }

  move(right,forward,dt) {
    if (!(dt>0) || (!right && !forward)) return;
    const speed = .55*this.distance*dt / Math.max(1, Math.hypot(right,forward));
    this.shift(right*speed,forward*speed);
  }

  pitch() {
    // As the district fills the screen, a steeper view reduces foreshortening.
    const blend = THREE.MathUtils.smoothstep(this.distance,120,900);
    return radians(52 + 17*blend);
  }

  pan(dx,dy,viewportHeight) {
    if (!(viewportHeight>0) || (!dx && !dy)) return;
    const elevation = this.pitch(), horizontal = this.distance*Math.cos(elevation);
    const vertical = this.eyeHeight(horizontal,elevation)-this.focus.y;
    const range = Math.hypot(horizontal,vertical);
    const metresPerPixel = 2*range*this.halfFovTan/viewportHeight;
    // Grab the ground. Rightward pointer motion moves the focus left. A
    // downward drag moves it forward; obliquity stretches vertical ground metres.
    this.shift(-dx*metresPerPixel,dy*metresPerPixel*range/vertical);
  }

  turn(angle) {
    if (Number.isFinite(angle)) this.yaw = Math.atan2(Math.sin(this.yaw+angle),Math.cos(this.yaw+angle));
  }

  zoom(factor) {
    if (factor>0) this.distance = clamp(this.distance*factor,nearDistance,this.maxDistance);
  }

  eyeHeight(horizontal,elevation) {
    const x = this.focus.x + horizontal*Math.sin(this.yaw), z = this.focus.z + horizontal*Math.cos(this.yaw);
    return Math.max(this.focus.y + this.distance*Math.sin(elevation), this.ground(x,z)+6, this.roofLevel+5);
  }

  update(camera) {
    this.setFocus(this.focus.x,this.focus.z);
    this.halfFovTan = Math.tan(radians(camera.getEffectiveFOV())/2);
    const narrowHalfFov = Math.atan(this.halfFovTan * Math.min(1,camera.aspect));
    // A sphere enclosing all four map corners fits at every orbit bearing,
    // including the narrower horizontal field of a portrait phone.
    this.maxDistance = Math.max(this.startDistance, 1.055*this.radius/Math.sin(narrowHalfFov));
    this.distance = clamp(this.distance,nearDistance,this.maxDistance);
    const elevation = this.pitch(), horizontal = this.distance*Math.cos(elevation);
    camera.position.set(this.focus.x + horizontal*Math.sin(this.yaw), this.eyeHeight(horizontal,elevation),
      this.focus.z + horizontal*Math.cos(this.yaw));
    camera.lookAt(this.focus);
    camera.updateMatrixWorld();
    if (!this.originalFar.has(camera)) this.originalFar.set(camera,camera.far);
    const {minX,minZ,maxX,maxZ}=this.bounds;
    // With the camera looking down, the most distant point along its view
    // axis is the opposite corner at the survey's lowest elevation.
    this.farCorner.set(camera.position.x>=this.focus.x ? minX : maxX, this.minGround,
      camera.position.z>=this.focus.z ? minZ : maxZ).applyMatrix4(camera.matrixWorldInverse);
    const original=this.originalFar.get(camera), needed=-this.farCorner.z+2;
    // Round extensions in metres to avoid rebuilding the projection for
    // every fraction of a metre while dragging or orbiting.
    const far=needed<=original ? original : Math.ceil(needed/32)*32;
    if (camera.far!==far) {
      camera.far=far;
      camera.updateProjectionMatrix();
    }
  }

  restoreProjection(camera) {
    const original=this.originalFar.get(camera);
    if (original===undefined) return;
    this.originalFar.delete(camera);
    if (camera.far!==original) {
      camera.far=original;
      camera.updateProjectionMatrix();
    }
  }
}
