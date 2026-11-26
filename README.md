# OpenTradingView

Modern, hızlı ve çapraz platform (Windows / macOS / Linux) açık kaynak TradingView grafik ve Pine Script çalışma ortamı.

## Özellikler

- **Canlı Piyasa Verileri:**
  - **Kripto (Binance Spot):** 500+ aktif USDT paritesi ve canlı WebSocket fiyat akışı.
  - **BIST, ABD Borsaları, Döviz & Emtia (Yahoo Finance Proxy):** BIST 100+ hisseleri, ABD hisseleri/ETF'leri, pariteler ve emtialar için evrensel sembol arama ve canlı fiyat verisi.
- **Gerçek Bar-by-Bar Pine Script VM (v4 / v5 / v6):**
  - Kodunuzu JS'ye çevirmeden doğrudan Lexer → Parser → Bar-by-Bar Virtual Machine üzerinde çalıştırır.
  - `var` / `varip`, UDT (`type`), `method`, `float[]`/`int[]`, `request.security()` (MTF), `matrix.*`, `array.*`, `ta.*`, `str.tostring(..., format.mintick)` desteği.
  - Kod editöründe satır/sütun numaralı kapsamlı hata ve uyarı (diagnostics) raporlama.
- **Native Canvas Çizimler & HUD:**
  - `line.new` (sonlu ve ileri uzatmalı çizgiler / Fibonacci seviyeleri), `linefill.new`, `label.new` ve `table.new` için `lightweight-charts` üzerinde yüksek performanslı yerel çizim motoru.

---

## Gereksinimler

- **Node.js 18+** (LTS sürümü önerilir): [https://nodejs.org/](https://nodejs.org/)

---

## Windows'ta Çalıştırma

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
   Ardından tarayıcıdan `http://localhost:5173` adresine gidin.

---

## macOS / Linux'ta Çalıştırma

```bash
git clone https://github.com/ebarkinkaras-lang/alt_trading_view.git
cd alt_trading_view
npm install
npm run dev
```

Tarayıcıdan [http://localhost:5173](http://localhost:5173) adresini açın.

## Production Build

```bash
npm run build
npm run preview
```
