import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {setImmediate} from 'node:timers/promises';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const aliases = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier, context, next) {
  return next(aliases[specifier] ? new URL(aliases[specifier], page).href : specifier, context);
}});
const THREE = await import('three');
const {applyAerialGround} = await import('../web/src/aerial-ground.js');
const metadataUrl = new URL('../web/data/oxford-aerial.json', import.meta.url);
const metadata = JSON.parse(readFileSync(metadataUrl, 'utf8'));

function mockMetadata(t) {
  return t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.href, metadataUrl.href);
    return Response.json(metadata);
  });
}

function compile(material) {
  const {vertexShader, fragmentShader} = THREE.ShaderLib.lambert;
  const shader = {vertexShader, fragmentShader, uniforms: {}};
  material.onBeforeCompile(shader);
  return shader;
}

test('base and grass share one lazy, north-up ground texture and keep their material hooks', async t => {
  const fetch = mockMetadata(t);
  const texture = new THREE.Texture();
  const load = t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => texture);
  const base = new THREE.MeshLambertMaterial(), grass = new THREE.MeshLambertMaterial();
  grass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb *= .98;');
  };
  grass.customProgramCacheKey = () => 'grass-grain';
  applyAerialGround(base, grass);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(load.mock.callCount(), 0);
  assert.notEqual(grass.customProgramCacheKey(), base.customProgramCacheKey());

  const ground = compile(base), vegetation = compile(grass);
  assert.match(vegetation.vertexShader, /aerialUv\s*=/);
  assert.match(vegetation.fragmentShader, /diffuseColor\.rgb \*= \.98;[\s\S]+texture2D\(aerialGround,/);
  assert.equal(ground.uniforms.aerialGround, vegetation.uniforms.aerialGround);
  await setImmediate();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(load.mock.callCount(), 1);
  assert.equal(new URL(load.mock.calls[0].arguments[0]).pathname.split('/').pop(), 'oxford-aerial-ground.webp');
  assert.equal(ground.uniforms.aerialGround.value, texture);
  assert.equal(texture.colorSpace, THREE.SRGBColorSpace);
  assert.equal(texture.flipY, true);
  const [west, north, east, south] = metadata.bounds;
  const p = ground.uniforms.aerialProjection.value;
  const uv = (x, z) => [(x - p.x) * p.z, (z - p.y) * p.w];
  for (const [x, z, u, v] of [[west, north, 0, 1], [east, south, 1, 0]]) {
    const [actualU, actualV] = uv(x, z);
    assert.ok(Math.abs(actualU - u) < 1e-8 && Math.abs(actualV - v) < 1e-8);
  }
});

test('failed optional texture keeps the aerial footprint empty', async t => {
  mockMetadata(t);
  t.mock.method(THREE.TextureLoader.prototype, 'loadAsync', async () => { throw Error('offline'); });
  t.mock.method(console, 'warn', () => {});
  const base = new THREE.MeshLambertMaterial();
  applyAerialGround(base);
  const {uniforms} = compile(base);
  await setImmediate();
  assert.equal(uniforms.aerialGround.value, null);
  assert.deepEqual(uniforms.aerialProjection.value.toArray(), [0, 0, 0, 0]);
});
