# P4 — interactive product viewer (preview only)

Open the existing English or Arabic /shop-preview route, then choose Inspect ball in the Arena spotlight or Inspect product beneath any card. The modal displays the listing's approved public media, live displayed price, photo thumbnails, drag/touch navigation, arrow keys, zoom, reset and a link to the current product details. Escape/close restores focus. Opening uses a read-only product detail GET; classic page, cart and checkout remain unchanged.

## Why the current catalog uses photo mode
The live catalog at implementation contained two Derby images, two Drill images and four Nadi images. Some listings represent different colors. No verified full turntable frame sequence or matching textured 3D model was supplied. We do not invent hidden panels, reuse another variant or rotate the flat image and call it a 360° render. Photo mode explicitly explains availability. P3 premium detail pages are still pending; the modal works independently and can later be reused there.

## Activating a real 360° turntable
1. For each exact ball variant, make 24 (15° spacing) or 36 (10° spacing) evenly spaced, same-camera, same-crop photographs/renders around the vertical axis; no duplicated 360° endpoint. Use transparent square WebP with consistent lighting. Do not mix colors or variants.
2. Upload and approve those photos in the corresponding KORA World public listing's media. Keep the primary photo and existing sales gallery appropriate; test in preview before enabling.
3. Obtain each approved media ID from the listing's public product detail response, and register it in clockwise order under its exact slug in src/app/features/storefront-preview/turntable-frames.ts. Add a localized label naming the specific pictured variant. Example (illustrative IDs only):
   ```ts
   'kora-derby': {label:{en:'White, size 5',ar:'أبيض، مقاس ٥'},ids:[/* 24 approved media UUIDs in order */]}
   ```
4. Validate the full turntable manually. The viewer requires 12–72 unique approved IDs, both variant labels and every frame present in the current public media. Removed/unapproved frames disable the 360° option automatically. A missing or failed network image returns to photo mode.
5. The 360° tab prepares bounded 640px frames on explicit request (four parallel images), with a timeout and cancellation. The customer can drag, scrub, use arrow buttons/keys and explicitly start/pause auto-rotation; reduced-motion mode disables auto-rotation. No WebGL dependency or arbitrary external URL. This is a true photographic turntable, **not** a free-orbit 3D mesh; a real textured GLB requires its own asset pipeline if desired.

## QA
Unit tests cover curated ordering, wraparound, missing/duplicate frames, photo-mode routing, keyboard navigation and a synthetic full-frame sequence. The browser test exercises the existing preview dialog using mock product photos at English 320px, Arabic 390px and English 1440px. No real purchase, catalog write, deployment or new API endpoint.
