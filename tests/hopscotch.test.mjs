import assert from 'node:assert/strict';
import test from 'node:test';
import {createHopscotch} from '../web/src/hopscotch.js';

test('a rotated hopscotch course scores grounded feet in order and can be replayed',()=>{
  const angle=.58, c=Math.cos(angle), s=Math.sin(angle);
  const point=(u,v)=>({x:8+u*c-v*s,z:-16+u*s+v*c});
  const tiles=[point(0,0),point(-.5,1.2),point(.5,1.2),point(0,2.4)];
  const messages=[];
  const game=createHopscotch({tiles,width:1,length:1.2,angle},text=>messages.push(text));
  const step=(p,grounded=true,onFoot=true)=>game.update(p,grounded,onFoot);
  step(tiles[2]);
  assert.match(messages.at(-1),/Step on 1/);
  step(tiles[0]); step(tiles[0]); step(tiles[2]); step(tiles[1],false);
  assert.deepEqual(messages.slice(1),['Hopscotch · Next square 2']);
  // Close enough to touch the next square's paint along its long axis.
  step(point(-.5,1.2+.57));
  step(tiles[2]); step(tiles[3]); step(tiles[3]);
  assert.deepEqual(messages.slice(-3),['Hopscotch · Next square 3','Hopscotch · Next square 4','Hopscotch complete · 4 of 4']);
  step(tiles[0]);
  assert.match(messages.at(-1),/Next square 2/);
  step(point(8,8));
  assert.equal(messages.at(-1),'');
  step(tiles[1]);
  assert.match(messages.at(-1),/Step on 1/);
  step(tiles[0]); step(tiles[1],true,false); step(tiles[1]);
  assert.match(messages.at(-1),/Step on 1/);
  step(tiles[0]); game.reset(); step(tiles[1]);
  assert.match(messages.at(-1),/Step on 1/);
});
