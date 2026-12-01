// The small white pair between the Junior School and St Hilda's. The two houses
// share this OSM polygon. Dimensions and references are in data/cowley-place-houses.md.
export const COWLEY_PLACE_HOUSES_ID = 'w297562925';

const paint = '#eae7df';
const joinery = '#e3e2d9';
const cill = '#c5c1b6';
const iron = '#4f5453';
const slate = '#585d60';

function buildingFrame(art, ring) {
  const [x, z] = ring;
  const dx = ring[6] - x, dz = ring[7] - z;
  const width = Math.hypot(dx, dz), ux = dx / width, uz = dz / width;
  const depth = Math.hypot(ring[2] - x, ring[3] - z);
  const yaw = -Math.atan2(uz, ux);
  const point = (u, v, y) => [x + ux*u + uz*v, y, z + uz*u - ux*v];
  const box = (u, v, y, w, d, h, colour, material) =>
    art.box(...point(u,v,y), w,h,d, colour,[0,yaw,0],material);
  const face = (vertices, colour, material) =>
    art.surface(vertices.map(p => point(...p)),colour,material);

  function elevation(originU, originV, du, dv, length) {
    const turn = yaw + Math.atan2(dv,du);
    const at = (along, height, recess) =>
      point(originU + du*along - dv*recess, originV + dv*along + du*recess, height);
    const block = (along, height, w, h, recess, thickness, colour, material) =>
      art.box(...at(along,height,recess),w,h,thickness,colour,[0,turn,0],material);
    return {at, block, length};
  }
  return {art, box, face, point, width, depth, elevation};
}

// Leave real reveals around each sash. With the glass set behind the wall face,
// the near jamb gradually hides its outer pane when the player walks past.
function renderWall(art, wall, openings, eave, colour) {
  const levels = [...new Set([-.62, eave, ...openings.flatMap(o=>[o.bottom,o.top])])].sort((a,b)=>a-b);
  const face = (a,b,c,d,tint) => art.surface([a,b,c,d], tint);
  for (let i=1; i<levels.length; i++) {
    const low=levels[i-1], high=levels[i], mid=(low+high)/2;
    const cut= openings.filter(o=>o.bottom < mid && o.top > mid).sort((a,b)=>a.s-b.s);
    let left=0;
    for (const {s,w} of [...cut, {s:wall.length,w:0}]) {
      const right=s-w/2;
      if (right>left) face(wall.at(left,low,0),wall.at(right,low,0),wall.at(right,high,0),wall.at(left,high,0),colour);
      left=s+w/2;
    }
  }
  for (const {s,w,bottom,top} of openings) {
    const a=s-w/2, b=s+w/2;
    for (const edge of [a,b]) {
      face(wall.at(edge,bottom,0),wall.at(edge,top,0),wall.at(edge,top,.15),wall.at(edge,bottom,.15),'#aaa79e');
    }
    face(wall.at(a,top,0),wall.at(b,top,0),wall.at(b,top,.15),wall.at(a,top,.15),cill);
  }
}

function sash({block}, {s,w,bottom,top}, tint, netCurtains=false) {
  const y=(bottom+top)/2, h=top-bottom;
  block(s,y,w,h,.15,.04,joinery);
  block(s,y,w-.106,h-.12,.112,.027,tint,'glass');
  // The right-hand house has pale nets. Tinted strips in the same glazing
  // batch retain the sky reflection, with a centre parting and a scalloped hem.
  if (netCurtains) {
    const panelWidth=(w-.18)/2;
    for (const side of [-1,1]) {
      for (let fold=0;fold<5;fold++) {
        const centre=s+side*(.035+panelWidth*(fold+.5)/5);
        const hem=bottom+.13+.036*Math.cos(fold*1.7);
        const head=top-.085;
        const net=['#abb0ab','#938f8c','#bec1b9'][fold%3];
        block(centre,(head+hem)/2,panelWidth/5-.008,head-hem,.095,.007,net,'glass');
      }
    }
  }
  // The photographed street sashes have three panes across. The meeting rail
  // is heavier than the horizontal bars that divide the two sliding leaves.
  for (const direction of [-1,1]) {
    block(s+direction*(w-.10)/6,y,.027,h-.11,.089,.023,joinery);
    block(s,y+direction*(h-.12)/4,w-.10,.025,.089,.023,joinery);
  }
  block(s,y-.018,w-.08,.065,.081,.04,joinery);
  block(s,bottom-.035,w+.17,.085,-.012,.24,cill);
}

function door({block}, {s,w,bottom,top}) {
  const transom=top-.41, doorHeight=transom-bottom;
  const timber='#353d3c';
  block(s,(top+bottom)/2,w,top-bottom,.14,.07,cill);
  block(s,(transom+bottom)/2,w-.11,doorHeight,.092,.05,timber,'timber');
  for (const offset of [-.22,.22]) for (const [y,h] of [[.52,.63],[1.42,.77]]) {
    block(s+offset,bottom+y,.33,h,.058,.032,'#596059','timber');
    block(s+offset,bottom+y,.275,h-.07,.034,.026,timber,'timber');
  }
  block(s,(top+transom)/2,w-.10,top-transom-.08,.088,.030,'#525e62','glass');
  block(s,(top+transom)/2,.031,top-transom-.07,.062,.025,joinery);
  block(s,transom,w,.07,.061,.045,joinery);
  block(s,top+.055,w+.14,.105,-.065,.24,cill);
  block(s,top+.12,w+.23,.043,-.093,.29,paint);
}

function roofRange(m, start, end, back, eave, ridgeHeight) {
  const front=-.13, hip=Math.min(1.68,(end-start)*.39);
  const left=start+.25, right=end-hip, axis=back*.47;
  const a=[start,front,eave], b=[end,front,eave], c=[end,back,eave], d=[start,back,eave];
  const l=[left,axis,ridgeHeight], r=[right,axis,ridgeHeight];
  m.face([a,b,r,l],slate,'slate');
  m.face([b,c,r],'#50565a','slate');
  m.face([c,d,l,r],'#585c59','slate');
  m.face([d,a,l],'#626666','slate');
  m.box((left+right)/2,axis,ridgeHeight+.014,right-left,.13,.075,'#545658');
}

function chimney(m,u,v,width,length,shaftTop,pots) {
  m.box(u,v,(shaftTop+9.3)/2,width,length,shaftTop-9.3,'#865f50','brick');
  m.box(u,v,shaftTop-.17,width+.075,length+.075,.075,'#6a5149','brick');
  m.box(u,v,shaftTop-.056,width+.14,length+.14,.13,'#946a56','brick');
  for (let i=0;i<pots;i++) {
    const pv=v+length*((i+.5)/pots-.5);
    m.art.add('round',...m.point(u,pv,shaftTop+.175),.134,.35,.134,'#986448');
    m.art.add('round',...m.point(u,pv,shaftTop+.348),.157,.075,.157,'#a17354');
    m.art.add('round',...m.point(u,pv,shaftTop+.389),.102,.012,.102,'#403d38');
  }
}

export function drawCowleyPlaceHouses(art, record) {
  const m=buildingFrame(art,record.r[0]);
  const {width,depth}=m, back=6.52, divide=width*.491;
  const front=m.elevation(0,0,1,0,width);
  const left=m.elevation(0,back,0,-1,back), right=m.elevation(width,0,0,1,back);
  const floors=[[.83,3.01],[3.93,5.99],[6.83,8.34]];
  const streetWindows=floors.flatMap(([bottom,top],level)=>
    (level===0?[.744]:[.255,.744]).map(f=>({s:width*f,w:level===2?.98:1.09,bottom,top})));
  const doors=[.197,.432].map(f=>({s:width*f,w:1.02,bottom:-.04,top:2.74}));
  renderWall(art,front,[...streetWindows,...doors],8.83,paint);
  for (const opening of streetWindows) sash(front,opening,opening.s<divide?'#596569':'#787e7d',opening.s>divide);
  for (const opening of doors) door(front,opening);

  // The tall front range and the lower roofs behind it step down on the EA
  // survey. The street photograph fixes the split eaves and chimney silhouettes.
  m.box(width/2,back/2,4.035,width-.38,back-.38,9.10,'#dedbd3');
  for (const wall of [left,right]) {
    const openings=floors.map(([bottom,top])=>({s:back*.53,w:1.01,bottom,top}));
    renderWall(art,wall,openings,8.83,paint);
    for (const opening of openings) sash(wall,opening,'#6b7376');
  }
  m.box(width/2,back-.08,4.08,width,.16,9.50,paint);
  const rearDepth=depth-back;
  m.box(width/2,back+rearDepth/2,1.32,width,rearDepth,3.86,'#d5d0c5');
  m.face([[0,back,3.80],[width,back,3.80],[width,depth+.06,3.28],[0,depth+.06,3.28]],'#666b69','slate');
  for(const x of [0,width]) m.face([[x,back,3.25],[x,depth,3.25],[x,back,3.80]],'#d5d0c5');

  m.box(divide/2,back/2,8.84,divide+.12,back+.12,.15,paint);
  m.box((width+divide)/2,back/2,8.89,width-divide+.12,back+.12,.25,paint);
  m.box(width/2,.045,8.76,width+.13,.18,.14,'#b1afa7');
  m.box(divide/2,-.055,8.875,divide+.12,.18,.12,iron);
  m.box((width+divide)/2,-.055,8.975,width-divide+.12,.18,.12,iron);
  front.block(divide,4.35,.073,8.8,-.10,.083,'#a7aaa6');
  for (const y of [.7,2.92,4.96,6.98,8.6]) front.block(divide,y,.107,.083,-.10,.104,'#898b85');
  roofRange(m,-.10,divide+.025,back+.1,8.91,10.09);
  roofRange(m,divide-.025,width+.10,back+.1,9.01,10.29);
  chimney(m,.41,2.69,.50,1.58,11.22,3);
  chimney(m,divide+.16,2.46,.40,.95,11.13,2);
}
