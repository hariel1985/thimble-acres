# Thimble Acres

**[Play it in your browser](https://tanya.1crt.top/?lang=en)** · [Magyarul: Tenyérnyi Tanya](https://tanya.1crt.top/?lang=hu)

A whole farm that fits on your table. Thimble Acres is a small 3D farm management game built with Three.js: plow fields, sow and harvest, keep animals, build roads, craft goods, get to know the neighbors, and get everything in before the storm. No install, no account, no build step.

![The farm as a wooden-plinth diorama](docs/diorama.jpg)

| Market | Harvest | Winter |
| --- | --- | --- |
| ![Market panel](docs/market.jpg) | ![Harvest at sunset](docs/harvest.jpg) | ![Winter in the snow](docs/winter.jpg) |

## What's in it

**Farming**

- Crops with their own seasons, water needs and prices, crop rotation, soil quality and manure
- Weather with a four-day forecast, irrigation, frost, hail and storm damage
- Running costs that matter: upkeep, fuel, machines that wear out and break down
- Roads you build yourself. Off the road, vehicles crawl
- Buildings that take days to finish, workshops for flour, bread, cheese and more
- A market that reacts to what you sell, customer orders, loans and insurance
- Three difficulty levels, each with its own starting money and starting buildings

**A living place**

- A story in chapters with letters from Grandpa, and new land pieces to unlock: a vineyard, a forest and a fish pond
- Walk around on foot: pet the dog, collect eggs, water the field, fish, or drive the tractor and the combine yourself
- Four neighbors with requests and friendship perks, a village fair every autumn, and a fox to look out for
- Sparrows, butterflies, fireflies and different music for every season

**Replay and sharing**

- Five landscapes with generated maps. The same map code always gives the same farm
- A daily challenge with the same map, weather and prices for everyone, and a result you can share
- An invitation link that lets friends walk around your farm. The whole farm is in the link, nothing is uploaded
- Photo mode with lens, blur, time of day and mood

**Comfort**

- Four cameras: free, machine-follow, cinematic and walk
- Mouse, keyboard and touch controls, with guided first steps
- English and Hungarian, switchable on the title screen or in the settings
- Automatic graphics quality that adapts when the computer is busy

The game saves itself in your browser. A save code in the settings moves a farm to another device.

## Run it locally

You need Node.js for the tests and Python 3 for the local server. The game itself loads Three.js and its fonts from public CDNs, so it needs an internet connection.

```bash
npm start      # http://localhost:5180
npm test       # language parity, game rules, maps, shared links, music and simulated farms
```

## Code layout

| File | What it does |
| --- | --- |
| `js/sim.js`, `js/data.js`, `js/fleet.js`, `js/map.js` | The simulation and the map generator. Knows nothing about rendering and runs in Node |
| `js/share.js` | Invitation links, daily challenge, and strict checking of saves that come from outside |
| `js/world.js`, `js/plots.js`, `js/models.js`, `js/kit.js`, `js/life.js`, `js/folk.js`, `js/wild.js`, `js/fx.js` | Terrain, buildings, crops, people, animals and effects, all generated in code |
| `js/makett/` | The handmade miniature look: crafted surfaces, leaf-by-leaf trees, crops that grow in the shader, sculpted figures and animals, grass, soil and field signs, plus the level-of-detail system that keeps it fast |
| `js/camera.js`, `js/post.js`, `js/photo.js`, `js/thumbs.js` | Cameras, ambient occlusion, depth of field, photo mode, icons |
| `js/audio.js`, `js/music.js` | Synthesized sound and seasonal music |
| `js/ui.js`, `js/guide.js`, `js/minimap.js`, `js/main.js` | Interface, first steps and game loop |
| `js/i18n.js`, `js/lang/` | Language selection and texts |

Identifiers and comments in the code are in Hungarian.

To add a language, copy `js/lang/en.js`, translate it, and register it in `js/i18n.js` and on the title screen in `index.html`.

## Magyarul

A Tenyérnyi Tanya egy böngészőben futó 3D farmjáték: szánts, vess, arass, építs utat, tarts állatokat, segíts a szomszédoknak, és adj el mindent jó áron. Minden új játék más térképen indulhat, van napi kihívás, és linkkel meghívhatod a barátaidat a tanyádra. Telepítés és regisztráció nélkül játszható itt: <https://tanya.1crt.top/?lang=hu>. A nyelv a címlapon és a beállításokban váltható.

## License

[MIT](LICENSE). Three.js (MIT) and the Paytone One and Nunito Sans fonts (SIL OFL) are loaded from their CDNs and are not part of this repository.
