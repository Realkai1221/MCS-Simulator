import assert from 'node:assert/strict';
import test from 'node:test';
import {flatTerrain, loadTerrain} from '../web/src/terrain.js';

const metadata = {
  width:2, height:2, x0:0, z0:0, spacing:2, datumODN:55, waterLevelODN:54.97, file:'survey.i16',
};
const grid = Uint8Array.of(0,0, 100,0, 200,0, 44,1);
const metadataURL = url => url.pathname.endsWith('/oxford-terrain.json');

test('startup uses the measured surface when both responses arrive',async t => {
  const calls = [];
  t.mock.method(globalThis,'fetch',async (url,{signal}) => {
    calls.push({url,signal});
    return metadataURL(url) ? Response.json(metadata) : new Response(grid);
  });
  const terrain = await loadTerrain();
  assert.equal(calls.length,2);
  assert.equal(calls[0].signal,calls[1].signal);
  assert.ok(!calls[0].signal.aborted);
  assert.deepEqual(terrain.bounds,[0,0,2,2]);
  assert.equal(terrain.height(1,1),1.5);
});

test('a failed or damaged survey uses flat playable ground',async t => {
  for (const [name,metadataResponse,gridResponse] of [
    ['metadata unavailable',() => new Response(null,{status:404})],
    ['invalid metadata',() => new Response('{')],
    ['grid unavailable',() => Response.json(metadata),() => { throw new TypeError('Network error'); }],
    ['truncated grid',() => Response.json(metadata),() => new Response(grid.subarray(0,2))],
  ]) {
    await t.test(name,async t => {
      t.mock.method(globalThis,'fetch',async url => metadataURL(url) ? metadataResponse() : gridResponse());
      assert.equal(await loadTerrain(),flatTerrain);
    });
  }
});

test('the deadline covers a stalled metadata request and a stalled grid body',async t => {
  for (const stage of ['metadata','grid body']) {
    await t.test(stage,async t => {
      let signal;
      const stalled = new Promise(() => {});
      t.mock.method(globalThis,'fetch',async (url,options) => {
        signal = options.signal;
        if (metadataURL(url)) return stage === 'metadata' ? stalled : Response.json(metadata);
        return {ok:true, arrayBuffer:() => stalled};
      });
      assert.equal(await loadTerrain({timeoutMs:10}),flatTerrain);
      assert.ok(signal.aborted);
    });
  }
});
