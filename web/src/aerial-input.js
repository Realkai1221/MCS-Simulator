const heldKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'KeyQ', 'KeyE',
]);

export function bindAerialInput(surface, controller, {active, cancel, land}) {
  const doc = surface.ownerDocument, view = doc.defaultView;
  const keys = new Set(), pointers = new Map();
  const height = () => Math.max(1, surface.clientHeight);

  function release(id) {
    pointers.delete(id);
    if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
  }
  function reset() {
    keys.clear();
    for (const id of pointers.keys()) release(id);
  }

  surface.addEventListener('pointerdown', event => {
    if (!active() || (event.button !== 0 && event.button !== 2) || pointers.size >= 2) return;
    if (pointers.size && ![...pointers.values()].every(p => p.touch && event.pointerType === 'touch')) return;
    event.preventDefault();
    surface.focus({preventScroll:true});
    pointers.set(event.pointerId, {
      x:event.clientX, y:event.clientY, touch:event.pointerType === 'touch', orbit:event.button === 2,
    });
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointermove', event => {
    const p = pointers.get(event.pointerId);
    if (!active() || !p) return;
    const x = event.clientX, y = event.clientY, dx = x-p.x, dy = y-p.y;
    const other = pointers.size === 2 && [...pointers.values()].find(point => point !== p);
    if (other) {
      // The midpoint drags the map. Scale and rotation come from the same two fingers.
      const ax = p.x-other.x, ay = p.y-other.y, bx = x-other.x, by = y-other.y;
      const previous = Math.hypot(ax,ay), current = Math.hypot(bx,by);
      controller.pan(dx/2,dy/2,height());
      if (Math.min(previous,current) > 8) {
        controller.zoom(previous/current);
        controller.turn(Math.atan2(ax*by-ay*bx,ax*bx+ay*by));
      }
    } else if (p.orbit) {
      controller.turn(dx*.006);
    } else {
      controller.pan(dx,dy,height());
    }
    p.x = x;
    p.y = y;
  });
  for (const type of ['pointerup','pointercancel']) {
    surface.addEventListener(type,event => { if (pointers.has(event.pointerId)) release(event.pointerId); });
  }
  surface.addEventListener('lostpointercapture',event => pointers.delete(event.pointerId));
  surface.addEventListener('contextmenu',event => { if (active()) event.preventDefault(); });
  surface.addEventListener('wheel',event => {
    if (!active() || !event.deltaY) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height() : 1;
    controller.zoom(Math.exp(Math.max(-.6,Math.min(.6,event.deltaY*unit*.002))));
  },{passive:false});

  view.addEventListener('keydown',event => {
    if (!active() || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    const code = event.code;
    if (code === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) { reset(); cancel(); }
      return;
    }
    // Toolbar buttons keep native focus, activation and navigation.
    if (doc.activeElement !== surface) return;
    if (code === 'Enter' || code === 'NumpadEnter') {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) { reset(); land(); }
      return;
    }
    if (heldKeys.has(code)) keys.add(code);
    else if (event.key === '+' || code === 'Equal' || code === 'NumpadAdd') controller.zoom(1/1.2);
    else if (event.key === '-' || code === 'Minus' || code === 'NumpadSubtract') controller.zoom(1.2);
    else return;
    event.preventDefault();
    event.stopPropagation();
  },true);
  view.addEventListener('keyup',event => keys.delete(event.code));
  surface.addEventListener('blur',reset);
  view.addEventListener('blur',reset);
  doc.addEventListener('visibilitychange',() => { if (doc.hidden) reset(); });

  function update(dt) {
    if (!active() || !keys.size || !(dt > 0)) return;
    const right = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const turn = Number(keys.has('KeyQ')) - Number(keys.has('KeyE'));
    const length = Math.hypot(right,forward);
    if (length) controller.move(right/length,forward/length,dt);
    if (turn) controller.turn(turn*dt*1.6);
  }
  return {update, reset};
}
