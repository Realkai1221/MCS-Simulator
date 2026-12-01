# Magdalen College School Simulator

Explore a hand-built, outdoor interpretation of Magdalen College School in Oxford. Start on School Field, cross the arched White Bridges, look up at the clock on School House, or take a bike along the Cherwell. The game runs in a WebGL 2 browser on desktop or mobile.

![School House and the White Bridges, rendered by the simulator](web/assets/campus-view.jpg)

## Play locally

Use Node.js 22.15 or later. The simulator includes its browser dependencies and fonts.

```sh
node server/local.mjs
```

Open [the local simulator](http://127.0.0.1:8784). Choose **Enter campus** for solo play or **Multiplayer** for the shared campus. Open two tabs and join multiplayer in both to see the avatars together. Each tab receives its own temporary session. To play across devices on your local network, start the server with `HOST=0.0.0.0 node server/local.mjs` and open the host computer’s LAN address on each device. Use the `PORT` environment variable to change port 8784.

## Explore

- **Field guide.** Seven stops cover School House, the White Bridges, School Field, the pavilion, the Cherwell, Big School and the view of Magdalen College’s Great Tower. The guide and minimap use the same paths, footprints and bridge coordinates as the 3D scene. Approaching a stop records a discovery. Choose **Visit landmark** for fast travel.
- **Landmark run.** Ride or walk through three flags in sequence. The game records your best time on this device. Fast travel ends the current run.
- **Character and lighting.** Choose one of six outfits, including a burgundy blazer and cricket whites. Switch between morning, afternoon and golden hour. Discoveries, outfit, lighting and personal best are saved locally.
- **Shared campus.** Up to 32 explorers can see each other walk, jump and cycle. Other players appear under system-assigned bird names. The multiplayer protocol carries a bounded pose and an outfit number. There is no chat or free-text input.
- **Photos.** Save a PNG of the current camera view with the game interface hidden.

| Action | Desktop |
| --- | --- |
| Walk or sprint | WASD or arrow keys, hold Shift to sprint |
| Look or zoom | Drag the scene, or turn with Q and E. Scroll to zoom |
| Change camera | V toggles first and third person |
| Jump or toggle bike | Space to jump, B for the bike |
| Field guide and fast travel | M or select the minimap |
| Start or end a landmark run | R |
| Save a photo | P |
| Light, multiplayer and other settings | Esc or the menu button |

On a touchscreen, steer with the left joystick and drag the view with a second finger. Jump, Bike and Sprint are on the right. The field guide and menu give access to fast travel, runs, lighting and photos.

## How the Stanford template works

Matthew Yu’s Stanford simulator builds a browser world in layers. Its offline tools process OpenStreetMap footprints and USGS LiDAR into data packs for terrain, buildings and vegetation. Hand-built geometry gives landmarks their recognisable silhouettes. The Three.js client adds the articulated student, bicycle, camera, minimap and lighting. A Cloudflare room exchanges player movement independently of the world geometry, so every visitor renders the campus locally. [Original post](https://x.com/matthewyuart/status/2127459644188819528) · [Stanford simulator](https://stanfordsimulator.com/) · [Creator’s implementation notes and source](https://github.com/matthewyuart/stanford-simulator#readme)

The Oxford version follows that design, starting with the flyover, character selection and a walkable world. The avatar, bicycle, camera and input were adapted from [Imperial Simulator](https://github.com/Realkai1221/ImperialCampus). The architecture, trees, river, lighting and field guide were built for Oxford. The layout is an artistic reconstruction with approximate distances and building dimensions.

| Implementation | Where to look |
| --- | --- |
| Landmark positions, routes and descriptive text | `web/src/world-data.js` |
| Buildings, windows, clock cupola and Oxford skyline | `web/src/world-buildings.js` |
| World geometry, collision and bridge elevations | `web/src/world.js`, `web/src/world-art.js` |
| Daylight, sky, clouds and swifts | `web/src/atmosphere.js` |
| Character, camera, input and bike | `web/src/player.js`, `web/src/input.js`, `web/src/outfits.js` |
| Field guide, minimap and timed run | `web/src/guide.js`, `web/src/run.js` |
| Menus, main loop, photo capture and remote avatars | `web/src/main.js`, `web/src/peers.js` |
| Room protocol and hosting | `web/src/network.js`, `server/room.mjs`, `server/worker.mjs` |

The renderer draws repeated parts in batches. Both clients carry the same seeded landscape and communicate through the same-origin `/api/presence` endpoint. A moving client exchanges updates up to five times per second. The client interpolates remote poses between updates. A missing heartbeat expires the session after 20 seconds.

## Test and host

```sh
node --test tests/*.test.mjs
```

The included Cloudflare Workers configuration serves `web/` and the multiplayer API together. From a Cloudflare-authenticated environment, run `npx wrangler deploy`. Wrangler creates the `CampusRoom` Durable Object using the migration in `wrangler.jsonc`. Local development uses the in-memory room with the same protocol. A static web host can serve solo play from `web/`. Multiplayer requires the API.

For an optional Sites deployment, supply the project’s own `.openai/hosting.json` locally with its `project_id`, `"d1": "DB"` and `"r2": null`. Its self-contained Worker uses the checked-in SQLite migration in `drizzle/`. Build and verify the Worker with the following commands.

```sh
node scripts/build-sites.mjs
node scripts/check-sites.mjs
```

## Oxford references and credits

- The school’s history describes the foundation and the construction of School House. Historic England records the coursed stone, mullioned windows, gables and clock cupola. [School history](https://www.mcsoxford.org/about-us/our-history/mcs-history/) · [Historic England listing](https://historicengland.org.uk/listing/the-list/list-entry/1369343)
- The school documents its White Bridges and the cricket square on School Field. Oxford City Council describes the six-sided form of Big School. [School newsletter](https://www.mcsoxford.org/wp-content/uploads/2019/08/MCS-News-WEB.pdf#page=6) · [Cricket at MCS](https://www.mcsoxford.org/mcs-recognised-as-top-100-cricketing-school/) · [Oxford City Council report](https://mycouncil.oxford.gov.uk/documents/s87805/Magdalen%20College%20School%2025.02092.FUL%20-%20Committee%20Report.pdf)
- Three.js is distributed under the [MIT licence](web/vendor/THREE-LICENSE.txt). DM Sans and Gloock are distributed under the SIL Open Font License. [DM Sans licence](web/assets/dm-sans-license.txt) · [Gloock licence](web/assets/gloock-license.txt)

An independent campus simulation.
