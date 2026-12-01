// Walters & Cohen, 21/03158/FUL, roof sheets 2109-PR-1023/1033 and southwest
// elevation 2109-PR-1304. The link crosses the split between two OSM ways.
// Positions are in the principal Peagram building's (u, v) frame. Its six
// rooflights register the plans; the rooflight and cladding tint are stylised.
// https://docs.planning.org.uk/20211122/8/R2M6TCMFIRD00/y5q9q6c4iowgc96d.pdf
// https://docs.planning.org.uk/20211122/8/R2M6TCMFIRD00/bisq8wsy2pogajyg.pdf
const start=35.45, end=start+8.35, shoulder=start+3.75;
const front=24.72, rear=14.06, inset=18.29;
const glazingTop=3.34, parapet=11.23;
const outline=[[start,front],[end,front],[end,rear],
  [shoulder,rear],[shoulder,inset],[start,inset]];

export function peagramLinkGroundRing(plan) {
  return outline.map(([u,v])=>plan(u,v));
}

export function drawPeagramLink(art,point,angle) {
  const wood='#997f64', endGrain='#715f51', frame='#484f4f', glass='#798e93';
  function box(u,y,v,width,height,depth,tint,material='plain') {
    art.box(...point(u,y,v),width,height,depth,tint,[0,angle,0],material);
  }
  function face(corners,tint,material='plain') {
    art.surface(corners.map(p=>point(...p)),tint,material);
  }
  function roofRect(u0,v0,u1,v1,height,tint,mat) {
    face([[u0,height,v0],[u0,height,v1],[u1,height,v1],[u1,height,v0]],tint,mat);
  }
  function frontPane(u0,u1,y0,y1,v,tint,material) {
    face([[u0,y0,v],[u1,y0,v],[u1,y1,v],[u0,y1,v]],tint,material);
  }

  // Flat L-shaped roof and exposed returns; the adjacent lower sports range
  // continues beyond the shoulder under its own roof.
  roofRect(start,inset,end,front,parapet,'#777b78');
  roofRect(shoulder,rear,end,inset,parapet,'#777b78');
  for(let i=1;i<outline.length;i++) {
    const [u,v]=outline[i],[u1,v1]=outline[(i+1)%outline.length];
    face([[u,-.60,v],[u1,-.60,v1],[u1,parapet,v1],[u,parapet,v]],wood,'timber');
  }

  // Glazed ground floor; above it a continuous band and three upright
  // second-floor lights sit within the boarded face of the timber box.
  frontPane(start,end,-.6,glazingTop,front-.04,glass,'glass');
  for(let i=0;i<=7;i++) box(start+(end-start)*i/7,glazingTop/2,front-.01,
    .054,glazingTop,.062,frame);
  frontPane(start,end,glazingTop,parapet,front-.095,endGrain,'timber');
  const midLeft=start+1.87, midRight=start+6.60, midSill=4.02, midHead=6.96;
  const upperLights=[start+2.36,start+4.76,start+7.13];
  frontPane(midLeft,midRight,midSill,midHead,front-.067,glass,'glass');
  for(let i=0;i<=4;i++) box(midLeft+(midRight-midLeft)*i/4,(midSill+midHead)/2,front-.027,
    .048,midHead-midSill,.065,frame);
  for(const u of upperLights) frontPane(u-.585,u+.585,7.68,10.45,front-.067,glass,'glass');

  // Relief and daylight gaps between battens are legible at an oblique angle.
  // Broad glass regions are real openings in the batten layer.
  const count=72, pitch=(end-start)/count;
  const shades=[wood,'#a28a70','#92806b','#a18a72'];
  function batten(u,y0,y1,idx,width) {
    if(y1<=y0) return;
    box(u,(y0+y1)/2,front,width,y1-y0,.083,shades[idx%shades.length],'timber');
  }
  for(let i=0;i<count;i++) {
    const u=start+pitch*(i+.5);
    const inBand=u>midLeft && u<midRight;
    const inVent=u>start+.65 && u<end-.57 && !inBand;
    const inLight=upperLights.some(x=>Math.abs(u-x)<.60);
    const width=inVent ? pitch*.64 : pitch*.87;
    batten(u,glazingTop,midSill,i,pitch*.87);
    if(!inBand) batten(u,midSill,midHead,i,width);
    batten(u,midHead,inLight ? 7.68 : parapet,i,pitch*.87);
    if(inLight) batten(u,10.45,parapet,i,pitch*.87);
  }
  box((start+end)/2,parapet+.018,front,(end-start)+.04,.07,.14,'#575854');

  // Sheet 1033 specifies a 5.39 x 2.145 m pop-up, set back 3.52 m
  // from the southwest edge. The glazing is a low rectangular roof lantern.
  const lightU=start+1.70+5.39/2, lightV=front-3.52-2.145/2;
  box(lightU,parapet+.22,lightV,5.39,.44,2.145,frame);
  const lightTop=parapet+.452;
  roofRect(lightU-2.64,lightV-1.015,lightU+2.64,lightV+1.015,lightTop,'#99a9a9','glass');
  box(lightU-.80,lightTop+.012,lightV,.047,.039,2.13,frame);
  box(lightU+.80,lightTop+.012,lightV,.047,.039,2.13,frame);
}
