# WAR ZONE INDIA — upgraded assets build

This package contains the supplied game project plus the supplied character and weapon assets.

## Included integrations
- `assets/man.fbx` + `assets/man.jpg`: animated character loaded by `assets/wzh.js`.
- `assets/ak74.glb`: AK-74 weapon model.
- `assets/ump.obj`: UMP weapon model.
- `assets/ump_skin1.png` and `assets/ump_skin2.png`: UMP skins wired into the weapon-skin selector.
- `assets/character-extra.glb`: the additional GLB you supplied, preserved as an extra asset.
- `assets/wzh.js`: updated asset filenames and mobile character-body cap.
- `server.js`: serves `/assets/*` with correct content types; the previous server returned the HTML page for every non-API URL, which prevented models and textures from loading.
- `index.html`: adds a menu-only sci-fi presentation platform and lobby UI polish.

## Run locally
1. Extract this ZIP.
2. Run `npm start` (Node.js 18+).
3. Open the server URL in Chrome.
4. Register/login, then enter the lobby. Allow the browser to load the 3D assets.

## Deploy on Render
Keep `package.json`, `server.js`, `index.html`, and the `assets/` folder at the repository root. Use Build Command `npm install` (or leave empty) and Start Command `npm start`.

## Important
This is an upgraded prototype, not a finished commercial battle royale. The supplied walking FBX is the available animated character, so the lobby will use that character rather than the exact female hero shown in the reference screenshot. The extra `character-extra.glb` is retained but is not forced into the live character slot because it has no embedded skeleton or animation clip. The existing server's match logic still needs separate development/testing for production multiplayer.
