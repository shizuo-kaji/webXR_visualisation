# Polyhedra XR

**English** | [日本語](README.ja.md)

A browser and VR viewer for polyhedra of constant Gaussian curvature. Choose a model, rotate it, and explore its overlapping faces and spatial structure.

**[Open the viewer — GitHub Pages](https://shizuo-kaji.github.io/webXR_visualisation/)**

[Source code](https://github.com/shizuo-kaji/webXR_visualisation) · [Models and related research](https://github.com/SotoHisakawa/Polyhedra-of-Constant-Gaussian-Curvature)

![Desktop viewer](docs/viewer.jpg)

## Features

- Browse 11 GLB models, search by name or genus, and filter by orientability
- Orbit, zoom, and pan with a mouse or touch gestures
- Surface, wireframe, and X-ray modes, with optional edge outlines
- Four color presets, a grid, automatic rotation, and model scaling
- Perspective, front, and top views, plus a position, size, and view reset
- WebXR stereo viewing, controller interactions, and an in-headset control panel
- Automatic centering and size normalization, independent of source units
- Local GLB import and shareable links to collection models
- English and Japanese interfaces

## Language

The viewer starts in **English**. Use the language menu in the upper-right corner to switch to **日本語**. Your choice is saved in this browser and restored on your next visit. Model descriptions, the guide, error messages, and the VR panel follow the selected language. Switching languages preserves your model and viewpoint.

The documentation is available in [English](README.md) and [Japanese](README.ja.md).

## Using the viewer

### Desktop and mobile

Open the published page and select a model. A VR headset is not required for the desktop or mobile 3D view.

| Action | Mouse | Touch |
| --- | --- | --- |
| Orbit | Left-drag | One-finger drag |
| Zoom | Scroll wheel | Two-finger pinch |
| Pan | Right-drag | Two-finger drag |

Choose **Reset** to restore the model's position, size, and viewpoint.

Use **Surface**, **Wireframe**, or **X-ray** to inspect the geometry. X-ray uses a fixed transparency level. Choose Mint, Amber, Lavender, or White for the model color. **Size** scales the model from 0.25× to 3×; scrolling and pinching change the camera distance instead.

Click the 3D view, or focus it with Tab, to use these keyboard shortcuts:

| Key | Action |
| --- | --- |
| ← / → | Previous / next model |
| R | Reset position, size, and view |
| Space | Toggle automatic rotation |

The link button in the upper-right corner copies a URL for the selected collection model. Shared links include the model selection, but not your viewpoint or display settings. On smaller screens, use the menu button in the upper-left corner to open the model library.

### Open your own GLB

Choose **Open your GLB**, or drag and drop a file onto the page. Use a **self-contained `.glb` file no larger than 50 MB**. The file stays on your device and is not uploaded to a server.

External file references and compressed models requiring additional decoders, such as Draco or Meshopt, are not supported. Materials are replaced with the viewer's inspection material and color. Local files cannot be shared through model links and must be opened again after a page reload.

### VR

Open the published page in a headset browser that supports WebXR `immersive-vr`, then choose **Enter VR**. The button indicates whether a compatible VR session is available.

| Action | Controller interaction |
| --- | --- |
| Select a panel button | Point the laser and press the trigger |
| Move or rotate the model | Point at or approach the model, then hold grip |
| Resize or rotate with two hands | Hold both grips and change the distance or direction between your hands |
| Previous / next model | Move the left thumbstick left / right |
| Rotate / scale the model | Move the right thumbstick horizontally / vertically |
| Change models or reset | Use the VR panel |
| Cycle surface / wireframe / X-ray | Use **Display** on the VR panel |
| Toggle rotation or outlines | Use **Auto-rotate** / **Edges** on the VR panel |
| Exit VR | Use **Exit VR**, or your headset's session controls |

The viewer is a stationary inspection space and supports seated use. Hand-tracking gestures are not supported. Two-hand and thumbstick scaling are also limited to 0.25×–3×.

WebXR requires HTTPS or a trusted local context. A viewer served on your PC's `localhost` may work there, while an HTTP LAN address opened on a headset may not allow VR. Use the HTTPS GitHub Pages site for headset checks. See [WebXR support and requirements (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API).

## Model collection

The viewer loads GLB files from `constant_curvature_polyhedra/`.

| Category | Models | Files |
| --- | --- | ---: |
| Orientable | Flat torus and genus 1, 2, 3, and 6 surfaces | 5 |
| Non-orientable | Real projective plane, a partial Klein bottle, and two parts each for genus 3 and 4 | 6 |

Genus and vertex counts describe the original polyhedra. They may differ from the GLB mesh counts after triangulation or thickening. Split models are displayed as individual parts and are not assembled. `flat_torus.glb` and `Orientable_g1_v9.glb` have the same shape at different source scales; the viewer normalizes their sizes.

## Run locally

No build step is required. With Python 3 installed, run this in the repository root:

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Serve the files over HTTP; opening `index.html` directly with `file://` does not support the module and model loading used here.

If Node.js and Python 3 are installed, `npm start` also serves the viewer at `127.0.0.1:8000` for local use.

### Development

Three.js 0.180.0 is bundled in `vendor/three/`. Normal viewing does not require npm or an external CDN. Use Node.js to manage dependencies and run tests:

```bash
npm ci
npm test
```

Tests cover model loading and normalization, display modes, language handling, VR grabbing, scale limits, and cleanup when sessions end. Controller events and poses are simulated; headset rendering and comfort still need physical-device testing.

Regenerate the browser dependencies with `npm run vendor` (`node scripts/vendor.mjs`). The script explicitly checks for version 0.180.0. When upgrading, review the copied files and their imports, then update `package.json`, the lockfile, the script's version check, and `vendor/three/` together.

### Structure

```text
index.html                      Page and interface
styles.css                      Desktop and mobile styles
src/main.js                     Viewer and application state
src/i18n.js                     English/Japanese UI messages
src/catalog.js                  Model catalog and descriptions
src/model.js                    Model loading and appearance
src/xr.js                       VR interaction and control panel
vendor/three/                   Bundled Three.js modules
scripts/vendor.mjs              Browser dependency preparation
tests/                          Model, language, and VR tests
constant_curvature_polyhedra/    Bundled GLB models
stl2glb/                        STL → GLB conversion tools
```

To add a model, place its GLB file in the collection and add an entry to `MODELS` in `src/catalog.js`. Supply English descriptions and the corresponding `ja` fields. Keep IDs stable so shared links continue to work. See [stl2glb/README.md](stl2glb/README.md) for conversion instructions.

## Publish with GitHub Pages

In GitHub, open **Settings → Pages → Build and deployment**, select **Deploy from a branch**, and choose the publishing branch and **`/ (root)`**. Include `index.html`, `styles.css`, `src/`, `vendor/`, and the model files. No npm build is required. Relative paths support project sites served from a repository subdirectory. See [GitHub Pages publishing-source settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Published URL: **[https://shizuo-kaji.github.io/webXR_visualisation/](https://shizuo-kaji.github.io/webXR_visualisation/)**

## Related research and model attribution

For the constructions, source models, and mathematical background, see:

**[SotoHisakawa / Polyhedra-of-Constant-Gaussian-Curvature](https://github.com/SotoHisakawa/Polyhedra-of-Constant-Gaussian-Curvature)**

- Soto Hisakawa, Shizuo Kaji, Ryo Kawai, *Polyhedra of Constant Gaussian Curvature* (2025).
- [Paper: arXiv:2512.19106](https://arxiv.org/abs/2512.19106)

Please cite the paper when using these models or constructions. Follow the source repository's guidance and contact the authors about use and redistribution of the model materials. The bundled Three.js license is in [vendor/three/LICENSE](vendor/three/LICENSE).

```bibtex
@article{hisakawa2025polyhedra,
  title={Polyhedra of Constant Gaussian Curvature},
  author={Hisakawa, Soto and Kaji, Shizuo and Kawai, Ryo},
  journal={arXiv preprint arXiv:2512.19106},
  url={https://arxiv.org/abs/2512.19106},
  year={2025}
}
```
