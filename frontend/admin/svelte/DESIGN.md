# GoWind Admin Svelte Design Direction

This is the design direction for the Svelte frontend only. It sits on top of
`docs/design-language.md` and the existing GoWind brand tokens in `src/app.css`.

## Design Read

Reading this as: an enterprise operations console for administrators who scan
records, check status, and act on data every day, in a precise, quiet GoWind
console language, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

## Dials

| Dial | Value | Reason |
| --- | --- | --- |
| ENERGY | 1 | Repetitive back-office work needs calm surfaces, not a landing-page voice. |
| RHYTHM | 2 | Operational pages share a predictable frame, with hierarchy changes where the job changes: dashboards, CRUD lists, forms, auth. |
| MOTION | 1 | Motion confirms interaction only: press, hover, drawer, and optional page transition. No decorative loops. |

## Identity and Motif

- Product: GoWind Admin.
- Audience: platform operators, tenant administrators, and operations staff.
- Identity motif: a quiet, single-layer console surface with a compact top bar,
  one clear accent at the active destination and primary action, and dense
  tabular data on hairline dividers.
- The auth brand panel is the only place that uses the established GoWind brand
  blue ramp: `#70b3ff` to `#0d74f2` to `#005ac2`. It is brand identity from
  `docs/brand/README.md`, not a generic decorative gradient.
- No new logo, avatar, illustration, or image asset is introduced. Existing
  `static/favicon.svg` and text wordmarks are used.

## Palette

Tokens live in `src/app.css` and follow `docs/design-language.md`.

| Role | Light | Dark | Reason |
| --- | --- | --- | --- |
| Canvas | `#F7F9FC` | `#0B0F19` | Separates the workspace from raised cards in both modes. |
| Card surface | `#FFFFFF` | `#111827` | One raised layer for search, tables, and forms; no nested cards. |
| Primary / accent | `#006BE6` | `#006BE6` | Existing GoWind brand blue, used for active destination and primary actions only. |
| Foreground | `#1F2937` | `#F8FAFC` | High-contrast body text for long working sessions. |
| Secondary text | `#676E7C` | `#8B949E` | Meets AA on canvas and card surfaces for helper copy and metadata. |
| Border | `#E5EAF2` | 8% white | Hairline separation without competing with content. |
| Success / warning / danger | existing semantic tokens | existing semantic tokens | Status uses text plus tone, never color alone. |

Core palette stays within 2 to 3 core colors plus one accent: neutral canvas,
neutral ink, and GoWind blue. Semantic status colors are reserved for status.

## Typography

- Family: the existing system CJK stack in `app.css`. Reason: Chinese admin
  copy needs predictable CJK rendering and no external font dependency; this
  also matches the other fronts' stack without adding a network font.
- Scale: body 14px, helper 12px, table 13px, card title 15 to 16px, page title
  18px. Numeric columns use `tabular-nums`.
- No large monospace headings or wide-tracked uppercase labels.

## Layout and Spacing

- Desktop frame: 224px sidebar by default (user adjustable 208, 224, 256px),
  48px collapsed rail, 50px top bar, 38px tab bar, 16px content padding.
- Breakpoints are driven by content: below 1024px the sidebar moves into a
  left sheet with a labelled menu trigger; below 768px header actions compact
  and form controls use 44px touch targets.
- Spacing scale: 4, 8, 12, 16, 20, 24px. Cards use 16 to 20px padding.
- No nested bordered boxes: page header, search form, table, and drawers each
  have one surface layer. Preview tiles exist only where a visual sample
  communicates a state (theme, accent, radius, layout width).
- Radius: controls use `--radius` (default 8px), cards use radius plus 4px
  (default 12px), auth panel uses 24px. Not every element is a pill.

## Components

- Shell: sidebar links are native links or buttons with `aria-current`,
  visible focus, and a clear active pill. Collapsed mode keeps an accessible
  name and tooltip. Mobile navigation uses the same menu inside a Sheet with
  Escape close and focus restoration.
- Tabs bar: native buttons with `role="tab"`, keyboard operable, separate close
  button with a translated label, and horizontal scrolling on narrow screens.
- CRUD shared components:
  - Page header has one `h1`, with toolbar actions aligned right.
  - Search form sits in one flat surface with wrapped fields.
  - Table surface contains loading, empty, error, and data states. Empty states
    explain why and offer a next action. Error states offer retry. Mobile keeps
    wide tables inside their own horizontal scroll region with a visible hint.
  - Drawer form traps focus, closes on Escape, restores focus, validates
    required fields inline with text, and keeps the existing unsaved-change
    guard.
- Preferences panel: one Sheet in three real tabs (Appearance, Layout, General)
  with an honest live preview of the current tokens. Every control works and
  persists; no placeholder controls.
- Auth: two-panel brand and form surface on desktop, brand header plus form on
  mobile; inline sign-in error text in addition to loading state; theme and
  language controls work on the auth shell.

## Motion

- Use explicit property transitions, never `transition: all`.
- Hover and press feedback: 120 to 180ms, `cubic-bezier(0.23, 1, 0.32, 1)`.
- Press feedback on buttons: subtle `scale(0.97)` at 120ms.
- Sheet and drawer transitions: 200 to 260ms with `cubic-bezier(0.32, 0.72, 0, 1)`.
- Page transition preference uses opacity and a small translate for 180ms,
  ease-out. It is optional in preferences and disabled under
  `prefers-reduced-motion: reduce`.
- No infinite pulses, floating cards, or scroll-jacking.

## Icons and Copy

- Icons come from the existing `AppIcon` Iconify/Lucide subset because all four
  fronts share navigation glyph names; every icon is paired with a visible or
  accessible label. No decorative sparkles, emoji, or magic glyphs.
- Copy is concise, specific Chinese admin language (and matching English).
  No marketing buzzwords, fake metrics, or em dashes.
- Empty states explain the cause and next action; error states say what failed.

## Accessibility

- Text contrast meets 4.5:1 for normal text, 3:1 for large text and control
  boundaries. Semantic text tokens are used for status tones.
- Every interactive element has `cursor: pointer` and a visible focus ring;
  disabled controls use `not-allowed`.
- Native `button`, `a[href]`, `input`, `select`, and `textarea` are preferred.
  Icon-only controls have `aria-label`; icons are decorative unless labelled.
- Mobile touch targets are at least 44px; form controls use at least 16px text
  on mobile to prevent iOS zoom.
- Forms have visible labels; errors are text, not color alone.
- Overlays trap focus, close on Escape, and return focus to the trigger.
- Reduced motion is respected for all non-essential motion.

## Asset and Data Policy

- Real numbers in dashboards come from existing API data; missing values show a
  short placeholder (`-`), never invented statistics.
- No fabricated testimonials, activity feeds, or sample users.
- Existing brand SVG is the only visual asset used on auth; no asset creation
  happens without explicit user confirmation.
