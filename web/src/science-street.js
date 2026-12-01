// Oxford City Council's existing Iffley Road photograph and elevation, plates 12 and 29.
import {ShapeUtils,Vector2} from 'three';

// The two-storey range is set back behind the low laboratory roof, beside Big School.
export function drawScienceSetback(art, edge, scale, top) {
  const brick='#aa927b', reveal='#806a59', joint='#444545';
  const red='#a04b49', charcoal='#455062', pale='#c6c1af';
  const glass=['#627d8a','#536a74','#788e96'];
  const p=(u,y,out=0)=>edge.point(u,y*scale,out);
  const face=(points,colour,material)=>art.surface(points.map(q=>p(...q)),colour,material);
  const panel=(a,b,lo,hi,out,colour,material)=>face([[a,lo,out],[b,lo,out],[b,hi,out],[a,hi,out]],colour,material);
  const bayWidth=(edge.length-9.12-.32)/2;
  const bays=[9.12,9.12+bayWidth+.32];

  // The north end is a long buff-brick panel. Two framed bays fill the
  // remaining end, divided by a pale post visible above the single-storey roof.
  panel(0,bays[0],0,top,0,brick,'brick');
  panel(bays[0]+bayWidth,bays[1],0,top,0,pale,'masonry');
  for(const [bay,a] of bays.entries()) {
    const b=a+bayWidth, head=top-.16, sill=.84, inset=-.14;
    panel(a,b,0,sill,0,brick,'brick');
    panel(a,b,head,top,0,brick,'brick');
    for(const side of [a,b]) face([[side,sill,0],[side,head,0],[side,head,inset],[side,sill,inset]],reveal,'brick');
    face([[a,head,0],[b,head,0],[b,head,inset],[a,head,inset]],reveal);
    face([[a,sill,.055],[a,sill+.055,inset],[b,sill+.055,inset],[b,sill,.055]],pale);
    panel(a,b,sill,head,inset,joint);
    const rows=[sill,1.38,2.63,3.12,4.27,5.32,head];
    for(let row=0;row<rows.length-1;row++) {
      for(let col=0;col<3;col++) {
        const left=a+bayWidth*col/3+.025, right=a+bayWidth*(col+1)/3-.025;
        const glazed=row===1 || row===2 || (row>3 && bay===0);
        const colour=glazed?glass[(row+col)%3]:(row+col)%2?red:charcoal;
        panel(left,right,rows[row]+.027,rows[row+1]-.026,inset+.014,colour,glazed?'glass':'plain');
      }
    }
    panel(a,b,3.10,3.20,-.045,'#6d665c');
  }
  art.beam(p(0,top,.035),p(edge.length,top,.035),.125,.155,'#454747');
}

function clip(face,distance) {
  const result=[];
  for(let i=0;i<face.length;i++) {
    const a=face[i],b=face[(i+1)%face.length],da=distance(a),db=distance(b);
    if(da>=0)result.push(a);
    if(da*db<0) {
      const t=da/(da-db);
      result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
  }
  return result;
}

function casement(art, point, width, depth) {
  const pane=(w,d,lift,colour,mat)=>art.surface([
    point(-w/2,-d/2,lift),point(-w/2,d/2,lift),point(w/2,d/2,lift),point(w/2,-d/2,lift),
  ],colour,mat);
  pane(width+.09,depth+.10,.032,'#687175');
  pane(width,depth,.115,'#394346');
  pane(width-.12,depth-.13,.123,'#708792','glass');
  for(const side of [-width/2,width/2]) {
    art.surface([point(side,-depth/2,.115),point(side,depth/2,.115),
      point(side,depth/2,.03),point(side,-depth/2,.03)],'#586066');
  }
  art.surface([point(-width/2,-depth/2,.115),point(width/2,-depth/2,.115),
    point(width/2,-depth/2,.03),point(-width/2,-depth/2,.03)],'#4b5557');
}

// The 2020 returns rise from the Iffley and Big School eaves to the same
// nearly level top. The north hip carries the paired lights seen in plate 12.
export function drawNorthLabRoof(art,at,outline,base) {
  const road=([,v])=>3.26+v*(5.57-3.26)/3.4;
  const end=([u])=>3.26+.65*u;
  const top=([,v])=>5.57+(v-3.4)*.04/10.6;
  const planes=[road,end,top];
  const triangles=ShapeUtils.triangulateShape(outline.map(p=>new Vector2(...p)),[]);
  for(const level of planes) {
    for(const triangle of triangles) {
      let face=triangle.map(i=>outline[i]);
      for(const other of planes)if(other!==level)face=clip(face,p=>other(p)-level(p));
      if(face.length>=3)art.surface(face.map(p=>at(p,level(p))),'#70797c');
    }
  }
  // Split each outside wall at the same folds as the roof.
  for(let i=0;i<outline.length;i++) {
    const a=outline[i],b=outline[(i+1)%outline.length],cuts=[0,1];
    for(let j=0;j<planes.length;j++)for(let k=0;k<j;k++) {
      const d=planes[j](a)-planes[k](a),e=planes[j](b)-planes[k](b);
      if(d*e<0)cuts.push(d/(d-e));
    }
    cuts.sort((p,q)=>p-q);
    const point=t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
    const height=p=>Math.min(road(p),end(p),top(p));
    for(let j=1;j<cuts.length;j++) {
      const first=point(cuts[j-1]),last=point(cuts[j]);
      art.surface([at(first,base),at(last,base),at(last,height(last)),at(first,height(first))],'#af9070','masonry');
    }
  }
  // Two courses of individual casements on the road slope. Openings
  // obscured by the tree canopy use the spacing of the clearly visible groups.
  for(const [start,count] of [[3.5,3],[7.05,3],[10.88,3],[14.84,3],[18.55,3],[22.30,2]]) {
    for(let i=0;i<count;i++) {
      for(const [v,depth] of [[1.36,.91],[2.60,.69]]) {
        const u=start+i*1.11;
        casement(art,(s,t,lift)=>at([u+s,v+t],road([u+s,v+t])+lift),.80,depth);
      }
    }
  }
  for(const v of [3.45,4.57,5.92,7.04]) {
    casement(art,(s,t,lift)=>at([1.75+t,v+s],end([1.75+t,v+s])+lift),.93,1.31);
  }
}
