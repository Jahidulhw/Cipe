# Standing character

Cipe uses [MakeHuman Community](https://www.makehumancommunity.org/) assets released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

* MPFB data supplies the hm08 base, clothing helper, morph targets and the full Default skeleton and weights.
* The MakeHuman system assets supply the young_caucasian_male and young_caucasian_male2 skin maps, high-poly eyes and brown eye map.

The source packs stay in the local build cache. The reference photos guide proportions and appearance only.

# Room materials

The following surface maps are included locally under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Surface | Source | Files in public/materials |
| --- | --- | --- |
| Parquet | [Wood Floor 054](https://ambientcg.com/view?id=WoodFloor054) by ambientCG | parquet-Color, parquet-NormalGL and parquet-Roughness, 2K |
| Painted walls and trim | [White Plaster 02](https://polyhaven.com/a/white_plaster_02) by Rob Tuytel, Poly Haven | plaster-Diffuse and plaster-nor_gl, 1K |
| Curtains | [Rough Linen](https://polyhaven.com/a/rough_linen) from Poly Haven | linen-Diffuse and linen-nor_gl, 1K |
| Dresser and desk | [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) from Poly Haven | walnut, 1K |

The room geometry is generated in Three.js. The lighting maps in `public/light` were rendered from that geometry with Blender Cycles.

## Updating baked lighting

After changing the shell dimensions, trim, door or curtain geometry, run the following from the project root to regenerate the lighting. The normal dev server and production build use the supplied maps directly.

```powershell
node tools/export-room.mjs
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 --python tools/bake.py
```

### Shelf lighting

The shelf models and textures are generated locally in Three.js. The Pikachu and Mario plushies, Minecraft Steve figure and redstone ore block follow the supplied shelf photos. The *Death Note* and *Chainsaw Man* spines use custom lettering and illustrations. The shelf includes no downloaded models or photo textures.

The game loads the precomputed ambient visibility in `public/light/shelf.bin`. After changing the shelf geometry or placement of its contents, regenerate the file from the project root with Blender and Node on your path.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/bake-shelf.py
```

### Desk lighting

The desk, electronics, food, toys, screen artwork and labels are original Three.js geometry and procedural artwork. The wood uses the walnut map credited above. Room photographs are used only as visual references.

After changing the desk geometry or arranging its contents, regenerate the contact shadows in `public/light/desk.bin` from the project root. The desk test checks the geometry against this file.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 --python tools/bake-shelf.py -- desk
```

### Mirror dresser

The cabinet, toys, stationery, stickers and decoy can are original Three.js geometry and procedural artwork. The cabinet uses the walnut map above. Three.js Reflector renders the glass separately. The movable can and glass are excluded from the cabinet's contact shadows.

To rebuild `public/light/dresser.bin` after moving static props or changing their geometry, run this command from the project root.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe' -b --factory-startup --python-exit-code 1 --python tools/bake-shelf.py -- dresser
```
