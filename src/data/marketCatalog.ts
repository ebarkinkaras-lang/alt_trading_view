import type { SymbolCategory, SymbolInfo } from '../types/market';

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9.=^/ ]/g, ' ')
    .trim();
}

function bist(code: string, name: string): SymbolInfo {
  const clean = code.toUpperCase().replace('.IS', '');
  return {
    symbol: `${clean}.IS`,
    displaySymbol: clean,
    name,
    source: 'yahoo',
    category: 'BIST',
    currency: 'TRY',
  };
}

function crypto(base: string, name: string): SymbolInfo {
  const clean = base.toUpperCase().endsWith('USDT')
    ? base.toUpperCase()
    : `${base.toUpperCase()}USDT`;
  return {
    symbol: clean,
    displaySymbol: clean,
    name: `${name} / Tether US`,
    source: 'binance',
    category: 'Kripto',
    currency: 'USDT',
  };
}

function us(ticker: string, name: string): SymbolInfo {
  return {
    symbol: ticker.toUpperCase(),
    displaySymbol: ticker.toUpperCase(),
    name,
    source: 'yahoo',
    category: 'ABD Hisseleri',
    currency: 'USD',
  };
}

function fx(symbol: string, displaySymbol: string, name: string, currency = 'USD'): SymbolInfo {
  return {
    symbol,
    displaySymbol,
    name,
    source: 'yahoo',
    category: 'Döviz & Emtia',
    currency,
  };
}

export const BIST_CATALOG: SymbolInfo[] = [
  // Endeksler
  bist('XU100', 'BIST 100 Endeksi'),
  bist('XU030', 'BIST 30 Endeksi'),
  bist('XBANK', 'BIST Bankacılık Endeksi'),
  bist('XUSIN', 'BIST Sınai Endeksi'),

  // Banka, Holding & Finans
  bist('GARAN', 'Garanti BBVA'),
  bist('AKBNK', 'Akbank'),
  bist('YKBNK', 'Yapı Kredi Bankası'),
  bist('ISCTR', 'İş Bankası (C)'),
  bist('VAKBN', 'VakıfBank'),
  bist('HALKB', 'Halkbank'),
  bist('TSKB', 'TSKB'),
  bist('SKBNK', 'Şekerbank'),
  bist('ALBRK', 'Albaraka Türk'),
  bist('KCHOL', 'Koç Holding'),
  bist('SAHOL', 'Sabancı Holding'),
  bist('DOHOL', 'Doğan Holding'),
  bist('AGHOL', 'Anadolu Grubu Holding'),
  bist('ALARK', 'Alarko Holding'),
  bist('ECZYT', 'Eczacıbaşı Yatırım'),
  bist('BERA', 'Bera Holding'),
  bist('TKFEN', 'Tekfen Holding'),
  bist('GSDHO', 'GSD Holding'),
  bist('ISMEN', 'İş Yatırım Menkul Değerler'),
  bist('INFO', 'İnfo Yatırım'),
  bist('TURSG', 'Türkiye Sigorta'),
  bist('ANSGR', 'Anadolu Sigorta'),
  bist('AGESA', 'AgeSA Hayat ve Emeklilik'),
  bist('ANHYT', 'Anadolu Hayat Emeklilik'),

  // Havacılık, Ulaştırma & Savunma
  bist('THYAO', 'Türk Hava Yolları'),
  bist('PGSUS', 'Pegasus Hava Taşımacılığı'),
  bist('TAVHL', 'TAV Havalimanları'),
  bist('CLEBI', 'Çelebi Hava Servisi'),
  bist('RYSAS', 'Reysaş Taşımacılık'),
  bist('PASEU', 'Pasifik Eurasia Lojistik'),
  bist('GRSEL', 'Gür-Sel Turizm Taşımacılık'),
  bist('BEYAZ', 'Beyaz Filo'),
  bist('ASELS', 'Aselsan Elektronik'),
  bist('SDTTR', 'SDT Uzay ve Savunma'),
  bist('ALTNY', 'Altınay Savunma Teknolojileri'),
  bist('ONRYT', 'Onur Yüksek Teknoloji'),
  bist('PAPIL', 'Papilon Savunma'),

  // Enerji, Yenilenebilir & Elektrik
  bist('TUPRS', 'Tüpraş Türkiye Petrol Rafinerileri'),
  bist('ASTOR', 'Astor Enerji'),
  bist('EUPWR', 'Europower Enerji'),
  bist('GESAN', 'Girişim Elektrik'),
  bist('SMRTG', 'Smart Güneş Enerjisi'),
  bist('CWENE', 'CW Enerji'),
  bist('YEOTK', 'YEO Teknoloji Enerji'),
  bist('KONTR', 'Kontrolmatik Teknoloji'),
  bist('ALFAS', 'Alfa Solar Enerji'),
  bist('ENJSA', 'Enerjisa Enerji'),
  bist('AKSEN', 'Aksa Enerji'),
  bist('AKENR', 'Akenerji'),
  bist('ODAS', 'Odaş Elektrik'),
  bist('ZOREN', 'Zorlu Enerji'),
  bist('GWIND', 'Galata Wind Enerji'),
  bist('AYDEM', 'Aydem Yenilenebilir Enerji'),
  bist('MAGEN', 'Margün Enerji'),
  bist('CANTE', 'Çan2 Termik'),
  bist('SAYAS', 'Say Yenilenebilir Enerji'),
  bist('ENERY', 'Enerya Enerji'),
  bist('IZENR', 'İzdemir Enerji'),
  bist('TATEN', 'Tatlıpınar Enerji'),
  bist('KARYE', 'Kartal Yenilenebilir Enerji'),
  bist('HUNER', 'Hun Yenilenebilir Enerji'),
  bist('NATEN', 'Naturel Enerji'),
  bist('ESEN', 'Esenboğa Elektrik'),
  bist('BIOEN', 'Biotrend Çevre ve Enerji'),

  // Otomotiv & Yan Sanayi
  bist('FROTO', 'Ford Otosan'),
  bist('TOASO', 'Tofaş Oto Fabrikaları'),
  bist('DOAS', 'Doğuş Otomotiv'),
  bist('TTRAK', 'Türk Traktör'),
  bist('OTKAR', 'Otokar'),
  bist('TMSN', 'Tümosan Motor ve Traktör'),
  bist('KARSN', 'Karsan Otomotiv'),
  bist('ASUZU', 'Anadolu Isuzu'),
  bist('BRISA', 'Brisa Bridgestone Sabancı'),
  bist('GOODY', 'Goodyear Lastikleri'),
  bist('EGEEN', 'Ege Endüstri'),
  bist('JANTS', 'Jantsa Jant Sanayi'),
  bist('BFREN', 'Bosch Fren Sistemleri'),
  bist('PARSN', 'Parsan Makina Parçaları'),
  bist('KORDS', 'Kordsa Teknik Tekstil'),

  // Demir-Çelik, Maden, Çimento & Sanayi
  bist('EREGL', 'Erdemir Ereğli Demir ve Çelik'),
  bist('KRDMD', 'Kardemir (D)'),
  bist('ISDMR', 'İskenderun Demir ve Çelik'),
  bist('BRSAN', 'Borusan Birleşik Boru Fabrikaları'),
  bist('CEMTS', 'Çemtaş Çelik Makina'),
  bist('IZMDC', 'İzmir Demir Çelik'),
  bist('KCAER', 'Kocaer Çelik'),
  bist('SARKY', 'Sarkuysan Elektrolitik Bakır'),
  bist('KOZAL', 'Koza Altın İşletmeleri'),
  bist('KOZAA', 'Koza Anadolu Metal'),
  bist('IPEKE', 'İpek Doğal Enerji'),
  bist('CVKMD', 'CVK Maden İşletmeleri'),
  bist('PRKME', 'Park Elektrik Madencilik'),
  bist('OYAKC', 'OYAK Çimento'),
  bist('CIMSA', 'Çimsa Çimento'),
  bist('AKCNS', 'Akçansa Çimento'),
  bist('BUCIM', 'Bursa Çimento'),
  bist('BTCIM', 'Batıçim Batı Anadolu Çimento'),
  bist('NUHCM', 'Nuh Çimento'),
  bist('LMKDC', 'Limak Doğu Anadolu Çimento'),
  bist('BOBET', 'Boğaziçi Beton'),
  bist('AFYON', 'Afyon Çimento'),
  bist('KONYA', 'Konya Çimento'),

  // Kimya, Petrokimya, Gübre & Cam
  bist('SASA', 'SASA Polyester Sanayi'),
  bist('PETKM', 'Petkim Petrokimya'),
  bist('HEKTS', 'Hektaş Ticaret'),
  bist('GUBRF', 'Gübre Fabrikaları'),
  bist('BAGFS', 'Bagfaş Bandırma Gübre'),
  bist('EGGUB', 'Ege Gübre'),
  bist('SISE', 'Şişecam Türkiye Şişe ve Cam'),
  bist('AKSA', 'Aksa Akrilik Kimya'),
  bist('ALKIM', 'Alkim Alkali Kimya'),
  bist('KMPUR', 'Kimteks Poliüretan'),
  bist('QUAGR', 'QUA Granite'),
  bist('KLKIM', 'Kalekim Kimyevi Maddeler'),
  bist('BIENY', 'Bien Yapı Ürünleri'),
  bist('KLSER', 'Kaleseramik'),
  bist('EGEPO', 'Nasmed Özel Sağlık / Egeplast'),

  // Perakende, Gıda, İçecek & Tekstil
  bist('BIMAS', 'BİM Birleşik Mağazalar'),
  bist('MGROS', 'Migros Ticaret'),
  bist('SOKM', 'Şok Marketler'),
  bist('CRFSA', 'CarrefourSA'),
  bist('BIZIM', 'Bizim Toptan'),
  bist('MAVI', 'Mavi Giyim'),
  bist('VAKKO', 'Vakko Tekstil'),
  bist('DESA', 'Desa Deri'),
  bist('SUWEN', 'Suwen Tekstil'),
  bist('EBEBK', 'Ebebek Mağazacılık'),
  bist('AEFES', 'Anadolu Efes'),
  bist('CCOLA', 'Coca-Cola İçecek'),
  bist('ULKER', 'Ülker Bisküvi'),
  bist('TUKAS', 'Tukaş Gıda'),
  bist('TATGD', 'Tat Gıda'),
  bist('YYLGD', 'Yayla Agro Gıda'),
  bist('KRVGD', 'Kervan Gıda'),
  bist('TABGD', 'TAB Gıda Sanayi'),
  bist('ATAKP', 'Atakey Patates'),
  bist('OBAMS', 'Oba Makarnacılık'),
  bist('KAYSE', 'Kayseri Şeker'),
  bist('PETUN', 'Pınar Et ve Un'),
  bist('PNSUT', 'Pınar Süt'),
  bist('BANVT', 'Banvit Bandırma Vitaminli Yem'),
  bist('FADE', 'Fade Gıda'),

  // Teknoloji, Yazılım & Telekom
  bist('TCELL', 'Turkcell İletişim'),
  bist('TTKOM', 'Türk Telekom'),
  bist('MIATK', 'MIA Teknoloji'),
  bist('REEDR', 'Reeder Teknoloji'),
  bist('ARDYZ', 'ARD Grup Bilişim'),
  bist('LOGO', 'Logo Yazılım'),
  bist('INDES', 'İndeks Bilgisayar'),
  bist('ARENA', 'Arena Bilgisayar'),
  bist('KFEIN', 'Kafein Yazılım'),
  bist('SMART', 'Smartiks Yazılım'),
  bist('VBTYZ', 'VBT Yazılım'),
  bist('FONET', 'Fonet Bilgi Teknolojileri'),
  bist('NETAS', 'Netaş Telekomünikasyon'),
  bist('KAREL', 'Karel Elektronik'),
  bist('LINK', 'Link Bilgisayar'),
  bist('PENTA', 'Penta Teknoloji'),
  bist('INGRM', 'Ingram Micro Bilişim'),
  bist('ATATP', 'ATP Ticari Bilgisayar'),
  bist('FORTE', 'Forte Bilgi İletişim'),
  bist('AGROT', 'Agrotech Yüksek Teknoloji'),
  bist('BINHO', '1000 Yatırımlar Holding'),
  bist('MOBTL', 'Mobiltel İletişim'),
  bist('AZTEK', 'Aztek Teknoloji'),
  bist('HITIT', 'Hitit Bilgisayar'),
  bist('MTRKS', 'Matriks Bilgi Dağıtım'),

  // Beyaz Eşya, İnşaat, GYO & Sağlık
  bist('ARCLK', 'Arçelik'),
  bist('VESBE', 'Vestel Beyaz Eşya'),
  bist('VESTL', 'Vestel Elektronik'),
  bist('YATAS', 'Yataş Yatak ve Yorgan'),
  bist('DGNMO', 'Doğanlar Mobilya'),
  bist('ENKAI', 'Enka İnşaat'),
  bist('EKGYO', 'Emlak Konut GYO'),
  bist('ISGYO', 'İş GYO'),
  bist('TRGYO', 'Torunlar GYO'),
  bist('SNGYO', 'Sinpaş GYO'),
  bist('ZRGYO', 'Ziraat GYO'),
  bist('KZBGY', 'Kızılbük GYO'),
  bist('AKFGY', 'Akfen GYO'),
  bist('MPARK', 'MLP Sağlık (Medical Park)'),
  bist('LKMNH', 'Lokman Hekim Sağlık'),
  bist('TNZTP', 'Tapdi Oksijen (Tınaztepe)'),
  bist('SELEC', 'Selçuk Ecza Deposu'),
  bist('GENIL', 'Gen İlaç ve Sağlık'),
  bist('DEVA', 'Deva Holding'),
  bist('ECILC', 'Eczacıbaşı İlaç'),
];

export const CRYPTO_CATALOG: SymbolInfo[] = [
  crypto('BTC', 'Bitcoin'),
  crypto('ETH', 'Ethereum'),
  crypto('SOL', 'Solana'),
  crypto('BNB', 'BNB'),
  crypto('XRP', 'Ripple'),
  crypto('ADA', 'Cardano'),
  crypto('AVAX', 'Avalanche'),
  crypto('DOGE', 'Dogecoin'),
  crypto('DOT', 'Polkadot'),
  crypto('LINK', 'Chainlink'),
  crypto('SUI', 'Sui'),
  crypto('PEPE', 'Pepe'),
  crypto('SHIB', 'Shiba Inu'),
  crypto('TON', 'Toncoin'),
  crypto('TRX', 'TRON'),
  crypto('NEAR', 'NEAR Protocol'),
  crypto('APT', 'Aptos'),
  crypto('ARB', 'Arbitrum'),
  crypto('OP', 'Optimism'),
  crypto('INJ', 'Injective'),
  crypto('RENDER', 'Render'),
  crypto('FET', 'Artificial Superintelligence Alliance'),
  crypto('TIA', 'Celestia'),
  crypto('SEI', 'Sei'),
  crypto('WIF', 'dogwifhat'),
  crypto('BONK', 'Bonk'),
  crypto('FLOKI', 'FLOKI'),
  crypto('FIL', 'Filecoin'),
  crypto('ATOM', 'Cosmos'),
  crypto('LTC', 'Litecoin'),
  crypto('BCH', 'Bitcoin Cash'),
  crypto('ETC', 'Ethereum Classic'),
  crypto('UNI', 'Uniswap'),
  crypto('AAVE', 'Aave'),
  crypto('MKR', 'Maker'),
  crypto('LDO', 'Lido DAO'),
  crypto('ICP', 'Internet Computer'),
  crypto('STX', 'Stacks'),
  crypto('IMX', 'Immutable'),
  crypto('GALA', 'Gala'),
  crypto('SAND', 'The Sandbox'),
  crypto('MANA', 'Decentraland'),
  crypto('AXS', 'Axie Infinity'),
  crypto('APE', 'ApeCoin'),
  crypto('ALGO', 'Algorand'),
  crypto('VET', 'VeChain'),
  crypto('HBAR', 'Hedera'),
  crypto('KAS', 'Kaspa'),
  crypto('JUP', 'Jupiter'),
  crypto('ENA', 'Ethena'),
  crypto('WLD', 'Worldcoin'),
  crypto('PENDLE', 'Pendle'),
  crypto('ONDO', 'Ondo'),
  crypto('TAO', 'Bittensor'),
  crypto('PAXG', 'PAX Gold'),
];

export const US_CATALOG: SymbolInfo[] = [
  us('NVDA', 'NVIDIA Corp.'),
  us('AAPL', 'Apple Inc.'),
  us('TSLA', 'Tesla Inc.'),
  us('MSFT', 'Microsoft Corp.'),
  us('AMZN', 'Amazon.com Inc.'),
  us('META', 'Meta Platforms Inc.'),
  us('GOOGL', 'Alphabet Inc. (Class A)'),
  us('AMD', 'Advanced Micro Devices'),
  us('NFLX', 'Netflix Inc.'),
  us('AVGO', 'Broadcom Inc.'),
  us('PLTR', 'Palantir Technologies'),
  us('COIN', 'Coinbase Global Inc.'),
  us('MSTR', 'Strategy (MicroStrategy)'),
  us('SMCI', 'Super Micro Computer'),
  us('ARM', 'Arm Holdings plc'),
  us('INTC', 'Intel Corp.'),
  us('QCOM', 'Qualcomm Inc.'),
  us('MU', 'Micron Technology'),
  us('TSM', 'Taiwan Semiconductor (TSMC)'),
  us('ASML', 'ASML Holding'),
  us('ORCL', 'Oracle Corp.'),
  us('CRM', 'Salesforce Inc.'),
  us('ADBE', 'Adobe Inc.'),
  us('UBER', 'Uber Technologies'),
  us('ABNB', 'Airbnb Inc.'),
  us('SHOP', 'Shopify Inc.'),
  us('PYPL', 'PayPal Holdings'),
  us('SNOW', 'Snowflake Inc.'),
  us('PANW', 'Palo Alto Networks'),
  us('CRWD', 'CrowdStrike Holdings'),
  us('JPM', 'JPMorgan Chase & Co.'),
  us('BAC', 'Bank of America'),
  us('GS', 'Goldman Sachs Group'),
  us('V', 'Visa Inc.'),
  us('MA', 'Mastercard Inc.'),
  us('LLY', 'Eli Lilly and Co.'),
  us('UNH', 'UnitedHealth Group'),
  us('JNJ', 'Johnson & Johnson'),
  us('PFE', 'Pfizer Inc.'),
  us('WMT', 'Walmart Inc.'),
  us('COST', 'Costco Wholesale'),
  us('HD', 'Home Depot Inc.'),
  us('KO', 'Coca-Cola Co.'),
  us('PEP', 'PepsiCo Inc.'),
  us('MCD', "McDonald's Corp."),
  us('NKE', 'Nike Inc.'),
  us('DIS', 'Walt Disney Co.'),
  us('BA', 'Boeing Co.'),
  us('XOM', 'Exxon Mobil Corp.'),
  us('CVX', 'Chevron Corp.'),
  us('SPY', 'SPDR S&P 500 ETF Trust'),
  us('QQQ', 'Invesco QQQ Trust (Nasdaq-100)'),
  us('IWM', 'iShares Russell 2000 ETF'),
  us('DIA', 'SPDR Dow Jones Industrial ETF'),
  us('SOXX', 'iShares Semiconductor ETF'),
];

export const FOREX_COMMODITY_CATALOG: SymbolInfo[] = [
  fx('USDTRY=X', 'USD/TRY', 'ABD Doları / Türk Lirası', 'TRY'),
  fx('EURTRY=X', 'EUR/TRY', 'Euro / Türk Lirası', 'TRY'),
  fx('GBPTRY=X', 'GBP/TRY', 'İngiliz Sterlini / Türk Lirası', 'TRY'),
  fx('CHFTRY=X', 'CHF/TRY', 'İsviçre Frangı / Türk Lirası', 'TRY'),
  fx('EURUSD=X', 'EUR/USD', 'Euro / ABD Doları', 'USD'),
  fx('GBPUSD=X', 'GBP/USD', 'İngiliz Sterlini / ABD Doları', 'USD'),
  fx('USDJPY=X', 'USD/JPY', 'ABD Doları / Japon Yeni', 'JPY'),
  fx('GC=F', 'XAU/USD', 'Ons Altın Vadeli', 'USD'),
  fx('SI=F', 'XAG/USD', 'Ons Gümüş Vadeli', 'USD'),
  fx('BZ=F', 'BRENT', 'Brent Ham Petrol', 'USD'),
  fx('CL=F', 'WTI', 'WTI Ham Petrol', 'USD'),
  fx('NG=F', 'NATGAS', 'Doğalgaz Vadeli', 'USD'),
  fx('HG=F', 'COPPER', 'Bakır Vadeli', 'USD'),
  fx('^GSPC', 'SPX', 'S&P 500 Endeksi', 'USD'),
  fx('^IXIC', 'IXIC', 'Nasdaq Composite Endeksi', 'USD'),
  fx('^DJI', 'DJI', 'Dow Jones Industrial Average', 'USD'),
  fx('^VIX', 'VIX', 'CBOE Volatilite Endeksi (Korku Endeksi)', 'USD'),
  fx('^GDAXI', 'DAX', 'DAX 40 Almanya Endeksi', 'EUR'),
];

export const MARKET_CATALOG: SymbolInfo[] = (() => {
  const seen = new Set<string>();
  const all: SymbolInfo[] = [];
  for (const item of [
    ...BIST_CATALOG,
    ...CRYPTO_CATALOG,
    ...US_CATALOG,
    ...FOREX_COMMODITY_CATALOG,
  ]) {
    if (!seen.has(item.symbol)) {
      seen.add(item.symbol);
      all.push(item);
    }
  }
  return all;
})();

export function matchesSymbolQuery(sym: SymbolInfo, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  const hay = normalizeSearchText(`${sym.displaySymbol} ${sym.symbol} ${sym.name}`);
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((t) => hay.includes(t));
}

export function filterMarketCatalog(
  query: string,
  category: 'Tümü' | SymbolCategory = 'Tümü',
  extraSymbols: SymbolInfo[] = []
): SymbolInfo[] {
  const seen = new Set<string>();
  const combined: SymbolInfo[] = [];
  for (const s of [...MARKET_CATALOG, ...extraSymbols]) {
    if (!seen.has(s.symbol)) {
      seen.add(s.symbol);
      combined.push(s);
    }
  }
  return combined.filter((s) => {
    if (category !== 'Tümü' && s.category !== category) return false;
    return matchesSymbolQuery(s, query);
  });
}
