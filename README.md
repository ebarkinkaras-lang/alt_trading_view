# OpenTradingView

[English](#english) • [Türkçe](#türkçe) • [Deutsch](#deutsch)

---

## English

A modern, fast, cross-platform (Windows / macOS / Linux) open-source TradingView charting and Pine Script v4/v5/v6 execution workbench with multi-language UI (**English / Türkçe / Deutsch**).

### Features

- **Multi-Language Interface (`TR | EN | DE`):** Instant language switching from the top bar with localized number formatting, OHLCV labels, indicator catalog, and code studio UI.
- **Real-Time Market Data:**
  - **Crypto (Binance Spot):** 500+ active USDT spot pairs with live WebSocket candle & watchlist feeds.
  - **BIST, US Stocks, FX & Commodities (Yahoo Finance Proxy):** Full Borsa Istanbul coverage (`.IS`), major US stocks/ETFs, forex pairs, and commodities with universal search and cross-platform proxy failover (`curl` / `curl.exe` + Node `fetch`).
- **True Bar-by-Bar Pine Script VM (v4 / v5 / v6):**
  - Runs Pine Script directly via Lexer → Indentation-aware Multi-Error Parser → Bar-by-Bar Virtual Machine (no JS transpilation).
  - Supports `var` / `varip`, UDTs (`type`), `method`, `float[]` / `int[]`, `request.security()` (MTF), `matrix.*`, `array.*`, `ta.*`, and `str.tostring(..., format.mintick)`.
  - Inline line/column error diagnostics with jump-to-error navigation.
- **Native Canvas Drawings & HUD:**
  - Bounded `line.new` segments (including future-bar projections and Fibonacci levels), `linefill.new` semi-transparent zones, `label.new` badges, and `table.new` dashboard HUDs on `lightweight-charts`.

### Prerequisites

- **Node.js 18+** (LTS recommended): [https://nodejs.org/](https://nodejs.org/)

### Quick Start on Windows

1. Clone or download the repository:
   ```cmd
   git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
   cd alt_trading_view
   ```
2. **One-Click Launch:** Double-click `OpenTradingView.bat` in the project folder.
   - Automatically checks Node.js/npm, runs `npm install` on first launch, starts the dev server on port `5173`, and opens `http://localhost:5173` in your browser.
3. **Or manually in PowerShell / CMD:**
   ```powershell
   npm install
   npm run dev
   ```

### Quick Start on macOS / Linux

```bash
git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
cd alt_trading_view
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Türkçe

Modern, hızlı ve çapraz platform (Windows / macOS / Linux) açık kaynak TradingView grafik ve Pine Script v4/v5/v6 çalışma ortamı. Arayüzü tek tıkla **Türkçe / English / Deutsch** arasında değiştirilebilir.

### Özellikler

- **Çoklu Dil Desteği (`TR | EN | DE`):** Üst çubuktan anında dil değiştirme; yerelleştirilmiş sayı formatı, OHLCV etiketleri, indikatör kataloğu ve kod stüdyosu.
- **Canlı Piyasa Verileri:**
  - **Kripto (Binance Spot):** 500+ aktif USDT paritesi ve canlı WebSocket fiyat akışı.
  - **BIST, ABD Borsaları, Döviz & Emtia (Yahoo Finance Proxy):** Borsa İstanbul hisseleri (`.IS`), ABD hisseleri/ETF'leri, pariteler ve emtialar için evrensel sembol arama ve çapraz platform proxy (`curl` / `curl.exe` + Node `fetch`).
- **Gerçek Bar-by-Bar Pine Script VM (v4 / v5 / v6):**
  - Kodunuzu JS'ye çevirmeden doğrudan Lexer → Parser → Bar-by-Bar Virtual Machine üzerinde çalıştırır.
  - `var` / `varip`, UDT (`type`), `method`, `float[]`/`int[]`, `request.security()` (MTF), `matrix.*`, `array.*`, `ta.*`, `str.tostring(..., format.mintick)` desteği.
  - Kod editöründe satır/sütun numaralı kapsamlı hata raporlama ve hataya tıklayarak konuma atlama.
- **Native Canvas Çizimler & HUD:**
  - `line.new` (sonlu ve ileri uzatmalı çizgiler / Fibonacci seviyeleri), `linefill.new`, `label.new` ve `table.new` için `lightweight-charts` üzerinde yerel çizim motoru.

### Gereksinimler

- **Node.js 18+** (LTS önerilir): [https://nodejs.org/](https://nodejs.org/)

### Windows'ta Çalıştırma

1. Depoyu indirin veya klonlayın:
   ```cmd
   git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
   cd alt_trading_view
   ```
2. **Tek Tıkla Başlatma:** Proje klasöründeki `OpenTradingView.bat` dosyasına çift tıklayın.
   - İlk çalıştırmada `node_modules` yoksa otomatik olarak `npm install` çalıştırır, geliştirme sunucusunu başlatır ve tarayıcıda `http://localhost:5173` adresini açar.
3. **Veya PowerShell / CMD ile manuel:**
   ```powershell
   npm install
   npm run dev
   ```

### macOS / Linux'ta Çalıştırma

```bash
git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
cd alt_trading_view
npm install
npm run dev
```

Tarayıcıdan [http://localhost:5173](http://localhost:5173) adresini açın.

---

## Deutsch

Eine moderne, schnelle, plattformübergreifende (Windows / macOS / Linux) Open-Source-TradingView-Chart- und Pine-Script-v4/v5/v6-Arbeitsumgebung mit mehrsprachiger Oberfläche (**Deutsch / English / Türkçe**).

### Funktionen

- **Mehrsprachige Benutzeroberfläche (`TR | EN | DE`):** Sofortiger Sprachwechsel über die obere Leiste inklusive lokalisierter Zahlenformate, OHLCV-Kürzel, Indikatorkatalog und Code-Studio.
- **Echtzeit-Marktdaten:**
  - **Krypto (Binance Spot):** Über 500 aktive USDT-Handelspaare mit Live-WebSocket-Kursdaten.
  - **BIST, US-Aktien, Devisen & Rohstoffe (Yahoo Finance Proxy):** Borsa-Istanbul-Aktien (`.IS`), US-Aktien/ETFs, Währungspaare und Rohstoffe mit universeller Suche und plattformübergreifendem Proxy (`curl` / `curl.exe` + Node `fetch`).
- **Echte Bar-by-Bar Pine Script VM (v4 / v5 / v6):**
  - Führt Pine Script direkt über Lexer → einrückungsbewussten Multi-Error-Parser → Bar-by-Bar Virtual Machine aus (keine JS-Transpilierung).
  - Unterstützt `var` / `varip`, UDTs (`type`), `method`, `float[]` / `int[]`, `request.security()` (MTF), `matrix.*`, `array.*`, `ta.*` und `str.tostring(..., format.mintick)`.
  - Detaillierte Zeilen-/Spalten-Fehlerdiagnose mit direktem Sprung zur Fehlerstelle.
- **Native Canvas-Zeichnungen & HUD:**
  - Begrenzte `line.new`-Segmente (inkl. Zukunftsprojektionen und Fibonacci-Niveaus), `linefill.new`-Flächen, `label.new`-Marker und `table.new`-Dashboards auf `lightweight-charts`.

### Voraussetzungen

- **Node.js 18+** (LTS empfohlen): [https://nodejs.org/](https://nodejs.org/)

### Schnellstart unter Windows

1. Repository klonen oder herunterladen:
   ```cmd
   git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
   cd alt_trading_view
   ```
2. **Ein-Klick-Start:** Auf `OpenTradingView.bat` im Projektordner doppelklicken.
   - Prüft automatisch Node.js/npm, führt beim ersten Start `npm install` aus, startet den Dev-Server auf Port `5173` und öffnet `http://localhost:5173` im Browser.
3. **Oder manuell in PowerShell / CMD:**
   ```powershell
   npm install
   npm run dev
   ```

### Schnellstart unter macOS / Linux

```bash
git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
cd alt_trading_view
npm install
npm run dev
```

Öffnen Sie [http://localhost:5173](http://localhost:5173) im Browser.

---

## Production Build

```bash
npm run build
npm run preview
```

## License / Lisans / Lizenz

MIT License — see [LICENSE](LICENSE).

