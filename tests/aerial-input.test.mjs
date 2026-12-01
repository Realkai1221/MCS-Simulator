import assert from 'node:assert/strict';
import test from 'node:test';
import {bindAerialInput} from '../web/src/aerial-input.js';

function setup() {
  const view = new EventTarget(), doc = Object.assign(new EventTarget(),{defaultView:view});
  const captures = new Set();
  const surface = Object.assign(new EventTarget(), {
    ownerDocument:doc, clientHeight:640,
    focus() { doc.activeElement=this; },
    hasPointerCapture:id=>captures.has(id),
    setPointerCapture:id=>captures.add(id),
    releasePointerCapture:id=>captures.delete(id),
  });
  const calls = [];
  const controller = Object.fromEntries(['pan','move','zoom','turn'].map(name=>[name,(...args)=>calls.push([name,...args])]));
  let active = true;
  const input = bindAerialInput(surface,controller,{
    active:()=>active, cancel:()=>calls.push(['cancel']), land:()=>calls.push(['land']),
  });
  function send(target,type,props={}) {
    const event = Object.assign(new Event(type,{cancelable:true}),props);
    target.dispatchEvent(event);
    return event;
  }
  const pointer = (type,id,x,y,touch=false,button=0)=>send(surface,type,{
    pointerType:touch ? 'touch' : 'mouse',pointerId:id,clientX:x,clientY:y,button,
  });
  const key = (type,code,props)=>send(view,type,{code,...props});
  return {surface,doc,view,captures,calls,input,send,pointer,key,setActive(value){active=value;}};
}

test('flight drags in CSS pixels, orbits with the secondary button, and normalises wheel units',()=>{
  const t=setup();
  t.pointer('pointerdown',1,12,24);
  assert.equal(t.doc.activeElement,t.surface);
  t.pointer('pointermove',1,25,18);
  t.pointer('pointerup',1,25,18);
  t.pointer('pointermove',1,40,25);
  t.pointer('pointerdown',2,40,25,false,2);
  t.pointer('pointermove',2,64,25);
  t.pointer('pointercancel',2,64,25);
  assert.deepEqual(t.calls,[['pan',13,-6,640],['turn',24*.006]]);
  assert.equal(t.captures.size,0);
  assert.ok(t.send(t.surface,'contextmenu').defaultPrevented);
  const wheel=(deltaY,deltaMode)=>t.send(t.surface,'wheel',{deltaY,deltaMode});
  assert.ok(wheel(-48,0).defaultPrevented);
  wheel(-3,1);
  assert.equal(t.calls.at(-1)[1],t.calls.at(-2)[1]);
  assert.ok(t.calls.at(-1)[1]<1);
  wheel(1,2);
  assert.ok(t.calls.at(-1)[1]>1 && t.calls.at(-1)[1]<2);
});

test('two fingers zoom, twist and pan together, then release to a continuous one-finger drag',()=>{
  const t=setup();
  t.pointer('pointerdown',1,50,50,true);
  t.pointer('pointerdown',2,100,50,true);
  t.pointer('pointermove',2,50,150,true);
  assert.deepEqual(t.calls,[['pan',-25,50,640],['zoom',.5],['turn',Math.PI/2]]);
  t.pointer('pointerdown',3,46,48,true);
  t.pointer('pointermove',3,90,90,true);
  assert.equal(t.calls.length,3);
  t.pointer('pointerup',2,50,150,true);
  t.pointer('pointermove',1,58,43,true);
  assert.deepEqual(t.calls.at(-1),['pan',8,-7,640]);
  t.input.reset();
  t.pointer('pointermove',1,70,60,true);
  assert.equal(t.calls.length,4);
  assert.equal(t.captures.size,0);
});

test('flight keys pan at a normalised speed, orbit, zoom and land only from the canvas',()=>{
  const t=setup();
  t.surface.focus();
  for (const k of ['KeyW','ArrowRight','KeyQ']) assert.ok(t.key('keydown',k).defaultPrevented);
  t.input.update(.25);
  assert.ok(Math.abs(t.calls[0][1]-Math.SQRT1_2)<1e-12 && Math.abs(t.calls[0][2]-Math.SQRT1_2)<1e-12);
  assert.equal(t.calls[0][3],.25);
  assert.deepEqual(t.calls[1],['turn',.4]);
  t.key('keyup','ArrowRight'); t.key('keyup','KeyW'); t.key('keyup','KeyQ');
  t.key('keydown','NumpadAdd'); t.key('keydown','Minus'); t.input.update(.25);
  assert.deepEqual(t.calls.slice(2),[['zoom',1/1.2],['zoom',1.2]]);
  assert.equal(t.key('keydown','Equal',{metaKey:true}).defaultPrevented,false);
  t.key('keydown','Enter',{repeat:true});
  t.key('keydown','Enter');
  assert.deepEqual(t.calls.at(-1),['land']);
  t.doc.activeElement={tagName:'BUTTON'};
  for (const k of ['Tab','Enter','Space','ArrowDown']) assert.equal(t.key('keydown',k).defaultPrevented,false);
  assert.equal(t.calls.length,5);
  assert.ok(t.key('keydown','Escape').defaultPrevented);
  assert.deepEqual(t.calls.at(-1),['cancel']);
});

test('losing focus clears movement and captures; other screens retain their normal input',()=>{
  const t=setup();
  for (const reason of ['surface','window','hidden']) {
    t.pointer('pointerdown',1,0,0);
    t.key('keydown','KeyE');
    if(reason==='hidden'){t.doc.hidden=true;t.send(t.doc,'visibilitychange');}
    else t.send(reason==='surface' ? t.surface : t.view,'blur');
    t.input.update(.25);
    t.pointer('pointermove',1,12,12);
    assert.equal(t.captures.size,0);
  }
  t.setActive(false);
  assert.equal(t.pointer('pointerdown',1,0,0).defaultPrevented,false);
  t.pointer('pointermove',1,2,4);
  assert.equal(t.send(t.surface,'wheel',{deltaY:10}).defaultPrevented,false);
  assert.equal(t.send(t.surface,'contextmenu').defaultPrevented,false);
  for (const k of ['Enter','Escape','ArrowDown','KeyE','Equal']) assert.equal(t.key('keydown',k).defaultPrevented,false);
  t.input.update(.25);
  assert.deepEqual(t.calls,[]);
});
