# District asset register

Mtaa wa Stima uses original, code-built scenery and sounds. The district, signs, liveries, businesses, prices and characters are fictional. The project is private. No public licence has been selected for its original art, audio or code.

| Material | Source and method | Rights and distribution |
| --- | --- | --- |
| Streets, buildings, bridge, stalls, foliage, props, vehicles, signs and sky | `web/src/render/district.ts` and `scene.ts`, geometry, materials and canvas drawings | Original project art |
| Player, outfits, neighbours, pedestrians and motion | `web/src/render/scene.ts` and `people.ts`, procedural poses and instancing | Original project art |
| Bedsitter, bedding and working counter | `web/src/render/room.ts` and `counter.ts`, modelled in code | Original project art |
| Interface, markers, text and orders | `web/src/ui/` and `content/`, CSS, browser fonts and project copy | Original layout and writing. No font files distributed |
| Street ambience, rain, motor, horn, steps, interactions and music loop | `web/src/audio.ts`, Web Audio synthesis and generated noise | Original project audio. No external samples or recordings |
| Short spoken calls | Web Speech using a local English voice when available | Supplied by the device. No voice model or recording distributed |

## Runtime software

Three.js 0.180.0, React and React DOM 19.3.1 and Scheduler 0.28.0 use the MIT licence. Retain the copyright and permission notices from the respective packages in any distribution. The Blood 0.0.26 toolchain compiles project source to WASM. The compiler is not included in the game.

Before public distribution, review third-party notices and toolchain terms, choose separate code and media licences and record the author, source, terms and any attribution for each new external asset. No imported model, animation pack, texture atlas or music track is used in this build.
