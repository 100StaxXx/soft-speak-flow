# Shared Episode opening

Generated with Higgsfield Seedance 2.0 on 2026-10-28. Universal silent six-second animation: an enchanted indigo hardcover with original gold celestial ornament, floating in a violet/gold aura, opening toward the viewer. No character identity or episode-specific text.

Generation: 4d7dbe34-f617-4170-bc60-8627a71e64df. Source: 1080p portrait; app copy: H.264, 720px wide, fast start, no audio. Poster is extracted from the opening frame. Reused locally without per-view generation.

Reader supports skip, reduced motion, low-power fallback, playback error, and a bounded watchdog.

## Transparent opening v2 (2026-10-29)

The reader now uses `book-opening-alpha-v2.mov` (HEVC with alpha, Apple) and
`book-opening-alpha-v2.webm` (VP9 with alpha), plus the matching lossless WebP
poster. Both preserve the original 145 frames at 24 fps / 720 × 1280. No new
paid generation. Source v1 is retained for reproducibility but never used as
an opaque playback fallback.

Processing: `extract-companion-video-foreground.swift`, then the asset-specific
`finish-storybook-opening.mjs`, then `encode-companion-alpha.swift` and FFmpeg
VP9 (`yuva420p`, CRF 27). The finishing pass restores the closed book's dark
spine and retains luminous gold/purple effects. Review on contrasting surfaces.

The matching transparent poster stays visible until a decoded video frame passes
an alpha check. Unsupported/opaque HEVC falls back to WebM; if neither works,
the reader opens the story. Skip, reduced motion, low power and watchdog remain.

## Clean opening v3 (2026-10-31)

The active reader now uses `book-opening-alpha-v3.mov`, `.webm`, and `.webp`.
Original 145 frames and 24 fps timing retained. The v3 finishing pass preserves
book RGB and the foreground matte without thresholded luminous source effects
or low-alpha RGB amplification. Smooth gold/violet light and six faint motes
are drawn separately by `bookOpening.css`. VP9 uses CRF 20; Apple HEVC keeps
full-quality alpha. Matching poster and video use identical contain framing.
No new paid generation. Reduced motion, low power, skip and decode fallback remain.
