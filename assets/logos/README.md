# Retailer & provider logos

Two files per brand, both required:

    <brand>.svg        the brand's own artwork, shown on cell hover
    <brand>-mono.svg   the same mark with every colour rewritten to one flat grey

The grid shows `-mono` at rest and cross-fades to the colour file on hover. Both
preload, so the swap never flickers. Until *both* files exist the cell falls back
to the brand name as a wordmark, so a missing file never shows as a broken image.

Retailers:  amazon  costco  target  walmart  walgreens  instacart  sephora  cvs  safeway
Providers:  fidelity  cigna  humana  aetna  isolved  mychoice  bank-of-america
            healthequity  navia

All listed retailer and provider cells have both colour and monochrome assets.

## Making a -mono file

Rewrite every `fill` / `stroke` / `stop-color` value to **#636363**, with two
exceptions:

  * white (`#fff`, `#ffffff`) stays white — several of these marks use painted
    white shapes as negative space (the Target ring, the CVS heart, Safeway's
    S). Flatten those to grey and the logo becomes a solid blob. The cells are
    white, so white reads as transparent.
  * `none` and `url(#…)` stay as they are. Gradients go grey via their stops,
    which flattens them without breaking the reference.

Anything with no fill of its own defaults to black, so the root `<svg>` needs an
explicit `fill="#636363"` too.

**#636363 must be kept in step with `--grey` in styles.css by hand** — an `<img>`
cannot read a custom property, which is the whole reason these are separate
files rather than a CSS filter. No filter maps a dozen brand colours onto one
grey while sparing the white shapes.

Each file is scaled to fit a 120x32 box, centred, never stretched. Prefer the
horizontal lockup from the brand's press kit; a square mark (Target) is capped
at 36px and will read smaller than the wordmarks, which is expected.
