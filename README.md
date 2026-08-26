# Silver — landing page

Built from the Figma board **Contra**, node `133:139`.

## Run it

```bash
python3 -m http.server 4321
```

Then open http://localhost:4321.

> The dev server sends no cache-control headers, so after editing CSS you may
> need a hard refresh (⌘⇧R) to see changes.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The whole page |
| `styles.css` | Tokens and every section |
| `script.js` | Consumer/TPA toggle, video stepper, draggable receipts |
| `motion.js` | Motion-powered section reveals and scroll progress |
| `assets/phone.png` | Hero device render, exported from the board |

## Tokens

Sampled directly from the exported artboard rather than guessed.

| Token | Value | Where |
| --- | --- | --- |
| `--white` | `#FFFFFF` | Page |
| `--panel` | `#F6F7F2` | Hero stage, media slot, inactive step chip, cards |
| `--rule` | `#E4E6DA` | Every hairline — frame edges and band dividers |
| `--ink` | `#171717` | Headings |
| `--grey` | `#6B6D67` | Body copy |
| `--btn` | `#080A0B` | Buttons, logo tile |
| `--lime` | `#CCF565` | Active step chip |

The logo mark is the three-layer stack from the file, in `#B9F25D` and
`#01845C`. The four icons are Lucide (`banknote-arrow-up`, `pill-bottle`,
`piggy-bank`, `arrow-right`), inlined as SVG.

## Layout

Measured off the 1920px artboard:

- Frame is **1624px** wide with a hairline down each edge, content inset **68px**
- Nav band **75px**, hero band **743px**
- Hero splits exactly 50/50; the phone bleeds off the bottom of its panel
- Stats are three equal cells divided by vertical hairlines
- How-it-works splits **61% / 39%** — media slot, then steps

The hero render is a 16:9 canvas with the device occupying only ~19% of its
width, so the image is sized to **263%** of its panel and positioned to put the
phone where the board draws it.

## What came from the board, and what didn't

**On the board, built as drawn:** nav with the Consumer/TPA toggle, hero, the
three stats, "It's easier than you think." with its media slot and three steps,
and the "Our users love saving time and finding money." heading.

**Not on the board — added to make the page work:**

- **Testimonial cards.** The heading is designed; nothing under it is. Content is
  the real copy from withsilver.app.
- **Closing CTA and footer.** No design exists for either.
- **All TPA copy.** The toggle is drawn but only the Consumer state is designed,
  so every `data-aud="tpa"` string is written, not sourced.
- **Step interaction.** The board shows step 1 accented; steps activate on hover
  here so the accent isn't purely decorative.

**Still empty:** the media slot in the how-it-works section is a cream box on the
board with no content, and it is a cream box here. It wants the product
walkthrough.

## Type

The board's type styles could not be read from the file — `get_design_context`
needs the `figma` plugin's MCP server, which is installed but not yet
authorised. **Satoshi** is used because it is the face on withsilver.app and is
consistent with the letterforms in the render, but it is an inference, not a
value read from the file. Sizes are measured off the export.

To confirm it, authorise the server (`claude mcp`, or `/mcp` in an interactive
session) and the real type styles, spacing, and variables become readable.
