# Brand

One logo, used everywhere. [See it on every background](../assets/brand/jpg/growai-logo-preview.jpg).

## The idea

The symbol is a **G** drawn as one ring: plan, publish, measure, learn, and round again. A point rises off its end: the next result, which you can measure. There is no robot, spark or arrow. The name is set in Bricolage Grotesque Bold, the app's own headline typeface, and saved as outlines, so no font is needed.

## Files

Everything is made from [`shapes.json`](../assets/brand/shapes.json) by `node scripts/brand.mjs`. Do not edit the results by hand: change the drawing or the script, then run it.

| Need | File in `assets/brand` |
|---|---|
| Horizontal logo on light, on dark | `svg/growai-logo-light.svg`, `svg/growai-logo-dark.svg` |
| One colour | `svg/growai-logo-black.svg`, `svg/growai-logo-white.svg` |
| Symbol alone | `svg/growai-symbol-light.svg`, `-dark`, `-black`, `-white` |
| App icon | `svg/growai-app-icon.svg`, `png/growai-app-icon.png` |
| Profile picture | `png/growai-avatar.png`. Square, because most sites cut it to a circle |
| Transparent pictures | `png/`, the same names as in `svg/` |
| Preview | `jpg/growai-logo-preview.jpg` |
| GitHub sharing picture | `png/growai-github-social-preview.png` |

Used by the apps, from the same script:

| Where | Files |
|---|---|
| Browser tab, home screen, installed web app | `src/app/favicon.ico`, `icon.svg`, `apple-icon.png`, `manifest.ts`, `public/icons` |
| Links shared on social networks | `src/app/opengraph-image.png`. Customers' own pages do not use it |
| On web pages | `Logo` and `LogoMark` in `src/components/logo.tsx` |
| In the phone apps | `BrandLogo` and `BrandMark` in `growai_app/lib/brand.dart`. A test compares them with the drawing |
| Launcher, launch screen, Android notification icon | `growai_app/brand`. `tool/platforms.sh` makes each platform's sizes |
| Google Play icon and feature graphic | `growai_app/store` |

## Colours

| Name | HEX | For |
|---|---|---|
| Violet | `#7C3AED` | The symbol on light, app icon, main buttons |
| Deep violet | `#6D28D9` | Links on light, and the phone app's accents on light |
| Lilac | `#A78BFA` | The symbol and links on dark |
| Ink | `#111116` | The name and headings on light |
| Snow | `#FAFAFC` | The name and headings on dark |
| Paper | `#F9F9FB` | Page background, light |
| Night | `#0C0C0F` | Page background, dark |
| Panel, dark | `#17171B` | Cards on dark |

Green, amber and red mean success, warning and error. They are not brand colours. The web app's values are in `src/app/globals.css`, the phone's in `growai_app/lib/widgets.dart`.

## Type

| Use | Web | Phone |
|---|---|---|
| Headings | Bricolage Grotesque | The system font |
| Text | Figtree | The system font |

Both web fonts are open source (SIL Open Font License) and served from our own address.

## Rules

- Keep free space around the logo of at least half the symbol's height.
- Smallest sizes: 80 px wide for the logo, 16 px for the symbol.
- On photographs or other colours, use the black or white version.
- Do not stretch, tilt, outline, recolour, add effects, or rebuild the name in another font.
- Where the name is already on the screen, use the symbol alone.

The name and logo have not been checked against registered trademarks. Have that done before launch.
