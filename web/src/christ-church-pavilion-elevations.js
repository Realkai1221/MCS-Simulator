// Pavilion details in metres. u runs from the scoreboard end to the clock end,
// v increases away from the playing field. See data/christ-church-pavilion.md.
const iron = '#48565b', zinc = '#60787c', concrete = '#bdb8aa';

/** Short-end stair, seen side-on in Jones's photographs 1 and 3. */
export function drawPavilionEndStair({art, point, beam}, end, direction, deck) {
  const steps = 16, inner = .56, outer = 1.44;
  const tread = (angle,r) => [
    end+direction*(1.55-r*Math.sin(angle)), 3.26+r*Math.cos(angle),
  ];
  const vertex = (angle,r,h) => {
    const [u,v] = tread(angle,r);
    return point(u,h,v);
  };
  const rise = deck / steps;
  for (let i=0;i<steps;i++) {
    const a = i*Math.PI/steps, b = (i+1)*Math.PI/steps, h = (i+1)*rise;
    art.surface([vertex(a,inner,h),vertex(a,outer,h),vertex(b,outer,h),vertex(b,inner,h)],concrete);
    art.surface([vertex(a,inner,h-rise),vertex(a,outer,h-rise),vertex(a,outer,h),vertex(a,inner,h)],'#9e9c8f');
    for (const r of [inner,outer]) {
      art.surface([vertex(a,r,h),vertex(b,r,h),vertex(b,r,h-.22),vertex(a,r,h-.22)],'#8b8c81');
      const [u0,v0] = tread(a,r), [u1,v1] = tread(b,r);
      beam(u0,h-rise+.94,v0,u1,h+.94,v1,.047,.047,iron);
      if (i%2===0 || i===steps-1) beam(u1,h-.08,v1,u1,h+.94,v1,.033,.033,iron);
    }
  }
}

export function drawPavilionElevations({art, point, box, beam, length, depth, scale}, rearWall, northBay, southBay) {
  // College photograph H: the guard runs along a brick ramp and landing.
  // A short flight faces the path immediately to the right of the door.
  const start = 4.2, top = 10.8, stair = 15.04, width = 2.25, height = .54;
  const inner = rearWall-.02, edge = depth-.03;
  const level = u => .045+(height-.045)*Math.min(1,(u-start)/(top-start));
  for (const [a,b] of [[start,top],[top,stair]]) {
    art.surface([point(a,-.09,edge),point(b,-.09,edge),point(b,level(b)-.05,edge),point(a,level(a)-.05,edge)],'#b5a079','brick');
    art.surface([point(a,level(a)-.05,edge),point(b,level(b)-.05,edge),point(b,level(b),edge),point(a,level(a),edge)],concrete);
    art.surface([point(a,level(a),inner),point(b,level(b),inner),point(b,level(b),edge),point(a,level(a),edge)],concrete);
    for (const h of [.12,.95]) beam(a,level(a)+h,edge-.07,b,level(b)+h,edge-.07,.045,.045,zinc);
    const bars = Math.ceil((b-a)/.18);
    for (let i=1;i<=bars;i++) {
      const u = a+(b-a)*i/bars, thick = i%7===0 || i===bars ? .045 : .022;
      beam(u,level(u)+.06,edge-.07,u,level(u)+.95,edge-.07,thick,thick,zinc);
    }
  }
  // Three treads and a level upper landing, all under the rear eave.
  const run = .255, landingEdge = edge-3*run;
  box(stair+width/2,height/2,(inner+landingEdge)/2,width,height,landingEdge-inner,concrete);
  for (let i=0;i<3;i++) {
    const h=(3-i)*height/4;
    box(stair+width/2,h/2,landingEdge+(i+.5)*run,width,h,run,concrete);
  }
  const handrail = stair+width-.12;
  for (const [v,h] of [[landingEdge,height],[edge,height/4]]) {
    beam(handrail,h,v,handrail,h+.90,v,.045,.045,zinc);
  }
  beam(handrail,height+.90,landingEdge,handrail,height/4+.90,edge,.05,.05,zinc);
  box(13.4,2.87,rearWall+.18,1.37,.09,.42,'#b6ac98');
  box(13.72,1.58,rearWall+.193,.11,.035,.04,iron);

  // The rear lights are round with a dark hood over the glazed lower half.
  // The field fixtures stand proud of the façade on the two wings.
  function bulkhead(u,y,v,facing) {
    const vertices = [];
    for (let i=0;i<12;i++) {
      const theta = i*2*Math.PI/12;
      vertices.push(point(u+.155*Math.cos(theta),y+.16*Math.sin(theta),v+facing*.045));
    }
    art.surface(vertices,'#31383a');
    const cap = point(u,y+.02,v+facing*.20);
    for (let i=0;i<12;i++) {
      art.surface([vertices[i],vertices[(i+1)%12],cap],i<6 ? '#344145' : '#c9c9af');
    }
  }
  for (const u of [12.12,15.84]) bulkhead(u,2.81,rearWall,1);
  for (const u of [.38,3.48,length-3.14]) bulkhead(u,2.48,.86,-1);
  box(5.95,2.24,1.59,.29,.27,.12,'#60675f');
  for (let i=0;i<3;i++) box(5.95,2.16+i*.07,1.51,.23,.02,.04,iron);

  // Gutter hoppers, the offset to the vertical downpipe, and its shoe.
  // A surface gutter sits on the lip of each fascia.
  function downpipe(u,v,top,wall,side) {
    box(u,top-.085,v,.205,.17,.18,zinc);
    beam(u,top-.13,v,u,top-.34,wall,.088,.088,zinc);
    art.add('round',...point(u,(top-.34+.17)/2,wall),.048,(top-.34-.17)*scale,.048,zinc);
    for (const h of [.48,1.96]) box(u,h,wall,.115,.04,.115,iron);
    beam(u,.17,wall,u,.07,wall+side*.15,.085,.085,zinc);
  }
  box(length/2,2.96,depth+.12,length+.25,.13,.13,zinc);
  for (const u of [1.4,14.72,length-1.35]) downpipe(u,depth+.12,2.94,edge-.09,1);
  for (const [a,b] of [[0,northBay],[southBay,length]]) {
    box((a+b)/2,2.90,-.035,b-a,.11,.13,zinc);
    const u = a===0 ? .13 : length-.13;
    downpipe(u,-.035,2.89,.70,-1);
    // Recessed board joints beneath the projecting upper balcony roof.
    for (let i=0;i<12;i++) box((a+b)/2,5.537,.04+i*.255,b-a-.08,.009,.012,'#9e9f90');
  }
  // Small recessed lenses beneath the central spectator roof follow its rake.
  for (const fraction of [.19,.50,.81]) {
    const u = northBay+fraction*(southBay-northBay), v = 1.01, y = 3.08+.231*v-.205;
    art.add('disc',...point(u,y,v),.12,.018,.12,iron);
    art.add('disc',...point(u,y-.014,v),.084,.014,.084,'#cdccb8');
  }
}
