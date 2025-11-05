import { Injectable } from '@nestjs/common';
import TelegramBot from 'node-telegram-bot-api';

interface UserData {
  name?: string;
  phone?: string;
  location?: { latitude: number; longitude: number };
  step?: string;
  cart?: { name: string; price: number }[];
}

@Injectable()
export class BotService {
  private bot = new TelegramBot(process.env.BOT_TOKEN as string, { polling: true });
  private users = new Map<number, UserData>();

  constructor() {
    // /start bosilganda
    this.bot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;
      const name = msg.from?.first_name || 'mehmon';
      this.users.set(chatId, { name, step: 'menu', cart: [] });

      await this.bot.sendMessage(chatId, `Salom, ${name}! 😊\nMini FastFood botiga xush kelibsiz!`);
      await this.sendMainMenu(chatId);
    });

    // Oddiy xabarlar
    this.bot.on('message', async (msg) => {
      const chatId = msg.chat.id;
      const text = msg.text;
      const user = this.users.get(chatId);
      if (!user || !text) return;

      if (text === '🥤 Ichimliklar') return this.sendDrinksList(chatId);
      if (text === '🍔 Yeguliklar') return this.sendFoodList(chatId);
      if (text === '🍰 Shirinliklar') return this.sendDessertList(chatId);
      if (text === '🛒 Buyurtmani yakunlash') return this.finishOrder(chatId);
      if (text === '⬅️ Ortga') return this.sendMainMenu(chatId);

      // telefon -> location -> done bosqichlari
      if (user.step === 'phone') {
        user.phone = text;
        user.step = 'location';
        await this.bot.sendMessage(chatId, '📍 Endi manzilingizni yuboring (yoki “a” deb yozing):', {
          reply_markup: {
            keyboard: [[{ text: '📍 Manzilni yuborish', request_location: true }]],
            resize_keyboard: true,
            one_time_keyboard: true,
          },
        });
      } else if (user.step === 'location') {
        user.location = msg.location || { latitude: 0, longitude: 0 };
        user.step = 'done';
        await this.bot.sendMessage(
          chatId,
          '✅ Xaridingiz uchun rahmat! 🛵 Buyurtmangiz tez orada yetkaziladi.',
          { reply_markup: { remove_keyboard: true } },
        );
        await this.sendMainMenu(chatId);
      }
    });

    // INLINE tugma "Buyurtma berish"
    this.bot.on('callback_query', async (query) => {
      const chatId = query.message?.chat.id!;
      const data = query.data;
      const user = this.users.get(chatId);
      if (!user) return;

      // Mahsulotni cart ga qo‘shamiz
     const [name, price] = query.data!.split('|');
      user.cart!.push({ name, price: +price });
      await this.bot.answerCallbackQuery(query.id, { text: `${name} savatga qo‘shildi ✅` });

      await this.bot.sendMessage(chatId, `🛒 ${name} savatga qo‘shildi!`, {
        reply_markup: {
          keyboard: [
            [{ text: '🛒 Buyurtmani yakunlash' }],
            [{ text: '⬅️ Ortga' }],
          ],
          resize_keyboard: true,
        },
      });
    });
  }

  // 🍽 Asosiy menyu
  private async sendMainMenu(chatId: number) {
    await this.bot.sendMessage(chatId, '🍽 Kategoriyani tanlang:', {
      reply_markup: {
        keyboard: [
          [{ text: '🍔 Yeguliklar' }, { text: '🥤 Ichimliklar' }],
          [{ text: '🍰 Shirinliklar' }],
        ],
        resize_keyboard: true,
      },
    });
  }

  // 🍔 Yeguliklar
  private async sendFoodList(chatId: number) {
    const foods = [
      { name: '🍔 Burger', price: 5000, desc: 'Go‘sht, pomidor, salat, non', img: 'https://upload.wikimedia.org/wikipedia/commons/0/0b/RedDot_Burger.jpg' },
      { name: '🌭 Hot-dog', price: 5000, desc: 'Sosiska, ketchup, mayonez', img: 'https://upload.wikimedia.org/wikipedia/commons/6/6f/Hotdog.jpg' },
      { name: '🍟 Fri kartoshka', price: 5000, desc: 'Tuzli qovurilgan kartoshka', img: 'https://upload.wikimedia.org/wikipedia/commons/3/3e/French_Fries.jpg' },
      { name: '🍕 Pitsa', price: 5000, desc: 'Kolbasa, pishloq, pomidor', img: 'https://upload.wikimedia.org/wikipedia/commons/d/d3/Supreme_pizza.jpg' },
    ];

    for (const f of foods) {
      await this.bot.sendPhoto(chatId, f.img, {
        caption: `${f.name}\n💰 Narx: ${f.price} so'm\n📋 Tarkibi: ${f.desc}`,
        reply_markup: {
          inline_keyboard: [[{ text: '🛒 Buyurtma berish', callback_data: `${f.name}|${f.price}` }]],
        },
      });
    }
  }

  // 🥤 Ichimliklar
  private async sendDrinksList(chatId: number) {
    const drinks = [
      { name: '🥤 Cola', price: 5000, desc: '0.5L sovuq ichimlik', img: 'https://upload.wikimedia.org/wikipedia/commons/7/7c/Coca-Cola_Bottle.jpg' },
      { name: '🥤 Pepsi', price: 5000, desc: '0.5L gazlangan ichimlik', img: 'https://upload.wikimedia.org/wikipedia/commons/a/a8/Pepsi_can.jpg' },
      { name: '🧃 Fanta', price: 5000, desc: 'Apelsinli ichimlik', img: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/Fanta_Orange_500ml.jpg' },
      { name: '💧 Suv', price: 5000, desc: 'Toza ichimlik suvi', img: 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Water_bottle.jpg' },
    ];

    for (const d of drinks) {
      await this.bot.sendPhoto(chatId, d.img, {
        caption: `${d.name}\n💰 Narx: ${d.price} so'm\n📋 Tarkibi: ${d.desc}`,
        reply_markup: {
          inline_keyboard: [[{ text: '🛒 Buyurtma berish', callback_data: `${d.name}|${d.price}` }]],
        },
      });
    }
  }

  // 🍰 Shirinliklar
  private async sendDessertList(chatId: number) {
    const desserts = [
      { name: '🍰 Qulupnayli pirog', price: 5000, desc: 'Shirin qulupnayli pirog', img: 'https://upload.wikimedia.org/wikipedia/commons/0/02/Chocolate_cake_slice.jpg' },
      { name: '🍩 Ponchik', price: 5000, desc: 'Glazurli ponchik', img: 'https://upload.wikimedia.org/wikipedia/commons/a/a5/Glazed-Donut.jpg' },
      { name: '🍪 Pechenye', price: 5000, desc: 'Vanilinli pechenye', img: 'https://upload.wikimedia.org/wikipedia/commons/6/6f/Cookies.jpg' },
      { name: '🍫 Shokolad', price: 5000, desc: 'Sutli shokolad batonchasi', img: 'https://upload.wikimedia.org/wikipedia/commons/7/70/Milk_chocolate_bar.jpg' },
    ];

    for (const d of desserts) {
      await this.bot.sendPhoto(chatId, d.img, {
        caption: `${d.name}\n💰 Narx: ${d.price} so'm\n📋 Tarkibi: ${d.desc}`,
        reply_markup: {
          inline_keyboard: [[{ text: '🛒 Buyurtma berish', callback_data: `${d.name}|${d.price}` }]],
        },
      });
    }
  }

  // ✅ Yakuniy buyurtma bosilganda
  private async finishOrder(chatId: number) {
    const user = this.users.get(chatId);
    if (!user || !user.cart || user.cart.length === 0) {
      return this.bot.sendMessage(chatId, '🛒 Siz hali mahsulot tanlamadingiz!');
    }

    const total = user.cart.reduce((sum, item) => sum + item.price, 0);
    const orderList = user.cart.map((item) => `• ${item.name} - ${item.price} so'm`).join('\n');

    await this.bot.sendMessage(chatId, `🧾 Buyurtmangiz:\n${orderList}\n\n💰 Umumiy summa: ${total} so'm`);
    user.step = 'phone';

    await this.bot.sendMessage(chatId, '📞 Telefon raqamingizni kiriting:');
  }
}
