# Dashak Pharmaceuticals

A single-page website for Dashak Pharmaceuticals in Chandigarh, India. Visitors can switch between English and Hindi, browse tablets and capsules, enlarge packaging photos, and contact the team about a specific product.

The catalogue is informational. It has no checkout, live stock lookup, or enquiry database. Phone, email, and WhatsApp links open the visitor's own apps. **Request details** starts an email with the selected product name in the subject.

## Run locally

From the directory containing `index.html`, start a local HTTP server. With Python 3 installed, run

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Use `python3` or `py -3` if that is how you run Python. Alternatively, with Node.js and npm installed, run

```sh
npx http-server@14.1.1 . -a 127.0.0.1 -p 8000 -c-1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in a modern browser with JavaScript enabled. Stop the server with **Ctrl+C**. Opening `index.html` directly with `file://` can block the JavaScript module that renders the 3D scene.

Either server is sufficient. The site ships with its scripts, images, and fonts. There is no project dependency installation, build command, API key, or environment file to configure.

## Technology and project structure

| File | What it does |
| --- | --- |
| [index.html](index.html) | Defines the home, company story, products, FAQs, and contact sections. Uses native HTML `<details>` for FAQs and `<dialog>` for product inspection. |
| [styles.css](styles.css) | Uses CSS custom properties, Grid, Flexbox, and media queries for responsive layouts, transitions, and a fallback capsule graphic. |
| [script.js](script.js) | Uses vanilla JavaScript to build and filter the catalogue, switch languages, handle navigation and zoom, and reveal content with `IntersectionObserver`. |
| [valley.js](valley.js) | Imports Three.js as an ES module and draws the scroll-driven capsule, pellets, and double helix on a WebGL canvas. |
| [three.module.min.js](three.module.min.js) | Bundled Three.js r160 library. The browser loads it locally. |
| [assets/](assets/) | Contains the logo, WebP pack photos, and background images. The active background is `molecular-tide.png`. |
| [font.css](font.css) and [cormorant.woff2](cormorant.woff2) | Supply Public Sans for body text and Cormorant for display text. Hindi headings use system fonts. |
| [dist/](dist/) | Contains a complete copy of the site for static hosting. |

### How the animation works

As the visitor scrolls, `valley.js` measures the sections marked with `data-cam` and moves the camera between positions in the `CAM` array. Custom GLSL shaders draw the capsule surfaces. Three.js instancing lets the pellets share geometry as they move into a helix. If you reorder sections, keep the camera positions in the same order.

The motion button pauses continuous animation. With reduced motion enabled, the scene starts paused and can still update as the visitor changes sections. If WebGL fails to start, the CSS capsule remains visible and the catalogue runs independently.

## Update the site

Edit the files at the repository root, then refresh `dist/` before publishing.

### Add or change a product

1. Place a WebP pack photo in `assets/` with a unique lowercase filename.
2. Edit the `products` array at the top of [script.js](script.js). Each row contains the display name, image ID, type, English ingredient text, and Hindi ingredient text, in that order. This is an existing entry.

   ```js
   ['CalWeek 60K', 'calweek', 'capsule', 'Vitamin D3', 'विटामिन डी3']
   ```

3. Match the ID to the filename exactly. For example, `calweek` loads [assets/calweek.webp](assets/calweek.webp). Use `tablet` or `capsule` for the type. A new type also needs a filter button in `index.html` and a translation in `formName()`.
4. Check the name, strength, ingredient text, and photo against the approved packaging in both languages. Inspect the image at normal size and zoomed in.

### Change translations or contact details

- **Page text** — Edit the English text and the matching `data-hi` attribute in `index.html`. Put translations on text-only elements because the language switch replaces their entire text content.
- **Generated labels** — Update the English and Hindi strings in `script.js` for product descriptions, zoom, navigation, and email subjects. The motion button labels live in `valley.js`.
- **Enquiries** — Update phone, WhatsApp, email, and office details in `index.html`, including the FAQ links. The product email recipient is also set in `inspect()` in `script.js`.

## Publish

The repository tracks `dist/` separately. There is no automatic build step. From the repository root, use PowerShell to copy the site files and licence notices into the existing publish directory.

```powershell
$files = @(
  'index.html', 'styles.css', 'script.js', 'valley.js', 'three.module.min.js',
  'font.css', 'cormorant.woff2', 'OFL.txt', 'Cormorant-OFL.txt', 'THREE-LICENSE.txt'
)
Copy-Item -LiteralPath $files -Destination ./dist/ -Force
Copy-Item -Path ./assets/* -Destination ./dist/assets/ -Recurse -Force
```

This overwrites matching files and leaves old files in place. If you renamed or removed an asset, check for an obsolete copy in `dist/assets/`.

Preview the release with the local server running at [http://127.0.0.1:8000/dist/](http://127.0.0.1:8000/dist/). Publish the **contents of `dist/`** to a static host with `index.html` at the site root. Preserve the directory structure and serve `.js` files with a JavaScript MIME type.

## Manual checks

There is no automated test suite. Before publishing, check the release preview on desktop and mobile.

- Switch to Hindi and back. Confirm that headings, filters, product details, and FAQs change language.
- Check the current filter counts of six products under **All**, five under **Tablets**, and one under **Capsules**.
- Hover over or tab to a product on desktop. On mobile, tap a row. Open the pack photo, zoom in and out, and close the dialog with **Esc** or the close button.
- Check the mobile menu, keyboard focus, skip link, and FAQ expanders.
- Confirm that **Request details** includes the selected product in the email subject. Check phone and WhatsApp link destinations without sending a message.
- Pause and resume the 3D scene, then reload with reduced motion enabled. Check the browser console and network panel for errors or missing assets.

## Credits and licensing

- Three.js r160 is distributed under the [MIT License](THREE-LICENSE.txt).
- [Public Sans](OFL.txt) and [Cormorant](Cormorant-OFL.txt) are distributed under the SIL Open Font License 1.1.
- The source comments in `script.js` and `valley.js` credit Kage for the adapted scroll and camera behaviour.

The repository does not include a separate licence for the site's own code, branding, copy, or product images.
