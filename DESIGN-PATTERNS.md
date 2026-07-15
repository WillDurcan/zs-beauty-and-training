# Mixtus Website Design Patterns

Use this file for customer-site UI patterns that should be reused across
Spartan website builds without copying a whole previous site.

## Location And Google Maps

For customer sites with a physical location, use a polished location area rather
than dropping a bare map iframe into the page. The Fjord pattern is the current
preferred baseline:

- Put the address and key visit facts in real HTML text near the map area.
- Use a stable map box with `min-height` and/or `aspect-ratio` so it does not
  collapse while loading.
- Always include a direct Google Maps link such as `https://www.google.com/maps?cid=<place-id>`.
- Prefer the Google Maps CID link when available because it is stable across
  name/address copy edits.
- Add `hasMap` to Restaurant, LocalBusiness, Organization, or Place JSON-LD
  when the customer has a confirmed map listing.
- If using an iframe, give it a useful `title`, `loading="lazy"`, full width and
  height, and a constrained wrapper. Keep the external "Open in Google Maps" or
  "Get directions" link as the accessible fallback.
- Do not add Google API keys or custom map scripts for normal static sites.
- Do not show a broken or generic map embed. If the exact embed URL is not ready,
  ship the styled map box with address text and the outbound Google Maps link.

Recommended HTML for the static/fallback map box:

```html
<div class="location-map" aria-label="Map of Customer Name location">
  <span class="location-map__label">Map</span>
  <p>Street, Town, Postcode</p>
  <a href="https://www.google.com/maps?cid=<place-id>" target="_blank" rel="noreferrer">
    Open in Google Maps
  </a>
</div>
```

Recommended CSS:

```css
.location-map {
  position: relative;
  min-height: 220px;
  aspect-ratio: 16 / 7;
  display: grid;
  place-items: center;
  gap: 14px;
  padding: clamp(28px, 5vw, 44px);
  overflow: hidden;
  text-align: center;
  border: 1px solid var(--line);
  background: var(--white);
}

.location-map::before {
  content: "";
  position: absolute;
  inset: 0;
  background: url("/assets/images/location-texture.jpg") center / cover no-repeat;
  opacity: .12;
  pointer-events: none;
}

.location-map > * {
  position: relative;
  z-index: 1;
}

.location-map__label {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: var(--muted);
}
```

If replacing the fallback with a real iframe, keep the same wrapper:

```html
<div class="location-map location-map--iframe">
  <iframe
    title="Google map showing Customer Name"
    src="https://www.google.com/maps/embed?pb=..."
    loading="lazy"
    referrerpolicy="no-referrer-when-downgrade"></iframe>
</div>
```

```css
.location-map--iframe {
  padding: 0;
}

.location-map--iframe iframe {
  width: 100%;
  height: 100%;
  min-height: 320px;
  border: 0;
}
```

## Backgrounds And Opacity

Use overlays and pseudo-elements deliberately. The goal is texture and depth
without making text muddy.

- Do not set `opacity` on a parent section, card, or panel that contains text.
  It fades every child and usually damages contrast.
- For decorative photo texture, put the image on `::before` or `::after`, then
  set only that pseudo-element to low opacity.
- Decorative texture opacity should normally sit around `.08` to `.16`. Fjord's
  map box uses `.14`, which keeps the photograph present but quiet.
- Dark image-backed hero overlays should usually be made with `linear-gradient`
  or an absolutely positioned overlay, not by lowering the image or section
  opacity. Tune the overlay until white text is clearly readable on desktop and
  mobile.
- For image-backed dark callouts, start around `rgba(5, 5, 5, .78)` to
  `rgba(5, 5, 5, .86)` and adjust to the actual image.
- Muted text on dark backgrounds should generally stay at `.7` opacity or
  stronger unless it is non-essential metadata. Avoid body copy below `.65`.
- Borders on dark sections can use `rgba(255, 255, 255, .12)` to `.2`; borders
  on light sections can use a named `--line` token.
- Background image layers should use `pointer-events: none` and sit behind
  content with z-index. Content should remain selectable and clickable.
- Keep cards and framed tools on solid or near-solid surfaces. Avoid placing
  long copy directly over busy photos.
- Give fixed-format visuals, embeds, and map boxes stable dimensions with
  `aspect-ratio`, `min-height`, or explicit grid sizing to prevent layout shift.

## Verification

For customer sites with a map/location section, check:

```bash
curl -fsS https://customer-domain.co.uk | grep -E 'google.com/maps|hasMap|iframe|Get directions|Open in Google Maps'
```

Also inspect mobile and desktop widths. The map box must not overlap nearby
content, the address must be readable, and the outbound Google Maps link must
work even if an iframe is blocked.
