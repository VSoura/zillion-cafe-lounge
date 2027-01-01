# Zillion - Cafè & Lounge

Four-page mobile-first website prototype for **Zillion - Cafè & Lounge**, a 100% pure-vegetarian café, live sushi bar, PS5 room, and late-night shisha lounge at AD 76, Salt Lake Sector 1, Kolkata.

## Pages

- `index.html` — Arrival hero, live IST open/closed indicator (handles past-midnight closing), editorial index, and hours/call strip.
- `spaces.html` — Interactive room explorer for the 5 areas (Live Sushi Bar, Floral Dining Room, PS5 & Board-Game Room, Private Group Room, Shisha Lounge) with keyboard arrow support and direct booking links.
- `menu.html` — QR-ready pure-vegetarian kitchen ledger with category tabs and a vegan-friendly filter toggle.
- `reserve.html` — Plain visiting notes, honest first-floor staircase access note, click-to-call, Google Maps link, and WhatsApp booking slip with IST operating-hours validation and copy confirmation.

## Design Tokens

- `--skylight-linen: #F2EEE7` (primary warm stone canvas)
- `--walnut-mist: #E5DDD0` (secondary oak-tinted surface)
- `--espresso-pine: #201B14` (deep lounge shadow / body ink)
- `--copper-glaze: #8C4321` (burnished copper primary accent)
- `--shisha-brass: #9C783A` (brushed brass focus rings & live IST status dot)
- Typefaces: `Fraunces` (display) and `Instrument Sans` (body & UI, tabular numerals for hours and phone numbers)

## Local preview

```bash
python3 -m http.server 4173
```
