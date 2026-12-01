// Cowley Place elevation of Blomfield's former School House. Distances along
// the pavement increase from the southern corner. See data/junior-school.md.
import {ShapeUtils, Vector2} from 'three';

const rubble='#cbbda2', ashlar='#c8b99e', limestone='#d8c9a8', drip='#a39780';
const metal='#424540', slate='#656c6c', lead='#83827a';
const bays=[3.15,8.55,14.34];

// Width includes the jambs. The glass sits behind the face of the wall and
// each masonry mullion has a narrow bevel facing the street.
function casements(f,s,bottom,top,width,lights) {
  const h=top-bottom, y=(top+bottom)/2, jamb=.115;
  const clear=(width-(lights+1)*jamb)/lights;
  const left=s-width/2, right=s+width/2;
  for(let i=0;i<=lights;i++) {
    const x=left+jamb/2+i*(clear+jamb);
    f.box(x,y,-.092,jamb,h,.215,ashlar);
    f.box(x,y,.026,jamb*.66,h,.036,limestone);
    if(i===lights)break;
    const mid=x+(clear+jamb)/2;
    f.box(mid,y,-.19,clear+.012,h,.045,'#766c58');
    f.box(mid,y,-.157,clear-.055,h-.073,.02,'#74878a','glass');
    f.box(mid,bottom+h*.67,-.134,clear-.04,.036,.028,'#696858');
    f.box(mid,y,-.134,.015,h-.073,.014,'#8d8a78');
  }
  for(const x of [left,right]) {
    f.face([[x,bottom,0],[x,top,0],[x,top,-.2],[x,bottom,-.2]],ashlar);
  }
  f.box(s,bottom+.024,-.08,width,.048,.19,limestone);
  f.box(s,top-.032,-.08,width,.064,.20,limestone);
  f.box(s,bottom-.047,.041,width+.16,.096,.23,ashlar);
  f.box(s,top+.07,.014,width+.20,.123,.19,limestone);
  f.box(s,top+.15,.045,width+.29,.058,.25,drip);
}

function shelteredPanel(f,s,width,top) {
  // Plain timber within the historic stone surround, viewed from the pavement.
  f.box(s,top/2,-.19,width,top,.09,ashlar,'masonry');
  f.box(s,(top-.23)/2,-.118,.99,top-.23,.065,'#534a41','timber');
  for(const side of [-1,1]) {
    f.box(s+side*(width/2-.075),top/2,-.067,.15,top,.24,limestone);
    f.box(s+side*.72,1.91,-.126,.22,1.33,.06,'#776f5c');
    f.box(s+side*.72,1.91,-.085,.14,1.16,.04,'#59574f');
  }
  f.box(s,top-.10,-.07,width,.20,.24,limestone);
  f.box(s,top+.048,.061,width+.28,.105,.24,drip);
  f.face([[s-width*.55,top+.10,.07],[s+width*.55,top+.10,.07],
    [s+width*.40,top+.32,.07],[s-width*.39,top+.32,.07]],limestone,'masonry');
}

// The lightless rectangle high in each gable is a blind stone panel.
function crossGable(f,s,half,eave,runToRidge) {
  const peak=12.39, left=s-half, right=s+half;
  for(const foot of [left,right]) {
    const finish=[s,peak,-runToRidge(s)];
    f.face([[foot,eave(foot),0],[s,peak,0],finish],slate,'slate');
    f.beam([foot,eave(foot)+.018,.032],[s,peak+.018,.032],.095,ashlar);
    f.beam([foot,eave(foot)+.018,-.04],finish,.075,lead);
  }
  f.beam([s,peak+.032,.026],[s,peak+.032,-runToRidge(s)],.095,lead);
  f.box(s,10.70,.026,.43,.89,.064,ashlar);
  f.box(s,10.71,.063,.26,.66,.026,'#a99b80');
  f.box(s,11.17,.046,.52,.095,.13,drip);
}

function rainwater(f,s,eave) {
  f.box(s,4.23,.087,.084,8.49,.12,metal);
  f.box(s,8.51,.11,.205,.17,.20,metal);
  f.box(s,8.68,.12,.36,.21,.245,metal);
  f.box(s,8.80,.12,.41,.050,.27,'#515450');
  f.beam([s,8.82,.076],[s,eave,.043],.059,metal);
  for(const y of [.48,3.05,5.70,7.96])f.box(s,y,.10,.14,.055,.16,'#66675f');
}

function shaft(f,s,recess,width,depth,bottom,top) {
  const h=top-bottom;
  f.box(s,(top+bottom)/2,recess,width,h,depth,ashlar,'masonry');
  for(const x of [-1,1]) {
    f.box(s+x*width*.31,(top+bottom)/2,recess+depth/2,.052,h-.20,.075,limestone);
  }
  for(const y of [top-.61,top-.19])f.box(s,y,recess,width+.10,.105,depth+.10,drip);
  f.box(s,top-.073,recess,width+.30,.146,depth+.28,ashlar);
  f.box(s,top+.018,recess,width+.32,.04,depth+.29,'#856f55');
}

function chimneyBreast(f,s,w,low,high,projection) {
  const a=s-w/2,b=s+w/2;
  f.face([[a,low,projection],[b,low,projection],[b,high,projection],[a,high,projection]],rubble,'rubble');
  for(const x of [a,b])f.face([[x,low,-.02],[x,high,-.02],[x,high,projection],[x,low,projection]],rubble,'rubble');
}

export function drawJuniorSchoolStreet(front,end,wing,length,runToRidge) {
  const eave=s=>12.39-1.07*runToRidge(s);
  // Rows were scaled from the street photograph using the mapped wall and
  // the surveyed gable height. The north ground bay has a separate single light.
  const openings=[
    [2.22,1.66,2.62,.77,1], [4.39,-.035,2.87,2.14,0],
    [8.53,1.42,3.03,3.05,4], [14.34,1.44,3.02,2.18,3], [17.08,1.44,3.00,.77,1],
  ];
  for(const s of bays) {
    openings.push([s,4.64,6.28,2.73,4], [s,7.88,9.41,2.72,4]);
  }
  // Carry solid masonry past the top of the attic lights where the gables
  // rise out of the eaves. Holes are cut once into this continuous wall.
  const halfWidths=[2.52,2.58,2.53];
  const outline=[[0,-.65],[length,-.65],[length,eave(length)]];
  for(let i=bays.length-1;i>=0;i--) {
    const s=bays[i], half=halfWidths[i];
    outline.push([s+half,eave(s+half)],[s,12.39],[s-half,eave(s-half)]);
  }
  outline.push([0,eave(0)]);
  const holes=openings.map(([s,low,high,w])=>[[s-w/2,low],[s+w/2,low],[s+w/2,high],[s-w/2,high]]);
  const vec=ring=>ring.map(([x,y])=>new Vector2(x,y));
  const vertices=outline.concat(...holes);
  for(const tri of ShapeUtils.triangulateShape(vec(outline),holes.map(vec))) {
    front.face(tri.map(i=>[...vertices[i],0]),rubble,'rubble');
  }
  for(const [s,low,high,w,lights] of openings) {
    if(lights)casements(front,s,low,high,w,lights);
    else shelteredPanel(front,s,w,high);
  }
  for(let i=0;i<bays.length;i++)crossGable(front,bays[i],halfWidths[i],eave,runToRidge);

  // The upper sill course is continuous. The lower string course stops at
  // each first-floor window; its shadow is prominent in the oblique photograph.
  front.box(length/2,7.79,.045,length,.12,.19,drip);
  let begin=0;
  for(const s of bays) {
    const finish=s-1.53;
    front.box((begin+finish)/2,5.01,.037,finish-begin,.085,.17,ashlar);
    begin=s+1.53;
  }
  front.box((begin+length)/2,5.01,.037,length-begin,.085,.17,ashlar);
  for(const [a,b] of [[0,3.22],[5.56,length]])front.box((a+b)/2,.62,.037,b-a,.105,.15,ashlar);
  for(const s of [5.94,11.44,length-.12])rainwater(front,s,eave(s));
  // Alternating dressed quoins are visible where the gabled wall turns back.
  for(let i=0;i<19;i++) {
    const w=i%2?.32:.48, y=.32+.48*i;
    front.box(length-w/2,y,.014,w,.46,.045,i%3===0?limestone:ashlar);
    end.box(w/2,y,.014,w,.46,.045,ashlar);
  }

  // Two groups of paired windows on the end return, below the chimney.
  // The unperforated return wall supports the shallow stone and glass relief.
  for(const [s,y,w,n] of [[3.38,5.68,1.44,2],[5.65,5.68,.83,1],[5.67,8.76,.77,1]]) {
    end.box(s,y,.035,w+.22,1.72,.14,ashlar);
    end.box(s,y,.116,w,1.54,.06,'#71868a','glass');
    if(n===2)end.box(s,y,.155,.10,1.56,.08,limestone);
    end.box(s,y+.23,.155,w,.04,.035,'#68675d');
    end.box(s,y+.91,.065,w+.32,.11,.24,drip);
  }
  for(const y of [5.01,7.79])end.box(3.36,y,.036,6.72,.10,.17,ashlar);
  shaft(end,runToRidge(length),-.31,.95,.73,12.02,15.14);

  // Engaged chimney breast on the set-back wing. Its twin flues and weathered
  // stone shoulders are silhouetted beyond the tall end stack from Cowley Place.
  const s=6.72;
  chimneyBreast(wing,s,1.94,-.26,8.14,.34);
  wing.face([[s-.97,8.14,.34],[s+.97,8.14,.34],[s+.68,8.38,.34],[s-.68,8.38,.34]],ashlar);
  chimneyBreast(wing,s,1.30,8.32,11.36,.32);
  wing.box(s,11.34,.08,1.54,.17,.73,drip);
  shaft(wing,s,.02,1.11,.55,11.36,14.40);
}
