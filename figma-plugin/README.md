# Figma design export plugin

Exports selected Figma frames to JSON for **section-level design parity**. This path does **not**
require Figma Dev Mode or an API token.

## Use it

1. In Figma desktop: **Plugins → Development → Import plugin from manifest…**
2. Select `figma-plugin/manifest.json`.
3. Select one frame per Shopify section. Name the frames close to the Shopify section type
   (`Hero`, `Slideshow`, `Featured collection`) for best auto-mapping.
4. Run **uiux-design-export**, then **Download JSON**.
5. Convert the export into a design context:

```bash
uiux-test design:import \
  --input ~/Downloads/figma-export.json \
  --theme-dir . \
  --page home \
  --output ./design-context.json
```

6. Review selectors/mapping, then run QA:

```bash
uiux-test run --environment qa --pages / --design-context ./design-context.json
```

The report gets a **Design parity** tab with a score per section and a property diff table.