# Graphics list

What each effect is, and where. Real = the actual technique. Look-alike = made another way, because the game is flat boards and drawn pictures, not a 3D scene.

| Item | State | Where |
|---|---|---|
| Procedural noise | real | every surface: wood, linen, ceramic, sugar, metal, paper, stone (`SURF` in `matter.js`), mist |
| Normal and roughness maps | real, baked | each surface is a height and shine map lit once at start (`bake`); pictures get theirs from their own shape (`relight`) |
| Ambient occlusion | baked | dips in every surface, board slots (`--well`), the foot of the street |
| Soft directional shadows | look-alike | one lamp, top left: soft shadows fall down right (`--drop`, `--shade`) |
| Subsurface scattering | look-alike | warm light inside cups, ducks, sugar and treats (`sss` in `relight`, `css/matter.css`) |
| Planar reflection | real on the street, look-alike on boards | the street and the car mirrored in the wet road (`scene.js`), mugs on the wet counter |
| Caustics | real, baked | water light in the Quackdown pond (`caustics`), light through the wet window |
| Fresnel rim | look-alike | bright edge on pieces and pictures (`--fres`, `rim`) |
| Emissive bloom | real, baked | neon, moon and windows (`develop` in `scene.js`), glow on gold pieces |
| Volumetric fog | look-alike | drifting mist and moon shafts on the street, steam behind the boards |
| ACES | real, baked | `film` on the street, the backdrops and every relit picture. Not on the boards themselves, so colours stay easy to tell apart |

Heavy work happens once at start, not every frame. On a slow phone the street first drops its extras (`html.slow`), then holds still. Grain on paper, sugar and cups is kept low (`CALM`), so letters and colours come first.
