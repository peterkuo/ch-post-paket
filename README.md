# Swiss Post Size & Rate (`ch-post-paket`)

**Live App (planned):** `https://peterkuo.github.io/ch-post-paket/` · **Public Directory:** [webApps](https://peterkuo.github.io/webApps/)

An offline-first, single-page domestic Swiss Post (Die Post) size classifier and CHF rate calculator for private customers in Switzerland and Liechtenstein (`CH / FL`).

## Features

- **Instant Letter vs. Parcel Classification:** Enter length, width, height/thickness (cm), and weight (g/kg) in any orientation — automatically classifies Standard B5, Midi B5, B5 Thickness Surcharge (`2–5 cm`, `+CHF 2.00`), Large B4 (`Grossbrief`), PostPac (`2 kg / 10 kg / 30 kg`), or Bulky Goods (`Sperrgut`).
- **Side-by-Side Speed Comparison:** Compare **B-Post / Economy** and **A-Post / Priority** rates side by side, including the **Online Parcel Label (`−CHF 1.50`)** discount for PostPac and Sperrgut.
- **Dimension & Gurtmass Check:** Inline SVG footprint and axis threshold gauge (`L`, `W`, `H`) plus live `Gurtmass` (`L + 2W + 2H ≤ 400 cm`) and weight headroom.
- **Offline & Zero Tracking:** Runs 100% locally in your browser with zero external CDNs or uploads, plus downloadable single-file `offline.html` (`Ctrl+S` / `⌘S`).
- **Region & Language Scope:** Region-locked `(A)` app (`data-region="CH"`). UI supports German (`de`) and English (`en`), falling back to `en`.

## Tariff Basis & Disclaimer

Based on Swiss Post (Die Post) **2025–2026** domestic private-customer tariffs:
- **B5 Letters** (`≤ 25 × 17.6 × 2 cm`): Standard `≤ 100 g` (B-Post CHF 1.00 / A-Post CHF 1.20), Midi `101–500 g` (B-Post CHF 1.40 / A-Post CHF 1.70), `+CHF 2.00` thickness surcharge for `2–5 cm`.
- **B4 Grossbrief** (`≤ 35.3 × 25 × 2 cm`, `≤ 1 kg`): B-Post CHF 2.00 / A-Post CHF 2.50.
- **PostPac** (`≤ 100 × 60 × 60 cm`): `≤ 2 kg` (9.00 / 10.50), `≤ 10 kg` (12.00 / 13.50), `≤ 30 kg` (21.00 / 22.50).
- **Sperrgut (Bulky)** (`> 100 cm`, two sides `> 60 cm`, or irregular; `≤ 250 cm`, Gurtmass `≤ 400 cm`, `≤ 30 kg`): Economy CHF 31.00 / Priority CHF 32.50.
- **Online Label Discount:** `−CHF 1.50` per PostPac or Sperrgut consignment.

*Disclaimer: Local reference estimate only — not official legal, tax, or postal advice.*

## Development & Verification

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## License

MIT License © 2026 TaiOne.
