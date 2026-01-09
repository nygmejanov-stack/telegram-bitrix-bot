require('dotenv').config();
const { Telegraf } = require('telegraf');
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);
const bitrixUrl = process.env.BITRIX_WEBHOOK_URL;

function parseMessage(text) {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);

  const date = lines[0]; // 10.01.2026
  const time = lines[1].split(' ')[0]; // 15:30 (если захочешь вернуть)
  const comment = lines.find(line => line.toLowerCase().includes('minivan'));
  const from = lines.find(line => line.includes('Hotel'));
  const to = lines.find(line => line.toLowerCase().includes('airport'));
  const priceLine = lines.find(line => line.includes('KZT'));
  const rideId = lines.find(line => line.toLowerCase().includes('ride'));

  const priceParts = priceLine.split(' ');
  const priceAmount = parseInt(priceParts[0].replace(/\D/g, '') + (priceParts[1] || ''));
  const currency = priceParts[2] || 'KZT';

  return {
    date, // 👈 оставляем только дату
    comment,
    from,
    to,
    price: priceAmount,
    currency,
    fullMessage: text,
    rideId
  };
}

bot.on('text', async (ctx) => {
  const msg = ctx.message;
  const messageText = msg.text.trim();

  // 🛡️ Фильтр: если сообщение начинается с "/", игнорируем
  if (messageText.startsWith('/')) {
    console.log('Команда Telegram, пропускаем:', messageText);
    return;
  }


  const parsed = parseMessage(messageText);

  console.log(`Создаём сделку: Заявка от Iway LLP`);

  try {
    const response = await fetch(bitrixUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          TITLE: "Заявка от Iway LLP",
          COMMENTS: parsed.fullMessage,
          UF_CRM_1763999030: parsed.date,           // ✅ только дата
          UF_CRM_1763999064: parsed.from,
          UF_CRM_1763999735: parsed.to,
          OPPORTUNITY: parsed.price,
          CURRENCY_ID: parsed.currency,
          STAGE_ID: 'NEW',
          OPENED: 'Y',
          ASSIGNED_BY_ID: 1
        }
      })
    });

    const result = await response.json();
    console.log('Ответ от Bitrix:', result);
  } catch (err) {
    console.error('Ошибка при создании сделки:', err);
  }
});

bot.launch();
console.log('🤖 Бот запущен и ждёт сообщений...');
