// Eyes and targets in the title view use height above local terrain. Walking
// arrivals use the normal camera rig and remain connected to the public paths.
export const streetPlaces=[
  {
    id:'iffley-road-walk',name:'Iffley Road Walk',footprint:'w130878465',
    description:'Follow Iffley Road south from The Plain, past Big School and the bus stop towards the Music School and Milham Ford.',
    arrival:'From The Plain, follow the pavement beside Big School towards the Music School.',
    x:43.3,z:18.8,yaw:-2.645,pitch:.025,
    eye:[43.3,2.0,18.8],target:[57.5,2.6,43.5],arc:.027,
  },
  {
    id:'music-school',name:'Music School',footprint:'w940696211',
    description:'The low school roofs and the tree canopy mark the Milham Ford end of the Iffley Road walk.',
    arrival:'Look across Iffley Road towards the Music School and the trees beside Milham Ford.',
    x:129.8,z:149.3,yaw:1.71,pitch:-.045,
    eye:[131.6,2.0,150.0],target:[104.5,3.1,153.6],arc:.025,
  },
  {
    id:'cape-of-good-hope',name:'Cape of Good Hope',footprint:'w130877942',
    description:'The corner pub marks the fork between Iffley Road and Cowley Road. Look up from the gold fascia to the timbered gable and the pierced brick chimney.',
    x:60.4,z:17.5,yaw:-2.668391,pitch:-.22,
    eye:[45,6.5,12],target:[68.4,5.1,32],arc:.12,
  },
  {
    id:'cowley-road',name:'Cowley Road cottages',footprint:'w1328788559',
    description:'Follow the red-brick cottages into the taller three-storey row. Farther east, red window dressings and chimney stacks pick out the yellow-brick houses.',
    x:133.247,z:53.246,yaw:1.5592,pitch:.18,
    eye:[126,10.3,48.9],target:[98.5,4.6,46.2],arc:.065,
  },
  {
    id:'cowley-cottages',name:'Cowley Road stone cottages',footprint:'w307739363',
    description:'Two stone cottages sit behind a low wall and iron railings. From the pavement, look for the dormers, end chimneys and lower wing.',
    x:175.12,z:77.37,yaw:-.064,pitch:-.085,
    eye:[173,3.2,87.2],target:[174.8,4.1,71.2],arc:.055,
  },
  {
    id:'iffley-terrace',name:'North Iffley terrace',footprint:'w1017858446',
    description:'Eight former townhouses face the school across Iffley Road. From the pavement, trace the changes in the roofs and the projecting bays.',
    x:81.5,z:89.1,yaw:-.502843,pitch:-.15,
    eye:[61,15,93],target:[88.5,5.7,77.2],arc:.10,
  },
  {
    id:'danby-gate',name:'Danby Gateway',footprint:'w112185735',
    description:'Follow the approach from the High Street railings to the carved stone arch at the Botanic Garden.',
    x:-163,z:-167,yaw:2.65164,pitch:-.21,
    eye:[-155.8,2.65,-180.7],target:[-169.6,2.8,-154.6],arc:.06,
  },
];
