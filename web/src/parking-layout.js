// Entrance quad, registered to the Colin Sanders and Richard Record façades.
// Parking-row ends and widths come from the 2025 transport statement, Appendix A.
// https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/n371q34a42u6wi84.pdf#page=32
export const schoolParkingId = 'w191317937';
export const recordBayBack = [[18.89,151.73],[-1.82,163.53]];

// Each row runs between the back corners. The last vector points into the aisle.
const rows = [
  {back:[21,118.13], end:[22.8,147.84], depth:[-4.7,.06], count:12, transferAfter:9, transferWidth:1.1},
  {back:[.87,117.56], end:[-.83,136.94], depth:[6.29,.57], count:7},
  {back:recordBayBack[0], end:recordBayBack[1], depth:[-2.08,-3.67], count:10},
  {back:[.78,137.94], end:[-9.73,143.53], depth:[1.99,3.63], count:5},
  {back:[-16.06,161.48], end:[-11.51,169.83], depth:[3.76,-2.05], count:4},
];

export const parkingVerge = [
  [.31,114.36],[-1.7,138.29],[-10.18,142.87],[-8.01,146.97],[-8.99,147.61],
  [-11.6,146.9],[-12.92,144.6],[-10.49,141.44],[-5.53,135.73],[-3.61,114.48],
];

// The OSM parking polygon stops short of the southern bays and the street.
// This additional paved apron follows the building fronts back to Cowley Place.
export const parkingApron = [
  [.31,114.36],[2.2,114.1],[20.4,115.6],[22.8,117.9],[25,143.6],
  [30.9,147.1],[-.7,164.5],[6.6,178.1],[-5.1,183.6],[-23.7,150.2],
  [-22,149.4],[-14.2,144.5],[-11.6,146.9],[-8.99,147.61],[-8.01,146.97],
  [-10.18,142.87],[-1.7,138.29],
];

const layout = {lines:[], accessibleAisle:null, spaces:[]};
for (const row of rows) {
  const dx=row.end[0]-row.back[0], dz=row.end[1]-row.back[1], length=Math.hypot(dx,dz);
  const point=(along,deep)=>[row.back[0]+dx*along/length+row.depth[0]*deep,
    row.back[1]+dz*along/length+row.depth[1]*deep];
  const gap=row.transferWidth ?? 0, width=(length-gap)/row.count, spaces=[];
  let along=0;
  layout.lines.push([point(0,0),point(0,1)]);
  for (let i=0;i<row.count;i++) {
    if (i===row.transferAfter) {
      layout.accessibleAisle=[point(along,0),point(along+gap,0),point(along+gap,1),point(along,1)];
      along+=gap;
      layout.lines.push([point(along,0),point(along,1)]);
    }
    const [x,z]=point(along+width/2,.51);
    spaces.push({x,z,yaw:Math.atan2(-row.depth[0],-row.depth[1])});
    along+=width;
    layout.lines.push([point(along,0),point(along,1)]);
  }
  layout.spaces.push(spaces);
}
export const parkingLayout=layout;

// Representative occupancy; lines and transfer space stay visible in the other bays.
export const parkedVehicles = [
  {...layout.spaces[0][1],type:'car',color:'#526c7a'},
  {...layout.spaces[2][3],type:'car',color:'#904c43'},
  {...layout.spaces[1][4],type:'minibus',color:'#e4e2d9'},
  {...layout.spaces[4][1],type:'car',color:'#5b6469'},
];
