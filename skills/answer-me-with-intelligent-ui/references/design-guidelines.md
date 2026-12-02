# Visual Design Guidelines (Intelligent UI)

AMIUI aims for the calm, editorial clarity of ChatGPT's Intelligent UI — **not** a marketing landing page or a heavy enterprise admin dashboard.

## Do

- **Mix prose and components naturally**: Lead with a crisp `Title` and concise `Text` / `Markdown` context, then embed the `Table`, `Chart`, `Svg`, or interactive `Card` where it illuminates the explanation.
- **Keep hierarchy restrained**: Use `Title(..., "xl")` for the page title, `"lg"` for major sections, `"md"` for card headers, and `"2xl"` for key computed numbers.
- **Design for narrow windows**: Users often dock the browser side-by-side with a terminal. Prefer `Grid(children, 2, 240, 4)` (using `minChildWidth`) so columns collapse cleanly on narrow screens.
- **Label every chart and formula clearly**: Include units (GB, ms, %, rad), clear series names, and KaTeX `Math(...)` when formulas clarify the underlying model.
- **Support both light and dark modes**: Always use semantic theme colors (`"ink"`, `"muted"`, `"surface"`, `"info"`, `"success"`, `"warning"`, `"danger"`, `"chart1"`–`"chart6"`) rather than hardcoded light-only hex codes.

## Avoid

- Large gradient banners or decorative hero sections.
- Wrapping every paragraph of prose inside a `Card`.
- Excessive borders, drop shadows, or rainbow `Badge` clutter.
- Decorative charts that carry no real information.
- Dead buttons or sliders that don't update anything.
- Fabricated benchmark tables or fake experimental numbers.
