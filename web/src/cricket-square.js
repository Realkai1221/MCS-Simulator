// The cropped EA survey shows a roughly 37 × 28 m maintained turf square.
// Its long edge runs ENE. The match strip across its shorter axis represents a
// summer setup: groundskeepers select a different strip as the season progresses.
export function drawCricketSquare(art, terrain) {
  const angle=-29*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
  function point(u,v,lift) {
    const x=36.5+u*c-v*s, z=329+u*s+v*c;
    return [x,terrain.height(x,z)+lift,z];
  }

  // The playing turf shader supplies the rolled strip. The crease paint and
  // stumps follow the same terrain datum at both ends of the 22-yard pitch.
  const halfPitch=10.0584;
  const line=(u0,v0,u1,v1)=>art.surface([
    point(u0,v0,.046),point(u0,v1,.046),point(u1,v1,.046),point(u1,v0,.046)
  ],'#f2eee0','grass');
  for(const end of [-1,1]) {
    const bowl=end*halfPitch, pop=end*(halfPitch-1.22);
    line(-1.32,bowl-.025,1.32,bowl+.025);
    line(-1.83,pop-.025,1.83,pop+.025);
    for(const side of [-1,1]) {
      const u=side*1.32, back=pop+end*2.44;
      line(u-.025,Math.min(pop,back),u+.025,Math.max(pop,back));
    }
    const foot=point(0,bowl,.027);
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
