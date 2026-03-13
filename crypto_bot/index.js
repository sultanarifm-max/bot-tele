require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');

const token = process.env.TELEGRAM_BOT_TOKEN;
const cmcApiKey = process.env.CMC_API_KEY;

const bot = new TelegramBot(token, {polling: true});

// API Clients
const cmcClient = axios.create({
  baseURL: 'https://pro-api.coinmarketcap.com/v1/',
  headers: { 'X-CMC_PRO_API_KEY': cmcApiKey }
});

const geckoClient = axios.create({ baseURL: 'https://api.coingecko.com/api/v3/' });
const altClient = axios.create({ baseURL: 'https://api.alternative.me/' });

// Helper to format numbers safely
const formatNum = (num, decimals = 2) => {
  if (num === null || num === undefined) return 'N/A';
  return Number(num).toLocaleString('en-US', { maximumFractionDigits: decimals });
};

// 1. /start & 2. /help
const helpMessage = `
🤖 *Crypto Master Bot - 15 Fitur Utama* 🤖

📊 *Harga & Data Dasar*
1. /price <simbol> - Harga, Market Cap & Volume
2. /info <simbol> - Info koin (Website, Deskripsi)
3. /top [jumlah] - Top koin berdasarkan Market Cap (max 20)
4. /global - Metrik Global Kripto dunia saat ini
5. /convert <jumlah> <dari> <ke> - Konversi antar koin (contoh: /convert 100 USDT BTC)

📈 *Tren & Analisa*
6. /trending - Top 7 Koin Trending (CoinGecko)
7. /gainers - Top 10 Koin Naik Tertinggi dalam 24j
8. /losers - Top 10 Koin Turun Terdalam dalam 24j
9. /volume - Top 10 Koin dengan Volume Trading Tertinggi
10. /feargreed - Indeks Market Fear & Greed saat ini

🗂 *Eksplorasi Pasar*
11. /exchanges - Top 5 Bursa Kripto (Exchange) di dunia
12. /search <nama> - Cari kripto berdasarkan nama asli (CoinGecko)

⚙️ *Sistem*
13. /ping - Cek status kehidupan bot
14. /start - Menampilkan menu pembuka
15. /help - Menampilkan pesan panduan ini
`;

bot.onText(/\/(start|help)/, (msg) => {
  bot.sendMessage(msg.chat.id, helpMessage, { parse_mode: 'Markdown' });
});

// 3. /ping
bot.onText(/\/ping/, (msg) => {
  const start = Date.now();
  bot.sendMessage(msg.chat.id, 'Pong! 🏓').then(sent => {
    const diff = Date.now() - start;
    bot.editMessageText(`Pong! 🏓\nBot merespon dalam ${diff}ms.`, {
      chat_id: msg.chat.id,
      message_id: sent.message_id
    });
  });
});

// 4. /price <simbol>
bot.onText(/\/price (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const symbol = match[1].toUpperCase();

  try {
    const response = await cmcClient.get('cryptocurrency/quotes/latest', { params: { symbol: symbol, convert: 'USD' } });
    if (response.data.data[symbol]) {
      const coin = response.data.data[symbol];
      const quote = coin.quote.USD;
      const msgText = `💰 *${coin.name} (${coin.symbol})*\nHarga: $${formatNum(quote.price, 4)}\nMarket Cap: $${formatNum(quote.market_cap)}\nVolume 24j: $${formatNum(quote.volume_24h)}\n\n*Perubahan:*\n1 Jam: ${formatNum(quote.percent_change_1h)}%\n24 Jam: ${formatNum(quote.percent_change_24h)}%\n7 Hari: ${formatNum(quote.percent_change_7d)}%`;
      bot.sendMessage(chatId, msgText, { parse_mode: 'Markdown' });
    }
  } catch (err) {
    bot.sendMessage(chatId, `❌ Koin ${symbol} tidak ditemukan atau terjadi kesalahan.`);
  }
});

// 5. /top [jumlah]
bot.onText(/\/top( \d+)?/, async (msg, match) => {
  const chatId = msg.chat.id;
  let limit = match[1] ? parseInt(match[1].trim()) : 10;
  if(limit > 20) limit = 20;

  try {
    const response = await cmcClient.get('cryptocurrency/listings/latest', { params: { limit: limit, convert: 'USD', sort: 'market_cap' } });
    let text = `🏆 *Top ${limit} Cryptocurrency by Market Cap*\n\n`;
    response.data.data.forEach((c, idx) => {
      text += `${idx + 1}. *${c.name} (${c.symbol})*: $${formatNum(c.quote.USD.price, 4)} (${formatNum(c.quote.USD.percent_change_24h)}%)\n`;
    });
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch (err) {
    bot.sendMessage(chatId, `❌ Gagal mengambil data ranking.`);
  }
});

// 6. /global
bot.onText(/\/global/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const response = await cmcClient.get('global-metrics/quotes/latest', { params: { convert: 'USD' } });
    const data = response.data.data;
    const msgText = `🌍 *Global Crypto Market (CMC)*\n\nTotal Market Cap: $${formatNum(data.quote.USD.total_market_cap)}\nTotal Volume: $${formatNum(data.quote.USD.total_volume_24h)}\nKoin Aktif: ${formatNum(data.active_cryptocurrencies, 0)}\n\n*Dominance:*\nBTC: ${formatNum(data.btc_dominance)}%\nETH: ${formatNum(data.eth_dominance)}%`;
    bot.sendMessage(chatId, msgText, { parse_mode: 'Markdown' });
  } catch(err) {
    bot.sendMessage(chatId, '❌ Gagal mengambil data metrik global.');
  }
});

// 7. /info <simbol>
bot.onText(/\/info (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const symbol = match[1].toUpperCase();

  try {
    const response = await cmcClient.get('cryptocurrency/info', { params: { symbol: symbol } });
    if (response.data.data[symbol]) {
      const coinData = response.data.data[symbol][0] || response.data.data[symbol];
      const desc = coinData.description ? coinData.description.slice(0, 300) + '...' : '-';
      const web = coinData.urls.website[0] || '-';
      const tg = coinData.urls.chat[0] || '-';
      
      const msgText = `ℹ️ *Info: ${coinData.name} (${coinData.symbol})*\nDiluncurkan: ${coinData.date_added.split('T')[0]}\n\n*Tentang:*\n${desc}\n\n*Links:*\nWeb: ${web}\nChat: ${tg}`;
      bot.sendMessage(chatId, msgText, { parse_mode: 'Markdown' });
    }
  } catch(err) {
    bot.sendMessage(chatId, `❌ Info untuk koin ${symbol} tidak ditemukan.`);
  }
});

// 8. /trending (CoinGecko)
bot.onText(/\/trending/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const response = await geckoClient.get('search/trending');
    const coins = response.data.coins.slice(0, 7);
    let text = '🔥 *Top 7 Trending (CoinGecko)*\n\n';
    coins.forEach((c, idx) => {
      text += `${idx + 1}. ${c.item.name} (${c.item.symbol})\n`;
    });
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch (err) {
    bot.sendMessage(chatId, '❌ Gagal mengambil data trending.');
  }
});

// 9. /gainers & 10. /losers & 11. /volume (CMC Listings)
bot.onText(/\/(gainers|losers|volume)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const command = match[1]; // gainers, losers, volume

  try {
    // Ambil top 100 koin lalu urutkan sesuai kebutuhan
    const response = await cmcClient.get('cryptocurrency/listings/latest', { params: { limit: 100, convert: 'USD' } });
    let data = response.data.data;

    let text = '';
    if (command === 'gainers') {
      data = data.sort((a,b) => b.quote.USD.percent_change_24h - a.quote.USD.percent_change_24h).slice(0, 10);
      text = `🚀 *Top 10 Gainers (24h) dari Top 100 Koin*\n\n`;
    } else if (command === 'losers') {
      data = data.sort((a,b) => a.quote.USD.percent_change_24h - b.quote.USD.percent_change_24h).slice(0, 10);
      text = `🩸 *Top 10 Losers (24h) dari Top 100 Koin*\n\n`;
    } else if (command === 'volume') {
      data = data.sort((a,b) => b.quote.USD.volume_24h - a.quote.USD.volume_24h).slice(0, 10);
      text = `🌊 *Top 10 Koin dengan Volume Tertinggi*\n\n`;
    }

    data.forEach((c, idx) => {
      if (command === 'volume') {
        text += `${idx + 1}. *${c.symbol}* - $${formatNum(c.quote.USD.volume_24h)}\n`;
      } else {
        const arrow = command === 'gainers' ? '+' : '';
        text += `${idx + 1}. *${c.symbol}*: $${formatNum(c.quote.USD.price, 4)} (${arrow}${formatNum(c.quote.USD.percent_change_24h)}%)\n`;
      }
    });
    
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch (err) {
    bot.sendMessage(chatId, `❌ Gagal memproses data ${command}.`);
  }
});

// 12. /convert <jumlah> <dari> <ke>
bot.onText(/\/convert ([\d.]+) ([A-Za-z]+) ([A-Za-z]+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const amount = parseFloat(match[1]);
  const fromSymbol = match[2].toUpperCase();
  const toSymbol = match[3].toUpperCase();

  try {
    // We use quotes endpoint for multiple symbols
    const response = await cmcClient.get('cryptocurrency/quotes/latest', { 
      params: { symbol: `${fromSymbol},${toSymbol}`, convert: 'USD' } 
    });
    
    const data = response.data.data;
    if (data[fromSymbol] && data[toSymbol]) {
      const priceFrom = data[fromSymbol].quote.USD.price;
      const priceTo = data[toSymbol].quote.USD.price;
      const convertedValue = (amount * priceFrom) / priceTo;
      
      const text = `💱 *Konversi Kripto*\n\n${formatNum(amount, 6)} ${fromSymbol} = *${formatNum(convertedValue, 6)} ${toSymbol}*`;
      bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
    } else {
      bot.sendMessage(chatId, `❌ Salah satu simbol (${fromSymbol} atau ${toSymbol}) tidak ditemukan.`);
    }
  } catch (err) {
    bot.sendMessage(chatId, `❌ Gagal melakukan konversi.`);
  }
});

// 13. /feargreed (Alternative.me)
bot.onText(/\/feargreed/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const response = await altClient.get('fng/');
    const data = response.data.data[0];
    const text = `🎭 *Fear & Greed Index*\n\nNilai: *${data.value}*\nStatus: *${data.value_classification}*\n\n_(Diperbarui: Harian)_`;
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch (err) {
    bot.sendMessage(chatId, '❌ Gagal mengambil data Fear & Greed.');
  }
});

// 14. /exchanges (CoinGecko)
bot.onText(/\/exchanges/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const response = await geckoClient.get('exchanges', { params: { per_page: 5, page: 1 } });
    let text = '🏛 *Top 5 Exchanges (Berdasarkan Skor Kepercayaan)*\n\n';
    response.data.forEach((ex, idx) => {
      text += `${idx + 1}. *${ex.name}* (Skor: ${ex.trust_score})\nVol 24h: $${formatNum(ex.trade_volume_24h_btc)} BTC\n`;
    });
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch (err) {
    bot.sendMessage(chatId, '❌ Gagal mengambil data Exchanges.');
  }
});

// 15. /search <nama>
bot.onText(/\/search (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const query = match[1];
  try {
    const response = await geckoClient.get('search', { params: { query: query } });
    const coins = response.data.coins.slice(0, 5);
    
    if (coins.length === 0) {
      return bot.sendMessage(chatId, `❌ Tidak menemukan koin dengan nama "${query}"`);
    }

    let text = `🔍 *Hasil Pencarian: "${query}"*\n\n`;
    coins.forEach((c, idx) => {
      text += `${idx + 1}. *${c.name}* (${c.symbol}) - Rank: ${c.market_cap_rank || '-'}\n`;
    });
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch(err) {
    bot.sendMessage(chatId, '❌ Gagal mencari koin.');
  }
});

console.log('Crypto Bot (15 Fitur) sedang berjalan...');
