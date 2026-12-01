// The cropped EA survey shows a roughly 37 × 28 m maintained turf square.
// Its long edge runs ENE. The match strip across its shorter axis represents a
// summer setup: groundskeepers select a different strip as the season progresses.
export function drawCricketSquare(art, terrain) {
  const angle=-29*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
  function point(u,v,lift) {
    const x=36.5+u*c-v*s, z=329+u*s+v*c;
    return [x,terrain.height(x,z)+lift,z];
  }

  // Small ground quads keep both the close-mown turf and its paint on the DTM.
  function turf(u0,v0,u1,v1,lift,color) {
    const cols=Math.ceil((u1-u0)/4), rows=Math.ceil((v1-v0)/4);
    for(let j=0;j<rows;j++) {
      const a=v0+(v1-v0)*j/rows, b=v0+(v1-v0)*(j+1)/rows;
      for(let i=0;i<cols;i++) {
        const left=u0+(u1-u0)*i/cols, right=u0+(u1-u0)*(i+1)/cols;
        art.surface([point(left,a,lift),point(left,b,lift),point(right,b,lift),point(right,a,lift)],color,'grass');
      }
    }
  }
  turf(-18.5,-14,18.5,14,.13,'#859660');
  turf(-1.525,-12,1.525,12,.15,'#baac76');

  const halfPitch=10.0584; // 22 yards between the two wickets.
  const line=(u0,v0,u1,v1)=>turf(u0,v0,u1,v1,.168,'#f2eee0');
  for(const end of [-1,1]) {
    const bowl=end*halfPitch, pop=end*(halfPitch-1.22);
    line(-1.32,bowl-.025,1.32,bowl+.025);
    line(-1.83,pop-.025,1.83,pop+.025);
    for(const side of [-1,1]) {
      const u=side*1.32, back=pop+end*2.44;
      line(u-.025,Math.min(pop,back),u+.025,Math.max(pop,back));
    }
    const foot=point(0,bowl,.16);
    for(const u of [-.096,0,.096]) {
      const [x,,z]=point(u,bowl,0);
      art.add('round',x,foot[1]+.3556,z,.018,.7112,.018,'#ca9c62');
    }
    for(const u of [-.048,.048]) {
      const [ax,,az]=point(u-.055,bowl,0), [bx,,bz]=point(u+.055,bowl,0);
      art.beam([ax,foot[1]+.718,az],[bx,foot[1]+.718,bz],.019,.019,'#b78a52');
    }
  }
}
