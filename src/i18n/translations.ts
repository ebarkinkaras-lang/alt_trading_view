import type { IndicatorCategory, SymbolCategory, Timeframe } from '../types/market';

export type Language = 'tr' | 'en' | 'de';

export const LANGUAGES: Array<{ code: Language; label: string; nativeName: string }> = [
  { code: 'tr', label: 'TR', nativeName: 'Türkçe' },
  { code: 'en', label: 'EN', nativeName: 'English' },
  { code: 'de', label: 'DE', nativeName: 'Deutsch' },
];

export function getLocale(lang: Language): string {
  switch (lang) {
    case 'en':
      return 'en-US';
    case 'de':
      return 'de-DE';
    case 'tr':
    default:
      return 'tr-TR';
  }
}

export interface TranslationDict {
  documentTitle: string;
  languageTooltip: string;
  timeframes: Record<Timeframe, string>;
  symbolCategories: Record<'Tümü' | SymbolCategory, string>;
  symbolCategoryPills: Record<'Tümü' | SymbolCategory, string>;
  indicatorCategories: Record<'Tümü' | IndicatorCategory, string>;
  builtinIndicators: Record<string, { name: string; description: string }>;
  templateLabels: Record<string, string>;
  header: {
    candlestickTitle: string;
    lineTitle: string;
    areaTitle: string;
    indicators: string;
    resetIndicatorsTitle: string;
    reset: string;
    writeIndicator: string;
    liveWs: string;
    livePolling: string;
    connectionError: string;
    connecting: string;
    toggleWatchlistTitle: string;
  };
  toolbar: {
    cursorTitle: string;
    hlineTitle: string;
    measureTitle: string;
    clearDrawingsTitle: string;
    codeEditorTitle: string;
  };
  chart: {
    loadingRealtime: (symbol: string) => string;
    dataFetchFailed: string;
    genericFetchError: string;
    retry: string;
    drawingLevelTitle: (n: number) => string;
    errorBadge: string;
    hide: string;
    show: string;
    parameters: string;
    parametersAndSettings: string;
    editCodeInEditor: string;
    moveUp: string;
    moveDown: string;
    remove: string;
    removeLineTitle: string;
    resizeSubPaneTitle: string;
    ruler: string;
    barsUnit: string;
    hintClickHline: string;
    hintClickMeasureEnd: string;
    hintClickMeasureStart: string;
    ohlcv: {
      open: string;
      high: string;
      low: string;
      close: string;
      volume: string;
    };
  };
  footer: {
    activeIndicators: string;
    unlimited: string;
    hideStudio: string;
    openStudio: string;
    dataSources: string;
    barsCount: (count: number) => string;
  };
  editor: {
    defaultIndicatorName: string;
    customScriptDesc: string;
    bannerUpdated: string;
    bannerAdded: string;
    bannerAddedCopy: string;
    bannerSavedToLibrary: string;
    resizeEditorTitle: string;
    studioTitle: string;
    indicatorNamePlaceholder: string;
    overlay: string;
    subPane: string;
    loadTemplate: string;
    applyTitle: string;
    updateAndRun: string;
    addToChart: string;
    addAsNewTitle: string;
    addAsNew: string;
    saveToLibraryTitle: string;
    save: string;
    toggleApiTitle: string;
    api: string;
    closeEditorTitle: string;
    codePlaceholder: string;
    errorsFound: (count: number) => string;
    jumpFirstError: (line: number) => string;
    lineCol: (line: number, col: number) => string;
    lineWord: (line: number) => string;
    statusErrors: (count: number, lines: string) => string;
    statusSuccess: (ms: number, plots: number, markers: number) => string;
    statusLog: string;
    statusShortcutHint: string;
    docsHeading: string;
    docsSeriesLabel: string;
    docsFunctionsTitle: string;
    docsSnippetsTitle: string;
  };
  watchlist: {
    myList: (count: number) => string;
    allMarkets: (count: number) => string;
    openSearchModalTitle: string;
    searchBtn: string;
    searchPlaceholder: string;
    clearSearchTitle: string;
    allBistInList: (count: number) => string;
    addAllBist: (missing: number) => string;
    colSymbol: string;
    colPrice: string;
    colChangePct: string;
    openAction: string;
    removeFromListTitle: string;
    openAndAddTitle: string;
    emptyWatchlistPrefix: string;
    emptyWatchlistLink: string;
    emptyWatchlistSuffix: string;
    allMarketResultsTitle: string;
    noMarketMatchPrefix: string;
    noMarketMatchOr: string;
    noMarketMatchSuffix: string;
    searchingRemote: string;
    showRemainingSymbols: (count: number) => string;
    noResultsExample: string;
  };
  symbolModal: {
    title: string;
    subtitle: (cryptoCount: number) => string;
    placeholder: string;
    allBistInList: string;
    addAllBistToList: (missing: number) => string;
    inListBadge: string;
    openChart: string;
    openAndWatch: string;
    showMore: (count: number) => string;
    noResultsPrefix: string;
    noResultsOr: string;
    noResultsSuffix: string;
  };
  indicatorModal: {
    title: string;
    unlimitedBadge: (count: number) => string;
    subtitle: string;
    writeNewIndicator: string;
    searchPlaceholder: string;
    noMatch: string;
    createInEditorLink: string;
    overlayBadge: string;
    subPaneBadge: string;
    myScriptBadge: string;
    viewOrCustomizeTitle: string;
    deleteFromLibraryTitle: string;
    addBtn: string;
    settingsTitle: (name: string) => string;
    displayNameLabel: string;
    inputParametersHeader: string;
    noParamsNotice: string;
    mainColorOverride: string;
    openInCodeEditor: string;
    doneBtn: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  tr: {
    documentTitle: 'OpenTradingView — Sınırsız İndikatörlü Gerçek Zamanlı Grafik',
    languageTooltip: 'Uygulama Dili',
    timeframes: {
      '1m': '1dk',
      '5m': '5dk',
      '15m': '15dk',
      '1h': '1sa',
      '4h': '4sa',
      '1d': '1G',
      '1w': '1H',
    },
    symbolCategories: {
      Tümü: 'Tümü',
      BIST: 'BIST',
      Kripto: 'Kripto',
      'ABD Hisseleri': 'ABD Hisseleri',
      'Döviz & Emtia': 'Döviz & Emtia',
    },
    symbolCategoryPills: {
      Tümü: 'Tümü',
      BIST: 'BIST',
      Kripto: 'Kripto',
      'ABD Hisseleri': 'ABD',
      'Döviz & Emtia': 'Döviz/Altın',
    },
    indicatorCategories: {
      Tümü: 'Tümü',
      'Özel Scriptler': 'Özel Scriptler',
      'Trend & Hareketli Ortalamalar': 'Trend & Hareketli Ortalamalar',
      'Osilatörler & Momentum': 'Osilatörler & Momentum',
      'Volatilite & Hacim': 'Volatilite & Hacim',
      'Strateji & Sinyaller': 'Strateji & Sinyaller',
    },
    builtinIndicators: {
      'builtin-mc-predict-hull-v4': {
        name: 'MC-Predict HullMA v4 UltraFast',
        description:
          'HullMA, ADX Rejimi, SuperTrend, Momentum, Volatilite, Hacim, DEMA MACD ve LinReg tahmin birleşik stratejisi.',
      },
      'builtin-ema': {
        name: 'EMA (Üstel Hareketli Ortalama)',
        description:
          'Son fiyatlara daha fazla ağırlık veren hareketli ortalama. Farklı periyotlarla sınırsız kez eklenebilir.',
      },
      'builtin-sma': {
        name: 'SMA (Basit Hareketli Ortalama)',
        description: 'Seçilen periyottaki kapanış fiyatlarının aritmetik ortalaması.',
      },
      'builtin-hma': {
        name: 'HMA (Hull Hareketli Ortalama)',
        description: 'Gecikmeyi minimuma indiren hızlı ve pürüzsüz trend ortalaması.',
      },
      'builtin-bb': {
        name: 'Bollinger Bantları (BB)',
        description: 'Fiyat oynaklığını ölçen üst, orta ve alt standart sapma bantları.',
      },
      'builtin-supertrend': {
        name: 'SuperTrend + AL/SAT Okları',
        description: 'ATR tabanlı dinamik destek/direnç çizgisi ve trend dönüş sinyalleri.',
      },
      'builtin-vwap': {
        name: 'VWAP (Hacim Ağırlıklı Ortalama)',
        description: 'Kurumsal alıcı-satıcı denge fiyatını gösteren hacim ağırlıklı ortalama.',
      },
      'builtin-keltner': {
        name: 'Keltner Kanalları',
        description: 'EMA ve ATR tabanlı volatilite kanalı.',
      },
      'builtin-donchian': {
        name: 'Donchian Kanalı (Turtle Breakout)',
        description: 'Son N barın en yüksek ve en düşük seviyelerini takip eder.',
      },
      'builtin-rsi': {
        name: 'RSI (Göreceli Güç Endeksi)',
        description: 'Momentum gücü ve aşırı alım (70) / aşırı satım (30) bölgeleri + sinyal EMA.',
      },
      'builtin-macd': {
        name: 'MACD (12, 26, 9)',
        description: 'Trend momentumu ve sinyal çizgisi kesişim histogramı.',
      },
      'builtin-stoch': {
        name: 'Stochastic Osilatörü',
        description: 'Kapanışın son N bar aralığındaki göreceli konumunu (%K / %D) ölçer.',
      },
      'builtin-atr': {
        name: 'ATR (Ortalama Gerçek Aralık)',
        description: 'Piyasa volatilitesini ve stop-loss mesafelerini ölçer.',
      },
      'builtin-cci': {
        name: 'CCI (Emtia Kanal Endeksi)',
        description: 'Fiyatın istatistiksel ortalamadan sapma hızını ölçer.',
      },
      'builtin-mfi': {
        name: 'MFI (Para Akışı Endeksi)',
        description: 'Hacim ağırlıklı RSI; para giriş ve çıkış momentumunu gösterir.',
      },
      'builtin-ema-cross-strategy': {
        name: 'Çift EMA AL/SAT Kesişim Stratejisi',
        description: 'Hızlı EMA yavaş EMA’yı yukarı kestiğinde AL, aşağı kestiğinde SAT oku çizer.',
      },
      'builtin-zscore': {
        name: 'Z-Score Ortalamaya Dönüş Osilatörü',
        description: 'Fiyatın kendi ortalamasından kaç standart sapma uzaklaştığını gösterir.',
      },
    },
    templateLabels: {
      'Pine Script v6: MC-Predict HullMA v4 UltraFast (Tam Sürüm)':
        'Pine Script v6: MC-Predict HullMA v4 UltraFast (Tam Sürüm)',
      'Pine Script v6: Çift EMA AL/SAT Stratejisi (Overlay)':
        'Pine Script v6: Çift EMA AL/SAT Stratejisi (Overlay)',
      'Pine Script v6: Özel Fonksiyon (=>) + DMI/ADX & force_overlay':
        'Pine Script v6: Özel Fonksiyon (=>) + DMI/ADX & force_overlay',
      'Pine Script v6: RSI + EMA Osilatörü (Alt Panel)':
        'Pine Script v6: RSI + EMA Osilatörü (Alt Panel)',
      'Pine Script v6: MACD Tuple ([macd, signal, hist])':
        'Pine Script v6: MACD Tuple ([macd, signal, hist])',
      'Pine Script v6: Bollinger Bantları + Kırılım Sinyali':
        'Pine Script v6: Bollinger Bantları + Kırılım Sinyali',
      'JS DSL: Çift EMA AL/SAT Stratejisi (Overlay)':
        'JS DSL: Çift EMA AL/SAT Stratejisi (Overlay)',
      'JS DSL: RSI + Trend Filtreli Hibrit Osilatör (Alt Panel)':
        'JS DSL: RSI + Trend Filtreli Hibrit Osilatör (Alt Panel)',
      'JS DSL: Hacim Patlaması & Kırılım Dedektörü (Alt Panel)':
        'JS DSL: Hacim Patlaması & Kırılım Dedektörü (Alt Panel)',
    },
    header: {
      candlestickTitle: 'Mum Grafik',
      lineTitle: 'Çizgi Grafik',
      areaTitle: 'Alan Grafik',
      indicators: 'İndikatörler',
      resetIndicatorsTitle: 'Aktif indikatörleri varsayılan 2 indikatöre sıfırla',
      reset: 'Sıfırla',
      writeIndicator: 'İndikatör Yaz',
      liveWs: 'Canlı WS',
      livePolling: 'Canlı (3sn)',
      connectionError: 'Bağlantı Hatası',
      connecting: 'Bağlanıyor...',
      toggleWatchlistTitle: 'İzleme Listesini Aç/Kapat',
    },
    toolbar: {
      cursorTitle: 'İmleç (Normal Mod)',
      hlineTitle: 'Yatay Destek / Direnç Çizgisi',
      measureTitle: 'Fiyat & Yüzde Cetveli',
      clearDrawingsTitle: 'Bu grafikteki çizimleri temizle',
      codeEditorTitle: 'Özel İndikatör Kod Editörü',
    },
    chart: {
      loadingRealtime: (symbol) => `${symbol} gerçek zamanlı verileri yükleniyor...`,
      dataFetchFailed: 'Veri Alınamadı',
      genericFetchError: 'Veri yüklenirken hata oluştu',
      retry: 'Tekrar Dene',
      drawingLevelTitle: (n) => `Seviye ${n}`,
      errorBadge: 'Hata',
      hide: 'Gizle',
      show: 'Göster',
      parameters: 'Parametreler',
      parametersAndSettings: 'Parametreler & Ayarlar',
      editCodeInEditor: 'Kodu Editörde Düzenle',
      moveUp: 'Yukarı Taşı',
      moveDown: 'Aşağı Taşı',
      remove: 'Kaldır',
      removeLineTitle: 'Çizgiyi Sil',
      resizeSubPaneTitle: 'Alt panel yüksekliğini sürükleyerek ayarla',
      ruler: 'Cetvel:',
      barsUnit: 'bar',
      hintClickHline: 'Yatay çizgi eklemek için grafiğe tıklayın',
      hintClickMeasureEnd: 'Cetvel bitiş noktasına tıklayın',
      hintClickMeasureStart: 'Cetvel başlangıç noktasına tıklayın',
      ohlcv: { open: 'A', high: 'Y', low: 'D', close: 'K', volume: 'Hac' },
    },
    footer: {
      activeIndicators: 'Aktif İndikatör:',
      unlimited: '(Sınır Yok)',
      hideStudio: 'Kod Stüdyosunu Gizle',
      openStudio: 'Kendi İndikatörünü Yaz (Kod Stüdyosunu Aç)',
      dataSources: 'Veri: Binance WebSocket (Kripto) & Yahoo Finance (BIST/Global)',
      barsCount: (count) => `${count} bar`,
    },
    editor: {
      defaultIndicatorName: 'Özel İndikatör',
      customScriptDesc: 'Kullanıcı tarafından Kod Stüdyosunda oluşturulan özel script.',
      bannerUpdated: 'Grafikte güncellendi',
      bannerAdded: 'Grafiğe eklendi',
      bannerAddedCopy: 'Yeni kopya olarak eklendi',
      bannerSavedToLibrary: 'Kütüphaneme kaydedildi',
      resizeEditorTitle: 'Editör yüksekliğini sürükleyerek ayarla',
      studioTitle: 'İndikatör Kod Stüdyosu',
      indicatorNamePlaceholder: 'İndikatör Adı',
      overlay: 'Fiyat Üstü',
      subPane: 'Alt Panel',
      loadTemplate: 'Şablon Yükle...',
      applyTitle: 'Kodu çalıştır ve grafiği güncelle (Cmd/Ctrl + Enter)',
      updateAndRun: 'Güncelle & Çalıştır',
      addToChart: 'Grafiğe Ekle',
      addAsNewTitle: 'Mevcut indikatörü bozmadan yeni bir indikatör olarak grafiğe ekle',
      addAsNew: 'Yeni Olarak Ekle',
      saveToLibraryTitle: 'Bu scripti kalıcı olarak kütüphaneme kaydet',
      save: 'Kaydet',
      toggleApiTitle: 'Fonksiyon Referansını Aç/Kapat',
      api: 'API',
      closeEditorTitle: 'Editörü Kapat',
      codePlaceholder: '// Kendi indikatörünüzü buraya yazın... (Cmd/Ctrl + Enter ile çalıştırın)',
      errorsFound: (count) => `${count} Hata Bulundu — Konuma gitmek için hataya tıklayın`,
      jumpFirstError: (line) => `İlk Hataya Git (Satır ${line})`,
      lineCol: (line, col) => `Satır ${line}:${col}`,
      lineWord: (line) => `Satır ${line}`,
      statusErrors: (count, lines) => `${count} Hata (${lines})`,
      statusSuccess: (ms, plots, markers) =>
        `Başarılı (${ms} ms) • ${plots} seri, ${markers} sinyal oku`,
      statusLog: 'Log:',
      statusShortcutHint: 'Kısayol: Cmd/Ctrl + Enter ile grafiğe anında uygula',
      docsHeading: 'Pine Script v6 & JS Desteği',
      docsSeriesLabel: 'Seriler: open, high, low, close, volume, hl2, hlc3, ohlc4, close[1]',
      docsFunctionsTitle: 'Pine v6 Fonksiyonları (`ta.*`, `array.*`, `str.*`)',
      docsSnippetsTitle: 'Tıkla & Ekle Parçacıklar',
    },
    watchlist: {
      myList: (count) => `Listem (${count})`,
      allMarkets: (count) => `Tüm Piyasa (${count}+)`,
      openSearchModalTitle: 'Detaylı Sembol Arama Penceresi',
      searchBtn: 'Ara',
      searchPlaceholder: 'Hisse/kripto ara (FROTO, SASA, PEPE)...',
      clearSearchTitle: 'Aramayı temizle',
      allBistInList: (count) => `Tüm BIST 100+ Listede (${count})`,
      addAllBist: (missing) => `Tüm BIST Hisselerini Ekle (+${missing} hisse)`,
      colSymbol: 'Sembol',
      colPrice: 'Fiyat',
      colChangePct: 'Değ %',
      openAction: 'Aç',
      removeFromListTitle: 'Listeden çıkar',
      openAndAddTitle: 'Grafiği aç & İzleme listesine ekle',
      emptyWatchlistPrefix: 'Bu kategoride takip edilen sembol yok.',
      emptyWatchlistLink: 'Tüm Piyasa sekmesinden',
      emptyWatchlistSuffix: 'seçebilirsiniz.',
      allMarketResultsTitle: 'Tüm Piyasadan Sonuçlar (Tıkla & Aç)',
      noMarketMatchPrefix: 'Eşleşen yeni piyasa sembolü bulunamadı. BIST hisseleri için kod (ör.',
      noMarketMatchOr: 'veya',
      noMarketMatchSuffix: ') yazın.',
      searchingRemote: 'Yahoo Finance & Binance üzerinde aranıyor...',
      showRemainingSymbols: (count) => `Kalan ${count} sembolü de göster...`,
      noResultsExample: 'Sonuç bulunamadı. Örnek:',
    },
    symbolModal: {
      title: 'Tüm Piyasalar Arama (BIST • Kripto • ABD • Döviz & Emtia)',
      subtitle: (cryptoCount) =>
        `Borsa İstanbul'daki tüm hisseler (.IS), ${cryptoCount}+ Binance USDT paritesi ve küresel piyasalar`,
      placeholder: 'Hisse veya kripto kodu/adı yazın: FROTO, SASA, ASTOR, PEPE, NVDA, ALTIN...',
      allBistInList: 'Tüm BIST Listede',
      addAllBistToList: (missing) => `Tüm BIST Hisselerini Listeye Ekle (+${missing})`,
      inListBadge: 'Listede',
      openChart: 'Grafiği Aç',
      openAndWatch: 'Aç & İzle',
      showMore: (count) => `Daha fazla göster (${count} sembol daha)`,
      noResultsPrefix: 'Sonuç bulunamadı. BIST hisseleri için hisse kodunu (örn.',
      noResultsOr: 'veya',
      noResultsSuffix: ') yazın.',
    },
    indicatorModal: {
      title: 'İndikatörler & Stratejiler',
      unlimitedBadge: (count) => `Sınırsız Kullanım • Aktif: ${count}`,
      subtitle:
        'Aynı indikatörden farklı ayarlarla istediğiniz kadar ekleyebilir veya kendi scriptinizi yazabilirsiniz.',
      writeNewIndicator: 'Yeni İndikatör Yaz',
      searchPlaceholder: 'İndikatör ara (ör. EMA, RSI, SuperTrend, Z-Score, Strateji)...',
      noMatch: 'Eşleşen indikatör bulunamadı.',
      createInEditorLink: 'Kod Editöründe kendi indikatörünü oluştur →',
      overlayBadge: 'Fiyat Üstü',
      subPaneBadge: 'Alt Panel',
      myScriptBadge: 'Benim Scriptim',
      viewOrCustomizeTitle: 'Kodunu Görüntüle / Özelleştir',
      deleteFromLibraryTitle: 'Kütüphaneden Sil',
      addBtn: 'Ekle',
      settingsTitle: (name) => `Ayarlar: ${name}`,
      displayNameLabel: 'Görünür Ad',
      inputParametersHeader: 'Girdi Parametreleri',
      noParamsNotice:
        'Bu indikatörün dışarı açılmış `param(...)` girdisi yok. Kod Editöründen doğrudan düzenleyebilirsiniz.',
      mainColorOverride: 'Ana Renk Geçersiz Kılma',
      openInCodeEditor: 'Kod Editöründe Aç',
      doneBtn: 'Tamam',
    },
  },

  en: {
    documentTitle: 'OpenTradingView — Real-Time Chart with Unlimited Indicators',
    languageTooltip: 'Application Language',
    timeframes: {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1D',
      '1w': '1W',
    },
    symbolCategories: {
      Tümü: 'All',
      BIST: 'BIST',
      Kripto: 'Crypto',
      'ABD Hisseleri': 'US Stocks',
      'Döviz & Emtia': 'FX & Commodities',
    },
    symbolCategoryPills: {
      Tümü: 'All',
      BIST: 'BIST',
      Kripto: 'Crypto',
      'ABD Hisseleri': 'US',
      'Döviz & Emtia': 'FX/Gold',
    },
    indicatorCategories: {
      Tümü: 'All',
      'Özel Scriptler': 'My Scripts',
      'Trend & Hareketli Ortalamalar': 'Trend & Moving Averages',
      'Osilatörler & Momentum': 'Oscillators & Momentum',
      'Volatilite & Hacim': 'Volatility & Volume',
      'Strateji & Sinyaller': 'Strategy & Signals',
    },
    builtinIndicators: {
      'builtin-mc-predict-hull-v4': {
        name: 'MC-Predict HullMA v4 UltraFast',
        description:
          'Combined HullMA, ADX Regime, SuperTrend, Momentum, Volatility, Volume, DEMA MACD, and LinReg forecast strategy.',
      },
      'builtin-ema': {
        name: 'EMA (Exponential Moving Average)',
        description:
          'Moving average giving greater weight to recent prices. Can be added unlimited times with different periods.',
      },
      'builtin-sma': {
        name: 'SMA (Simple Moving Average)',
        description: 'Arithmetic mean of closing prices over the selected period.',
      },
      'builtin-hma': {
        name: 'HMA (Hull Moving Average)',
        description: 'Fast, smooth trend moving average engineered to minimize lag.',
      },
      'builtin-bb': {
        name: 'Bollinger Bands (BB)',
        description: 'Upper, middle, and lower standard-deviation bands measuring price volatility.',
      },
      'builtin-supertrend': {
        name: 'SuperTrend + BUY/SELL Arrows',
        description: 'ATR-based dynamic support/resistance line with trend reversal signals.',
      },
      'builtin-vwap': {
        name: 'VWAP (Volume Weighted Average Price)',
        description: 'Volume-weighted average price showing institutional equilibrium levels.',
      },
      'builtin-keltner': {
        name: 'Keltner Channels',
        description: 'Volatility channel built on EMA and ATR.',
      },
      'builtin-donchian': {
        name: 'Donchian Channel (Turtle Breakout)',
        description: 'Tracks the highest high and lowest low of the last N bars.',
      },
      'builtin-rsi': {
        name: 'RSI (Relative Strength Index)',
        description: 'Momentum strength with overbought (70) / oversold (30) zones + signal EMA.',
      },
      'builtin-macd': {
        name: 'MACD (12, 26, 9)',
        description: 'Trend momentum and signal-line crossover histogram.',
      },
      'builtin-stoch': {
        name: 'Stochastic Oscillator',
        description: 'Measures close relative to the high-low range over N bars (%K / %D).',
      },
      'builtin-atr': {
        name: 'ATR (Average True Range)',
        description: 'Measures market volatility and stop-loss distances.',
      },
      'builtin-cci': {
        name: 'CCI (Commodity Channel Index)',
        description: 'Measures price deviation speed from its statistical mean.',
      },
      'builtin-mfi': {
        name: 'MFI (Money Flow Index)',
        description: 'Volume-weighted RSI showing capital inflow and outflow momentum.',
      },
      'builtin-ema-cross-strategy': {
        name: 'Dual EMA BUY/SELL Crossover Strategy',
        description: 'Plots BUY when fast EMA crosses above slow EMA and SELL when it crosses below.',
      },
      'builtin-zscore': {
        name: 'Z-Score Mean Reversion Oscillator',
        description: 'Shows how many standard deviations price has stretched from its mean.',
      },
    },
    templateLabels: {
      'Pine Script v6: MC-Predict HullMA v4 UltraFast (Tam Sürüm)':
        'Pine Script v6: MC-Predict HullMA v4 UltraFast (Full Version)',
      'Pine Script v6: Çift EMA AL/SAT Stratejisi (Overlay)':
        'Pine Script v6: Dual EMA BUY/SELL Strategy (Overlay)',
      'Pine Script v6: Özel Fonksiyon (=>) + DMI/ADX & force_overlay':
        'Pine Script v6: Custom Function (=>) + DMI/ADX & force_overlay',
      'Pine Script v6: RSI + EMA Osilatörü (Alt Panel)':
        'Pine Script v6: RSI + EMA Oscillator (Sub-Pane)',
      'Pine Script v6: MACD Tuple ([macd, signal, hist])':
        'Pine Script v6: MACD Tuple ([macd, signal, hist])',
      'Pine Script v6: Bollinger Bantları + Kırılım Sinyali':
        'Pine Script v6: Bollinger Bands + Breakout Signal',
      'JS DSL: Çift EMA AL/SAT Stratejisi (Overlay)':
        'JS DSL: Dual EMA BUY/SELL Strategy (Overlay)',
      'JS DSL: RSI + Trend Filtreli Hibrit Osilatör (Alt Panel)':
        'JS DSL: Hybrid RSI + Trend Filter Oscillator (Sub-Pane)',
      'JS DSL: Hacim Patlaması & Kırılım Dedektörü (Alt Panel)':
        'JS DSL: Volume Surge & Breakout Detector (Sub-Pane)',
    },
    header: {
      candlestickTitle: 'Candlestick Chart',
      lineTitle: 'Line Chart',
      areaTitle: 'Area Chart',
      indicators: 'Indicators',
      resetIndicatorsTitle: 'Reset active indicators to the default 2 indicators',
      reset: 'Reset',
      writeIndicator: 'Write Script',
      liveWs: 'Live WS',
      livePolling: 'Live (5s)',
      connectionError: 'Connection Error',
      connecting: 'Connecting...',
      toggleWatchlistTitle: 'Toggle Watchlist Sidebar',
    },
    toolbar: {
      cursorTitle: 'Cursor (Normal Mode)',
      hlineTitle: 'Horizontal Support / Resistance Line',
      measureTitle: 'Price & Percentage Ruler',
      clearDrawingsTitle: 'Clear drawings on this chart',
      codeEditorTitle: 'Custom Indicator Code Editor',
    },
    chart: {
      loadingRealtime: (symbol) => `Loading real-time data for ${symbol}...`,
      dataFetchFailed: 'Failed to Load Data',
      genericFetchError: 'Error loading market data',
      retry: 'Retry',
      drawingLevelTitle: (n) => `Level ${n}`,
      errorBadge: 'Error',
      hide: 'Hide',
      show: 'Show',
      parameters: 'Parameters',
      parametersAndSettings: 'Parameters & Settings',
      editCodeInEditor: 'Edit Code in Studio',
      moveUp: 'Move Up',
      moveDown: 'Move Down',
      remove: 'Remove',
      removeLineTitle: 'Remove Line',
      resizeSubPaneTitle: 'Drag to resize sub-pane height',
      ruler: 'Measure:',
      barsUnit: 'bars',
      hintClickHline: 'Click on the chart to place a horizontal line',
      hintClickMeasureEnd: 'Click to set measurement end point',
      hintClickMeasureStart: 'Click to set measurement start point',
      ohlcv: { open: 'O', high: 'H', low: 'L', close: 'C', volume: 'Vol' },
    },
    footer: {
      activeIndicators: 'Active Indicators:',
      unlimited: '(Unlimited)',
      hideStudio: 'Hide Code Studio',
      openStudio: 'Write Custom Indicator (Open Code Studio)',
      dataSources: 'Feed: Binance WebSocket (Crypto) & Yahoo Finance (BIST/Global)',
      barsCount: (count) => `${count} bars`,
    },
    editor: {
      defaultIndicatorName: 'Custom Indicator',
      customScriptDesc: 'Custom indicator script created in Code Studio.',
      bannerUpdated: 'Updated on chart',
      bannerAdded: 'Added to chart',
      bannerAddedCopy: 'Added as new instance',
      bannerSavedToLibrary: 'Saved to library',
      resizeEditorTitle: 'Drag to resize editor height',
      studioTitle: 'Indicator Code Studio',
      indicatorNamePlaceholder: 'Indicator Name',
      overlay: 'Overlay',
      subPane: 'Sub-Pane',
      loadTemplate: 'Load Template...',
      applyTitle: 'Run script and update chart (Cmd/Ctrl + Enter)',
      updateAndRun: 'Update & Run',
      addToChart: 'Add to Chart',
      addAsNewTitle: 'Add to chart as a new instance without modifying the existing one',
      addAsNew: 'Add as New',
      saveToLibraryTitle: 'Save this script permanently to My Library',
      save: 'Save',
      toggleApiTitle: 'Toggle Function Reference',
      api: 'API',
      closeEditorTitle: 'Close Editor',
      codePlaceholder: '// Write your custom indicator here... (Run with Cmd/Ctrl + Enter)',
      errorsFound: (count) => `${count} Error(s) Found — Click an error to jump to location`,
      jumpFirstError: (line) => `Go to First Error (Line ${line})`,
      lineCol: (line, col) => `Line ${line}:${col}`,
      lineWord: (line) => `Line ${line}`,
      statusErrors: (count, lines) => `${count} Error(s) (${lines})`,
      statusSuccess: (ms, plots, markers) =>
        `Success (${ms} ms) • ${plots} plots, ${markers} signal markers`,
      statusLog: 'Log:',
      statusShortcutHint: 'Shortcut: Cmd/Ctrl + Enter to apply immediately',
      docsHeading: 'Pine Script v6 & JS Support',
      docsSeriesLabel: 'Series: open, high, low, close, volume, hl2, hlc3, ohlc4, close[1]',
      docsFunctionsTitle: 'Pine v6 Functions (`ta.*`, `array.*`, `str.*`)',
      docsSnippetsTitle: 'Click-to-Insert Snippets',
    },
    watchlist: {
      myList: (count) => `Watchlist (${count})`,
      allMarkets: (count) => `Markets (${count}+)`,
      openSearchModalTitle: 'Open Full Symbol Search',
      searchBtn: 'Search',
      searchPlaceholder: 'Search stocks/crypto (FROTO, NVDA, PEPE)...',
      clearSearchTitle: 'Clear search',
      allBistInList: (count) => `All BIST 100+ in List (${count})`,
      addAllBist: (missing) => `Add All BIST Stocks (+${missing} stocks)`,
      colSymbol: 'Symbol',
      colPrice: 'Price',
      colChangePct: 'Chg %',
      openAction: 'Open',
      removeFromListTitle: 'Remove from watchlist',
      openAndAddTitle: 'Open chart & add to watchlist',
      emptyWatchlistPrefix: 'No symbols in this category yet.',
      emptyWatchlistLink: 'Browse All Markets',
      emptyWatchlistSuffix: 'to add symbols.',
      allMarketResultsTitle: 'All-Market Results (Click to Open)',
      noMarketMatchPrefix: 'No new matching market symbol found. For BIST stocks try ticker (e.g.',
      noMarketMatchOr: 'or',
      noMarketMatchSuffix: ').',
      searchingRemote: 'Searching Yahoo Finance & Binance...',
      showRemainingSymbols: (count) => `Show remaining ${count} symbols...`,
      noResultsExample: 'No results found. Example:',
    },
    symbolModal: {
      title: 'All-Market Symbol Search (BIST • Crypto • US • FX & Commodities)',
      subtitle: (cryptoCount) =>
        `All Borsa Istanbul stocks (.IS), ${cryptoCount}+ Binance USDT pairs, and global markets`,
      placeholder: 'Enter stock or crypto ticker/name: FROTO, SASA, PEPE, NVDA, GOLD...',
      allBistInList: 'All BIST in Watchlist',
      addAllBistToList: (missing) => `Add All BIST Stocks to Watchlist (+${missing})`,
      inListBadge: 'In List',
      openChart: 'Open Chart',
      openAndWatch: 'Open & Watch',
      showMore: (count) => `Show more (${count} more symbols)`,
      noResultsPrefix: 'No results found. For BIST stocks, enter the ticker code (e.g.',
      noResultsOr: 'or',
      noResultsSuffix: ').',
    },
    indicatorModal: {
      title: 'Indicators & Strategies',
      unlimitedBadge: (count) => `Unlimited • Active: ${count}`,
      subtitle:
        'Add as many instances of any indicator with different settings as you want, or write your own script.',
      writeNewIndicator: 'Write New Script',
      searchPlaceholder: 'Search indicators (e.g. EMA, RSI, SuperTrend, Z-Score, Strategy)...',
      noMatch: 'No matching indicators found.',
      createInEditorLink: 'Create your own indicator in Code Studio →',
      overlayBadge: 'Overlay',
      subPaneBadge: 'Sub-Pane',
      myScriptBadge: 'My Script',
      viewOrCustomizeTitle: 'View / Customize Code',
      deleteFromLibraryTitle: 'Delete from Library',
      addBtn: 'Add',
      settingsTitle: (name) => `Settings: ${name}`,
      displayNameLabel: 'Display Name',
      inputParametersHeader: 'Input Parameters',
      noParamsNotice:
        'This indicator has no exposed `param(...)` inputs. You can edit it directly in Code Studio.',
      mainColorOverride: 'Main Color Override',
      openInCodeEditor: 'Open in Code Studio',
      doneBtn: 'Done',
    },
  },

  de: {
    documentTitle: 'OpenTradingView — Echtzeit-Chart mit unbegrenzten Indikatoren',
    languageTooltip: 'Anwendungssprache',
    timeframes: {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1T',
      '1w': '1W',
    },
    symbolCategories: {
      Tümü: 'Alle',
      BIST: 'BIST',
      Kripto: 'Krypto',
      'ABD Hisseleri': 'US-Aktien',
      'Döviz & Emtia': 'Devisen & Rohstoffe',
    },
    symbolCategoryPills: {
      Tümü: 'Alle',
      BIST: 'BIST',
      Kripto: 'Krypto',
      'ABD Hisseleri': 'US',
      'Döviz & Emtia': 'FX/Gold',
    },
    indicatorCategories: {
      Tümü: 'Alle',
      'Özel Scriptler': 'Meine Skripte',
      'Trend & Hareketli Ortalamalar': 'Trend & Gleitende Durchschnitte',
      'Osilatörler & Momentum': 'Oszillatoren & Momentum',
      'Volatilite & Hacim': 'Volatilität & Volumen',
      'Strateji & Sinyaller': 'Strategien & Signale',
    },
    builtinIndicators: {
      'builtin-mc-predict-hull-v4': {
        name: 'MC-Predict HullMA v4 UltraFast',
        description:
          'Kombinierte Strategie aus HullMA, ADX-Regime, SuperTrend, Momentum, Volatilität, Volumen, DEMA-MACD und LinReg-Prognose.',
      },
      'builtin-ema': {
        name: 'EMA (Exponentieller Gleitender Durchschnitt)',
        description:
          'Gleitender Durchschnitt mit höherem Gewicht auf aktuellen Kursen. Unbegrenzt mit verschiedenen Perioden hinzufügbar.',
      },
      'builtin-sma': {
        name: 'SMA (Einfacher Gleitender Durchschnitt)',
        description: 'Arithmetischer Mittelwert der Schlusskurse über die gewählte Periode.',
      },
      'builtin-hma': {
        name: 'HMA (Hull Gleitender Durchschnitt)',
        description: 'Schneller, glatter Trenddurchschnitt mit minimaler Verzögerung.',
      },
      'builtin-bb': {
        name: 'Bollinger-Bänder (BB)',
        description: 'Oberes, mittleres und unteres Standardabweichungsband zur Volatilitätsmessung.',
      },
      'builtin-supertrend': {
        name: 'SuperTrend + KAUF/VERKAUF-Pfeile',
        description: 'ATR-basierte dynamische Unterstützungs-/Widerstandslinie mit Trendwendesignalen.',
      },
      'builtin-vwap': {
        name: 'VWAP (Volumengewichteter Durchschnittskurs)',
        description: 'Volumengewichteter Durchschnittskurs für institutionelle Gleichgewichtsniveaus.',
      },
      'builtin-keltner': {
        name: 'Keltner-Kanäle',
        description: 'Auf EMA und ATR basierender Volatilitätskanal.',
      },
      'builtin-donchian': {
        name: 'Donchian-Kanal (Turtle Breakout)',
        description: 'Verfolgt das höchste Hoch und niedrigste Tief der letzten N Kerzen.',
      },
      'builtin-rsi': {
        name: 'RSI (Relative-Stärke-Index)',
        description: 'Momentum-Stärke mit Überkauft- (70) / Überverkauft-Zonen (30) + Signal-EMA.',
      },
      'builtin-macd': {
        name: 'MACD (12, 26, 9)',
        description: 'Trendmomentum- und Signallinien-Kreuzungshistogramm.',
      },
      'builtin-stoch': {
        name: 'Stochastik-Oszillator',
        description: 'Misst die relative Position des Schlusskurses in der Spanne der letzten N Bars (%K / %D).',
      },
      'builtin-atr': {
        name: 'ATR (Average True Range)',
        description: 'Misst Marktvolatilität und Stop-Loss-Abstände.',
      },
      'builtin-cci': {
        name: 'CCI (Commodity Channel Index)',
        description: 'Misst die Abweichungsgeschwindigkeit des Kurses vom statistischen Mittelwert.',
      },
      'builtin-mfi': {
        name: 'MFI (Money Flow Index)',
        description: 'Volumengewichteter RSI zur Messung von Kapitalzuflüssen und -abflüssen.',
      },
      'builtin-ema-cross-strategy': {
        name: 'Duale EMA KAUF/VERKAUF-Kreuzungsstrategie',
        description:
          'Zeichnet KAUF bei Aufwärtskreuzung des schnellen EMA über den langsamen EMA und VERKAUF darunter.',
      },
      'builtin-zscore': {
        name: 'Z-Score Mean-Reversion-Oszillator',
        description: 'Zeigt, wie viele Standardabweichungen der Kurs vom Mittelwert entfernt ist.',
      },
    },
    templateLabels: {
      'Pine Script v6: MC-Predict HullMA v4 UltraFast (Tam Sürüm)':
        'Pine Script v6: MC-Predict HullMA v4 UltraFast (Vollversion)',
      'Pine Script v6: Çift EMA AL/SAT Stratejisi (Overlay)':
        'Pine Script v6: Duale EMA KAUF/VERKAUF-Strategie (Overlay)',
      'Pine Script v6: Özel Fonksiyon (=>) + DMI/ADX & force_overlay':
        'Pine Script v6: Eigene Funktion (=>) + DMI/ADX & force_overlay',
      'Pine Script v6: RSI + EMA Osilatörü (Alt Panel)':
        'Pine Script v6: RSI + EMA Oszillator (Unterpanel)',
      'Pine Script v6: MACD Tuple ([macd, signal, hist])':
        'Pine Script v6: MACD-Tupel ([macd, signal, hist])',
      'Pine Script v6: Bollinger Bantları + Kırılım Sinyali':
        'Pine Script v6: Bollinger-Bänder + Ausbruchssignal',
      'JS DSL: Çift EMA AL/SAT Stratejisi (Overlay)':
        'JS DSL: Duale EMA KAUF/VERKAUF-Strategie (Overlay)',
      'JS DSL: RSI + Trend Filtreli Hibrit Osilatör (Alt Panel)':
        'JS DSL: Hybrider RSI + Trendfilter-Oszillator (Unterpanel)',
      'JS DSL: Hacim Patlaması & Kırılım Dedektörü (Alt Panel)':
        'JS DSL: Volumensprung- & Ausbruchsdetektor (Unterpanel)',
    },
    header: {
      candlestickTitle: 'Kerzenchart',
      lineTitle: 'Linienchart',
      areaTitle: 'Flächenchart',
      indicators: 'Indikatoren',
      resetIndicatorsTitle: 'Aktive Indikatoren auf die 2 Standard-Indikatoren zurücksetzen',
      reset: 'Zurücksetzen',
      writeIndicator: 'Skript schreiben',
      liveWs: 'Live WS',
      livePolling: 'Live (5s)',
      connectionError: 'Verbindungsfehler',
      connecting: 'Verbinden...',
      toggleWatchlistTitle: 'Watchlist ein-/ausblenden',
    },
    toolbar: {
      cursorTitle: 'Cursor (Normalmodus)',
      hlineTitle: 'Horizontale Unterstützungs- / Widerstandslinie',
      measureTitle: 'Preis- & Prozent-Lineal',
      clearDrawingsTitle: 'Zeichnungen in diesem Chart löschen',
      codeEditorTitle: 'Code-Editor für eigene Indikatoren',
    },
    chart: {
      loadingRealtime: (symbol) => `Echtzeitdaten für ${symbol} werden geladen...`,
      dataFetchFailed: 'Daten konnten nicht geladen werden',
      genericFetchError: 'Fehler beim Laden der Marktdaten',
      retry: 'Erneut versuchen',
      drawingLevelTitle: (n) => `Niveau ${n}`,
      errorBadge: 'Fehler',
      hide: 'Ausblenden',
      show: 'Einblenden',
      parameters: 'Parameter',
      parametersAndSettings: 'Parameter & Einstellungen',
      editCodeInEditor: 'Code im Studio bearbeiten',
      moveUp: 'Nach oben',
      moveDown: 'Nach unten',
      remove: 'Entfernen',
      removeLineTitle: 'Linie löschen',
      resizeSubPaneTitle: 'Ziehen, um Höhe des Unterpanels anzupassen',
      ruler: 'Lineal:',
      barsUnit: 'Bars',
      hintClickHline: 'Auf den Chart klicken, um eine horizontale Linie zu setzen',
      hintClickMeasureEnd: 'Klicken, um den Endpunkt zu setzen',
      hintClickMeasureStart: 'Klicken, um den Startpunkt zu setzen',
      ohlcv: { open: 'E', high: 'H', low: 'T', close: 'S', volume: 'Vol' },
    },
    footer: {
      activeIndicators: 'Aktive Indikatoren:',
      unlimited: '(Unbegrenzt)',
      hideStudio: 'Code-Studio ausblenden',
      openStudio: 'Eigenen Indikator schreiben (Code-Studio öffnen)',
      dataSources: 'Daten: Binance WebSocket (Krypto) & Yahoo Finance (BIST/Global)',
      barsCount: (count) => `${count} Bars`,
    },
    editor: {
      defaultIndicatorName: 'Eigener Indikator',
      customScriptDesc: 'Benutzerdefiniertes Skript aus dem Code-Studio.',
      bannerUpdated: 'Im Chart aktualisiert',
      bannerAdded: 'Zum Chart hinzugefügt',
      bannerAddedCopy: 'Als neue Instanz hinzugefügt',
      bannerSavedToLibrary: 'In Bibliothek gespeichert',
      resizeEditorTitle: 'Ziehen, um Editor-Höhe anzupassen',
      studioTitle: 'Indikator-Code-Studio',
      indicatorNamePlaceholder: 'Indikatorname',
      overlay: 'Im Chart',
      subPane: 'Unterpanel',
      loadTemplate: 'Vorlage laden...',
      applyTitle: 'Skript ausführen und Chart aktualisieren (Cmd/Ctrl + Enter)',
      updateAndRun: 'Aktualisieren & Starten',
      addToChart: 'Zum Chart',
      addAsNewTitle: 'Als neue Instanz hinzufügen, ohne die bestehende zu ändern',
      addAsNew: 'Als Neu hinzu',
      saveToLibraryTitle: 'Skript dauerhaft in meiner Bibliothek speichern',
      save: 'Speichern',
      toggleApiTitle: 'Funktionsreferenz ein-/ausblenden',
      api: 'API',
      closeEditorTitle: 'Editor schließen',
      codePlaceholder: '// Eigenen Indikator hier eingeben... (Ausführen mit Cmd/Ctrl + Enter)',
      errorsFound: (count) =>
        `${count} Fehler gefunden — Klicken, um zur Stelle zu springen`,
      jumpFirstError: (line) => `Zum ersten Fehler (Zeile ${line})`,
      lineCol: (line, col) => `Zeile ${line}:${col}`,
      lineWord: (line) => `Zeile ${line}`,
      statusErrors: (count, lines) => `${count} Fehler (${lines})`,
      statusSuccess: (ms, plots, markers) =>
        `Erfolgreich (${ms} ms) • ${plots} Serien, ${markers} Signalmarker`,
      statusLog: 'Log:',
      statusShortcutHint: 'Kurzbefehl: Cmd/Ctrl + Enter zum sofortigen Anwenden',
      docsHeading: 'Pine Script v6 & JS Unterstützung',
      docsSeriesLabel: 'Serien: open, high, low, close, volume, hl2, hlc3, ohlc4, close[1]',
      docsFunctionsTitle: 'Pine v6 Funktionen (`ta.*`, `array.*`, `str.*`)',
      docsSnippetsTitle: 'Snippets per Klick einfügen',
    },
    watchlist: {
      myList: (count) => `Watchlist (${count})`,
      allMarkets: (count) => `Alle Märkte (${count}+)`,
      openSearchModalTitle: 'Erweiterte Symbolsuche öffnen',
      searchBtn: 'Suche',
      searchPlaceholder: 'Aktie/Krypto suchen (FROTO, SAP, PEPE)...',
      clearSearchTitle: 'Suche leeren',
      allBistInList: (count) => `Alle BIST 100+ in Liste (${count})`,
      addAllBist: (missing) => `Alle BIST-Aktien hinzufügen (+${missing})`,
      colSymbol: 'Symbol',
      colPrice: 'Kurs',
      colChangePct: 'Änd. %',
      openAction: 'Öffnen',
      removeFromListTitle: 'Aus Watchlist entfernen',
      openAndAddTitle: 'Chart öffnen & zur Watchlist hinzufügen',
      emptyWatchlistPrefix: 'Keine Symbole in dieser Kategorie.',
      emptyWatchlistLink: 'Unter „Alle Märkte“',
      emptyWatchlistSuffix: 'können Sie welche auswählen.',
      allMarketResultsTitle: 'Ergebnisse aus allen Märkten (Klicken)',
      noMarketMatchPrefix: 'Kein passendes Marktsymbol gefunden. Für BIST-Aktien Kürzel eingeben (z. B.',
      noMarketMatchOr: 'oder',
      noMarketMatchSuffix: ').',
      searchingRemote: 'Suche auf Yahoo Finance & Binance...',
      showRemainingSymbols: (count) => `Weitere ${count} Symbole anzeigen...`,
      noResultsExample: 'Keine Ergebnisse. Beispiel:',
    },
    symbolModal: {
      title: 'Alle Märkte durchsuchen (BIST • Krypto • US • Devisen & Rohstoffe)',
      subtitle: (cryptoCount) =>
        `Alle Borsa-Istanbul-Aktien (.IS), ${cryptoCount}+ Binance-USDT-Paare und globale Märkte`,
      placeholder: 'Aktien- oder Krypto-Kürzel/-Name eingeben: FROTO, PEPE, NVDA, GOLD...',
      allBistInList: 'Alle BIST in Watchlist',
      addAllBistToList: (missing) => `Alle BIST-Aktien hinzufügen (+${missing})`,
      inListBadge: 'In Liste',
      openChart: 'Chart öffnen',
      openAndWatch: 'Öffnen & Folgen',
      showMore: (count) => `Mehr anzeigen (${count} weitere Symbole)`,
      noResultsPrefix: 'Keine Ergebnisse gefunden. Für BIST-Aktien das Kürzel eingeben (z. B.',
      noResultsOr: 'oder',
      noResultsSuffix: ').',
    },
    indicatorModal: {
      title: 'Indikatoren & Strategien',
      unlimitedBadge: (count) => `Unbegrenzt • Aktiv: ${count}`,
      subtitle:
        'Fügen Sie beliebig viele Instanzen desselben Indikators mit unterschiedlichen Einstellungen hinzu oder schreiben Sie ein eigenes Skript.',
      writeNewIndicator: 'Neues Skript',
      searchPlaceholder: 'Indikator suchen (z. B. EMA, RSI, SuperTrend, Z-Score, Strategie)...',
      noMatch: 'Keine passenden Indikatoren gefunden.',
      createInEditorLink: 'Eigenen Indikator im Code-Studio erstellen →',
      overlayBadge: 'Im Chart',
      subPaneBadge: 'Unterpanel',
      myScriptBadge: 'Mein Skript',
      viewOrCustomizeTitle: 'Code ansehen / anpassen',
      deleteFromLibraryTitle: 'Aus Bibliothek löschen',
      addBtn: 'Hinzufügen',
      settingsTitle: (name) => `Einstellungen: ${name}`,
      displayNameLabel: 'Anzeigename',
      inputParametersHeader: 'Eingabeparameter',
      noParamsNotice:
        'Dieser Indikator hat keine freigegebenen `param(...)`-Eingaben. Sie können ihn direkt im Code-Studio bearbeiten.',
      mainColorOverride: 'Hauptfarbe überschreiben',
      openInCodeEditor: 'Im Code-Studio öffnen',
      doneBtn: 'Fertig',
    },
  },
};
