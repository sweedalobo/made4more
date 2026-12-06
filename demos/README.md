# Demo Pages

Four standalone concept sites linked from the work grid on the main portfolio. Each page has its own brand, typography, palette and layout so it can demonstrate a different kind of project. They do not share the main site's CSS.

| File | Concept | Direction |
|---|---|---|
| `01-marrow.html` | Marrow | Wood-fired restaurant, dark editorial art direction, menu tabs and reservations |
| `02-aurel.html` | Aurel | Copenhagen jewellery, light editorial commerce and private appointments |
| `03-fieldnote.html` | Fieldnote | Small-batch homeware store, filters, quick-add bag and mobile commerce |
| `04-stillhouse.html` | Still House | Lisbon bathhouse, ritual pricing, membership and booking requests |

## Images

Photography lives in `../assets/img/demos/`:

- `marrow-hero.webp`, `marrow-dish.webp`, `marrow-room.webp`
- `aurel-hero.webp`, `aurel-neck.webp`, `aurel-ring.webp`, `aurel-earrings.webp`, `aurel-detail.webp`
- `fieldnote-hero.webp`, `fieldnote-canister.webp`, `fieldnote-plates.webp`, `fieldnote-cushion.webp`, `fieldnote-chair.webp`, `fieldnote-cushions.webp`, `fieldnote-lounge.webp`
- `still-hero.webp`, `still-sauna.webp`, `still-massage.webp`, `still-detail.webp`, `still-lounge.webp`, `still-candle.webp`

The portfolio card thumbnails are screenshots stored in `../assets/img/work/` (`01-marrow.webp` to `04-stillhouse.webp`). Re-shoot them at 1440×960 if you change a demo's hero.

Images are exported as WebP to keep the demos light. All images in this build are editorial placeholders downloaded from Unsplash — replace them with licensed client photography before publishing a real project.

## Replace a demo

1. Duplicate a demo page and rename it, or create a new HTML file.
2. Replace the brand name, copy, colours, imagery and layout.
3. In `../index.html`, find the matching work card and update:
   - `href="demos/your-page.html"`
   - `aria-label`
   - card title, description and tags
   - `.work-card__img` (`src` and `alt`) and the `.work-card__chrome em` domain
4. Keep the `Back to portfolio ↗` link pointing to `../index.html#work` while the page is a demo.

## Link to a live external demo instead

In `../index.html`, change the card link to:

```html
<a class="work-card__preview" href="https://your-live-demo.com" target="_blank" rel="noopener">
```

## Remove a demo

Delete the whole `<article class="work-card">` block for that slot from `../index.html`, then delete the matching HTML file and its images. The grid will close up automatically.

## Important

The demo pages are design placeholders. The brands, testimonials, prices, addresses and contact details are fictional. Replace them before presenting the pages as real client work.
