// The numbered paint and the activity share one layout in world metres.
// angle is the direction of a tile's width, measured from +X towards +Z.
export function createHopscotch({tiles,width,length,angle}, onChange) {
  const c=Math.cos(angle), s=Math.sin(angle);
  const xs=tiles.map(p=>p.x), zs=tiles.map(p=>p.z);
  const margin=Math.hypot(width,length)/2+1.6;
  const west=Math.min(...xs)-margin, east=Math.max(...xs)+margin;
  const north=Math.min(...zs)-margin, south=Math.max(...zs)+margin;
  let next=0, message='';
  function show(value) {
    if(value===message) return;
    message=value;
    onChange(value);
  }
  function reset() {
    next=0;
    show('');
  }
  function onTile(position,tile) {
    const dx=position.x-tile.x, dz=position.z-tile.z;
    return Math.abs(dx*c+dz*s)<width/2 && Math.abs(dz*c-dx*s)<length/2;
  }
  function update(position,grounded,available) {
    if(!available || position.x<west || position.x>east || position.z<north || position.z>south) {
      reset();
      return;
    }
    if(grounded) {
      if(next===tiles.length && onTile(position,tiles[0])) next=0;
      if(next<tiles.length && onTile(position,tiles[next])) next++;
    }
    if(next===0) show('Hopscotch · Step on 1 to start');
    else if(next===tiles.length) show('Hopscotch complete · '+next+' of '+next);
    else show('Hopscotch · Next square '+(next+1));
  }
  return {update,reset};
}
