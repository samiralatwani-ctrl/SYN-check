---
name: "realistic-ui-mockups"
description: "Make UI mockup images (phone, desktop, Arabic RTL or English) that look like real product screenshots, not AI-made. Use for واجهة, صور الواجهة, mockups, screens for a brochure or letter."
---

# Realistic UI mockups (screens that look like a real shipped product)

Goal: PNG screenshots that read as a real SaaS product, not an AI illustration. Build each screen as plain HTML/CSS, render with headless Chrome at 1.5x–2x, then check every image by viewing it before sending.

## What makes mockups look AI-made (avoid all of these)
- Empty squares or emoji as icons (⚡ ✉ #), big rounded "cards" with thick colored top borders, giant font sizes.
- Dark heavy sidebars with few items, sparse tables, round letter-avatars in loud colors.
- Placeholder text like [اسم المدرسة], blank amounts, "تصميم توضيحي" footers on every image.
- Numbers that don't add up (paid + remaining must equal total, percentages must match counts).
- Screens floating with no device or browser frame.

## Recipe

### 1. Assets (download once)
- Icons: real icon set. `npm pack lucide-static` then `tar xzf`; SVGs in `package/icons/`. Inline them: strip the outer svg, re-wrap with width 16–23, stroke-width 1.75–2, stroke=currentColor. Check names exist (e.g. `triangle-alert`, `circle-question-mark`).
- Font: IBM Plex Sans Arabic (works for Arabic + Latin), from npm because Google Fonts is often blocked. In the folder that holds the HTML files: `npm pack @fontsource/ibm-plex-sans-arabic`, `mkdir -p plex && tar xzf fontsource-ibm-plex-sans-arabic-*.tgz -C plex --strip-components=1`. In each page's head, link `plex/400.css`, `plex/500.css`, `plex/600.css` and `plex/700.css` (each covers Arabic and Latin), and set `font-family:"IBM Plex Sans Arabic"` on body, buttons and inputs. Keep the HTML beside `plex/` so the relative links work.
- Font check: a missing font fails silently and Arabic falls back to a different typeface. Before rendering everything, load one page in Playwright, await `document.fonts.ready`, and confirm `[...document.fonts].some(f=>f.status==="loaded"&&f.unicodeRange.includes("U+600"))` is true (that is the Arabic part; the Latin part can load without it). If npm is blocked too, tell the user which font was used instead.
- Renderer: `google-chrome --headless=new --no-sandbox --hide-scrollbars --force-device-scale-factor=1.5 --window-size=W,H --screenshot=out.png page.html` (2x for phones).

### 2. Design system (light, modern SaaS, like Linear/Stripe)
- Background #f6f7f9, surfaces white, border 1px #e7e9ee, inner row lines #f0f1f4, radius 8–10px (14px on phone cards).
- Text: #101828 primary, #475467 secondary, #8a94a6 muted. Body 13px desktop, 14px phone. Page title 20px/700, section title 14px/600.
- One brand color (use the product's own; SYN-EE: teal #0e9f94, navy #0f2238 for the logo tile, accents amber #d97706, red #dc2626, green #16a34a, blue #2563eb, violet #7c3aed).
- Badges: 22px high, 6px radius, soft tinted background with a 6px dot before the label (مسدّد green, مستحق amber, متأخر red, neutral grey).
- Buttons 34px high, 8px radius, 1px border + tiny shadow; one primary filled button per page.
- Avatars: 28px, pale tint background with dark same-hue initial (8 pastel pairs, rotate).
- Numbers: `font-feature-settings:"tnum"`, wrap in `direction:ltr;unicode-bidi:isolate`; Western digits everywhere, including chart axes. Wrap year ranges like 2026–2027 in an ltr span.
- For RTL set `direction:rtl` on body. Sidebar is on the right; progress bars fill from the right.

### 3. Real UI density (this is what sells it)
- Desktop shell: light sidebar 232px (logo tile + name, organisation switcher with chevrons-up-down, nav items with icons and count pills, a section label, user block with name/role/logout at the bottom), 56px top bar (search with a `Ctrl K` hint, sync status, bell with red dot, help icon), page header with breadcrumb + title + 2–3 action buttons.
- Dashboard: 4 KPI cards each with a small SVG sparkline and a delta line (▲ 1.3% عن أمس); a bar chart (SVG, gridlines, axis labels, latest bar in full brand color, rest in a lighter tint); a "يحتاج انتباهك" list with tinted icon tiles and small action buttons; a recent-records table.
- List page: tabs with counts, filter bar (search + dropdown buttons + dashed "فلتر" + column toggle), a dark bulk-action bar when rows are selected, real checkboxes (2 checked, rows tinted), sortable header icons, two-line name cells (name + muted meta), inline mini progress bars, row ellipsis menu, pagination footer.
- Detail page: 3 stat cards, a schedule table, an activity timeline with colored dots, and a document preview (e.g. receipt with header rule, field grid, amount box, amount in words, signature line).
- Phone: iOS-style status bar drawn in SVG (signal, wifi, battery), large title header, segmented controls, translucent bottom tab bar with 5 icons, home indicator, sticky primary button with a fade above the tab bar, offline banner when relevant.
- Use believable, consistent sample data: local names, real-looking IDs, phone numbers, dates, amounts that add up across screens. Use a neutral organisation name (e.g. "المدرسة الأهلية") rather than inventing a real-sounding brand or a placeholder in brackets.

### 4. Frames
- Desktop: put the app in a browser window: 12px radius, 40px grey title bar with macOS traffic lights and one tab (logo + page title), big soft shadow, on a canvas #e8ebf0 with ~60px padding (canvas 1560x1040 for a 1440 window).
- Phone: CSS device: 418x872 body, radius 64px, #1b1d22 bezel 14px, screen 390x844 radius 50px, dynamic island 122x35 black pill, shadow. Canvas 520x960 per phone; also make one combined image with 3 phones side by side (gap 44px, canvas 1480x1000).

### 5. Build and check
- Write one Python generator that emits every screen's HTML from shared CSS and helpers (icon(), avatar(), sparkline(), badge()), so fixes apply everywhere.
- Render, then open every PNG and look for: clipped rows/buttons at the bottom, text wrapping in KPIs, bidi glitches in numbers/years, chart labels overlapped by bars, numbers that don't reconcile, missing icons. Fix in the generator and re-render only what changed.
- Save the PNGs in a versioned folder in the working directory (e.g. `<product>-ui-mockups/v2-professional/`), then send them to the user with the session's file-sending tool (e.g. `SendUserFile` or `present_files`), because the user may not be able to see the working directory. If `/mnt/project-files/` exists, save a copy of the folder there too; don't create it if it is missing. Max 6 attachments per message, so split if needed.

### 6. Putting them in a PDF (letter + appendix)
- One HTML with A4 pages (`@page{size:A4;margin:0}`, each `.pg` 210x297mm, page-break-after). Header: logo tile + product name + date or "ملحق: صور واجهة النظام"; footer with product line. Split long letters across pages by hand so nothing is cut off (pages use overflow hidden).
- Images as base64 data URIs with a short caption under each; desktop shots at ~92% width, two per page; phones three in a row. One small line on the appendix saying the names and data are sample data.
- `google-chrome --headless=new --no-pdf-header-footer --print-to-pdf=out.pdf doc.html`, then preview pages with `pdftoppm -r 70` and look at them before sending.