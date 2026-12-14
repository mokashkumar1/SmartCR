# Local fonts

These Latin variable WOFF2 fonts are bundled with the application. There are no runtime requests to a font CDN. System fonts provide fallback glyphs outside the bundled subset.

- Bricolage Grotesque: `@fontsource-variable/bricolage-grotesque` 5.3.0, `files/bricolage-grotesque-latin-wght-normal.woff2` (200–800).
- Geist: `@fontsource-variable/geist` 5.3.0, `files/geist-latin-wght-normal.woff2` (100–900).

Downloaded from the versioned Fontsource packages on jsDelivr. Original licence files are included alongside the fonts, from the Google Fonts repositories:

- https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque
- https://github.com/google/fonts/tree/main/ofl/geist

Font faces use `font-display: swap`, preload hints in `index.html`, and production PWA precaching. Bricolage is used for headings and Geist for the interface.
