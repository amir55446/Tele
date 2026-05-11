// ============================================================
//   بوت متجر تيليجرام - بيع البوتات بالنقاط
// ============================================================

require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const db = require('./database');

const TOKEN  = process.env.BOT_TOKEN;
const OWNER  = parseInt(process.env.OWNER_ID);
const bot    = new TelegramBot(TOKEN, { polling: true });

console.log('════════════════════════════════════════');
console.log('   🤖 بوت المتجر شغال!');
console.log('════════════════════════════════════════');

// ============================================================
// 🛠️  مساعدات
// ============================================================
const isOwner  = (id) => id === OWNER;
const isAdmin  = (id) => isOwner(id) || db.isAdmin(id);

function mainMenu(userId) {
  const admin = isAdmin(userId);
  const keys = [
    [{ text: '🛒 المتجر' }, { text: '💰 نقاطي' }],
    [{ text: '📦 مشترياتي' }, { text: '👤 حسابي' }],
    [{ text: 'ℹ️ مساعدة' }],
  ];
  if (admin) keys.push([{ text: '⚙️ لوحة الأدمن' }]);
  return { reply_markup: { keyboard: keys, resize_keyboard: true } };
}

function adminMenu() {
  return {
    reply_markup: {
      keyboard: [
        [{ text: '📦 إدارة المنتجات' }, { text: '👥 إدارة الأعضاء' }],
        [{ text: '💎 إدارة النقاط' },   { text: '📊 إحصائيات' }],
        [{ text: '📢 إرسال رسالة جماعية' }],
        [{ text: '🔙 القائمة الرئيسية' }],
      ],
      resize_keyboard: true,
    },
  };
}

// ============================================================
// /start
// ============================================================
bot.onText(/\/start/, (msg) => {
  const { id, first_name, username } = msg.from;
  db.addUser(id, first_name, username);

  bot.sendMessage(id,
    `👋 أهلاً *${first_name}* في متجر البوتات!\n\n` +
    `🤖 هنا تقدر تشتري أفضل البوتات بالنقاط\n` +
    `💰 رصيدك الحالي: *${db.getPoints(id)} نقطة*\n\n` +
    `اختار من القائمة 👇`,
    { parse_mode: 'Markdown', ...mainMenu(id) }
  );
});

// ============================================================
// القائمة الرئيسية
// ============================================================
bot.on('message', async (msg) => {
  if (!msg.text || msg.text.startsWith('/')) return;
  const id   = msg.from.id;
  const text = msg.text.trim();
  db.addUser(id, msg.from.first_name, msg.from.username);

  // ─── المتجر ───
  if (text === '🛒 المتجر') {
    const products = db.getProducts();
    if (products.length === 0) {
      return bot.sendMessage(id, '📭 المتجر فاضي دلوقتي، ارجع تاني لاحقاً!');
    }
    for (const p of products) {
      const btn = [[{ text: `🛒 شراء بـ ${p.price} نقطة`, callback_data: `buy_${p.id}` }]];
      await bot.sendMessage(id,
        `📦 *${p.name}*\n\n` +
        `📝 ${p.description}\n\n` +
        `💰 السعر: *${p.price} نقطة*\n` +
        `📊 المتاح: ${p.stock < 0 ? '♾️ غير محدود' : p.stock + ' قطعة'}`,
        { parse_mode: 'Markdown', reply_markup: { inline_keyboard: btn } }
      );
    }
    return;
  }

  // ─── نقاطي ───
  if (text === '💰 نقاطي') {
    const pts = db.getPoints(id);
    return bot.sendMessage(id,
      `💰 *رصيدك الحالي*\n\n` +
      `✨ *${pts} نقطة*\n\n` +
      `للشحن تواصل مع الأدمن 👨‍💼`,
      { parse_mode: 'Markdown' }
    );
  }

  // ─── مشترياتي ───
  if (text === '📦 مشترياتي') {
    const orders = db.getUserOrders(id);
    if (orders.length === 0) {
      return bot.sendMessage(id, '📭 ماعندكش مشتريات لحد دلوقتي!');
    }
    let txt = '📦 *مشترياتك:*\n\n';
    orders.forEach((o, i) => {
      txt += `${i + 1}. *${o.product_name}* — ${o.date}\n`;
    });
    return bot.sendMessage(id, txt, { parse_mode: 'Markdown' });
  }

  // ─── حسابي ───
  if (text === '👤 حسابي') {
    const user = db.getUser(id);
    return bot.sendMessage(id,
      `👤 *حسابك*\n\n` +
      `🆔 ID: \`${id}\`\n` +
      `👋 الاسم: ${user.name}\n` +
      `💰 النقاط: *${user.points}*\n` +
      `📦 المشتريات: ${db.getUserOrders(id).length}\n` +
      `📅 تاريخ التسجيل: ${user.joined}`,
      { parse_mode: 'Markdown' }
    );
  }

  // ─── مساعدة ───
  if (text === 'ℹ️ مساعدة') {
    return bot.sendMessage(id,
      `ℹ️ *كيف يشتغل المتجر؟*\n\n` +
      `1️⃣ اشحن نقاطك عن طريق الأدمن\n` +
      `2️⃣ روح للمتجر واختار البوت اللي تريده\n` +
      `3️⃣ اضغط شراء وهيتبعتلك الملف فوراً\n\n` +
      `📞 للتواصل مع الأدمن: /admin`,
      { parse_mode: 'Markdown' }
    );
  }

  // ─── لوحة الأدمن ───
  if (text === '⚙️ لوحة الأدمن') {
    if (!isAdmin(id)) return bot.sendMessage(id, '❌ مش عندك صلاحية!');
    return bot.sendMessage(id, '⚙️ *لوحة الأدمن*\n\nاختار من القائمة:', {
      parse_mode: 'Markdown', ...adminMenu()
    });
  }

  // ─── القائمة الرئيسية ───
  if (text === '🔙 القائمة الرئيسية') {
    return bot.sendMessage(id, '🏠 القائمة الرئيسية', mainMenu(id));
  }

  // ══════════════════════════════════════════════════════════
  // ⚙️  أوامر لوحة الأدمن
  // ══════════════════════════════════════════════════════════
  if (!isAdmin(id)) return;

  // ─── إدارة المنتجات ───
  if (text === '📦 إدارة المنتجات') {
    const products = db.getProducts();
    let txt = '📦 *المنتجات الحالية:*\n\n';
    if (products.length === 0) txt += 'لا يوجد منتجات\n';
    products.forEach(p => {
      txt += `🔹 [${p.id}] *${p.name}* — ${p.price} نقطة — مخزون: ${p.stock < 0 ? '∞' : p.stock}\n`;
    });
    txt += '\n*الأوامر:*\n';
    txt += '`/addproduct` — إضافة منتج\n';
    txt += '`/delproduct [id]` — حذف منتج\n';
    txt += '`/editstock [id] [عدد]` — تعديل المخزون\n';
    txt += '`/editprice [id] [سعر]` — تعديل السعر';
    return bot.sendMessage(id, txt, { parse_mode: 'Markdown' });
  }

  // ─── إدارة الأعضاء ───
  if (text === '👥 إدارة الأعضاء') {
    const users = db.getAllUsers();
    let txt = `👥 *الأعضاء (${users.length} عضو):*\n\n`;
    users.slice(0, 20).forEach(u => {
      txt += `👤 ${u.name} | ID: \`${u.id}\` | 💰${u.points} نقطة\n`;
    });
    if (users.length > 20) txt += `\n... و ${users.length - 20} عضو آخر\n`;
    txt += '\n*الأوامر:*\n';
    txt += '`/addpoints [id] [عدد]` — إضافة نقاط\n';
    txt += '`/removepoints [id] [عدد]` — خصم نقاط\n';
    txt += '`/setpoints [id] [عدد]` — تعيين نقاط\n';
    txt += '`/userinfo [id]` — معلومات عضو\n';
    txt += '`/ban [id]` — حظر عضو\n';
    txt += '`/unban [id]` — رفع الحظر';
    return bot.sendMessage(id, txt, { parse_mode: 'Markdown' });
  }

  // ─── إدارة النقاط ───
  if (text === '💎 إدارة النقاط') {
    return bot.sendMessage(id,
      '💎 *إدارة النقاط*\n\n' +
      '`/addpoints [id] [عدد]` — إضافة نقاط\n' +
      '`/removepoints [id] [عدد]` — خصم نقاط\n' +
      '`/setpoints [id] [عدد]` — تعيين نقاط\n' +
      '`/addadmin [id]` — ترقية لأدمن\n' +
      '`/removeadmin [id]` — إلغاء الأدمن',
      { parse_mode: 'Markdown' }
    );
  }

  // ─── إحصائيات ───
  if (text === '📊 إحصائيات') {
    const stats = db.getStats();
    return bot.sendMessage(id,
      '📊 *إحصائيات المتجر*\n\n' +
      `👥 الأعضاء: *${stats.users}*\n` +
      `📦 المنتجات: *${stats.products}*\n` +
      `🛒 المبيعات: *${stats.orders}*\n` +
      `💰 إجمالي النقاط المباعة: *${stats.totalSold}*`,
      { parse_mode: 'Markdown' }
    );
  }

  // ─── رسالة جماعية ───
  if (text === '📢 إرسال رسالة جماعية') {
    db.setAdminState(id, 'broadcast');
    return bot.sendMessage(id, '📢 اكتب الرسالة اللي تريد تبعتها لكل الأعضاء:');
  }

  // ─── حالة broadcast ───
  const state = db.getAdminState(id);
  if (state === 'broadcast') {
    db.setAdminState(id, null);
    const users = db.getAllUsers();
    let sent = 0, failed = 0;
    for (const u of users) {
      try {
        await bot.sendMessage(u.id, `📢 *رسالة من الإدارة:*\n\n${text}`, { parse_mode: 'Markdown' });
        sent++;
      } catch (_) { failed++; }
    }
    return bot.sendMessage(id, `✅ تم الإرسال!\n✔️ نجح: ${sent}\n❌ فشل: ${failed}`);
  }

  // ─── حالة إضافة منتج ───
  if (state && state.startsWith('addproduct_')) {
    const step = state.split('_')[1];
    const data = db.getAdminTempData(id) || {};

    if (step === 'name') {
      data.name = text;
      db.setAdminTempData(id, data);
      db.setAdminState(id, 'addproduct_desc');
      return bot.sendMessage(id, '📝 اكتب وصف المنتج:');
    }
    if (step === 'desc') {
      data.description = text;
      db.setAdminTempData(id, data);
      db.setAdminState(id, 'addproduct_price');
      return bot.sendMessage(id, '💰 اكتب سعر المنتج بالنقاط:');
    }
    if (step === 'price') {
      data.price = parseInt(text);
      db.setAdminTempData(id, data);
      db.setAdminState(id, 'addproduct_stock');
      return bot.sendMessage(id, '📊 كمية المخزون؟ (اكتب -1 لغير محدود):');
    }
    if (step === 'stock') {
      data.stock = parseInt(text);
      db.setAdminTempData(id, data);
      db.setAdminState(id, 'addproduct_file');
      return bot.sendMessage(id, '📎 ابعت الملف اللي هيتبعت للمشتري:');
    }
  }
});

// ─── استقبال الملف عند إضافة منتج ───
bot.on('document', async (msg) => {
  const id    = msg.from.id;
  const state = db.getAdminState(id);
  if (!isAdmin(id) || !state || !state.startsWith('addproduct_file')) return;

  const fileId = msg.document.file_id;
  const data   = db.getAdminTempData(id) || {};
  data.file_id = fileId;

  db.addProduct(data.name, data.description, data.price, data.stock, data.file_id);
  db.setAdminState(id, null);
  db.setAdminTempData(id, null);

  bot.sendMessage(id,
    `✅ *تم إضافة المنتج بنجاح!*\n\n` +
    `📦 الاسم: *${data.name}*\n` +
    `💰 السعر: *${data.price} نقطة*\n` +
    `📊 المخزون: ${data.stock < 0 ? '∞' : data.stock}`,
    { parse_mode: 'Markdown' }
  );
});

// ============================================================
// أوامر الأدمن بالسلاش
// ============================================================

// /addproduct
bot.onText(/\/addproduct/, (msg) => {
  if (!isAdmin(msg.from.id)) return;
  db.setAdminState(msg.from.id, 'addproduct_name');
  bot.sendMessage(msg.from.id, '📦 اكتب اسم المنتج الجديد:');
});

// /delproduct [id]
bot.onText(/\/delproduct (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  const pid = parseInt(match[1]);
  const ok  = db.deleteProduct(pid);
  bot.sendMessage(msg.from.id, ok ? `✅ تم حذف المنتج رقم ${pid}` : '❌ المنتج مش موجود');
});

// /editstock [id] [عدد]
bot.onText(/\/editstock (\d+) (-?\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  db.updateProductStock(parseInt(match[1]), parseInt(match[2]));
  bot.sendMessage(msg.from.id, `✅ تم تعديل المخزون`);
});

// /editprice [id] [سعر]
bot.onText(/\/editprice (\d+) (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  db.updateProductPrice(parseInt(match[1]), parseInt(match[2]));
  bot.sendMessage(msg.from.id, `✅ تم تعديل السعر`);
});

// /addpoints [id] [عدد]
bot.onText(/\/addpoints (\d+) (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  const uid = parseInt(match[1]);
  const pts = parseInt(match[2]);
  db.addPoints(uid, pts);
  const newPts = db.getPoints(uid);
  bot.sendMessage(msg.from.id, `✅ تم إضافة ${pts} نقطة\n💰 رصيده الجديد: ${newPts} نقطة`);
  bot.sendMessage(uid, `🎉 تم إضافة *${pts} نقطة* لحسابك!\n💰 رصيدك الحالي: *${newPts} نقطة*`, { parse_mode: 'Markdown' }).catch(() => {});
});

// /removepoints [id] [عدد]
bot.onText(/\/removepoints (\d+) (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  const uid = parseInt(match[1]);
  const pts = parseInt(match[2]);
  db.removePoints(uid, pts);
  bot.sendMessage(msg.from.id, `✅ تم خصم ${pts} نقطة\n💰 رصيده الجديد: ${db.getPoints(uid)} نقطة`);
});

// /setpoints [id] [عدد]
bot.onText(/\/setpoints (\d+) (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  const uid = parseInt(match[1]);
  const pts = parseInt(match[2]);
  db.setPoints(uid, pts);
  bot.sendMessage(msg.from.id, `✅ تم تعيين نقاط ${uid} إلى ${pts} نقطة`);
});

// /userinfo [id]
bot.onText(/\/userinfo (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  const uid  = parseInt(match[1]);
  const user = db.getUser(uid);
  if (!user) return bot.sendMessage(msg.from.id, '❌ المستخدم مش موجود');
  bot.sendMessage(msg.from.id,
    `👤 *معلومات العضو*\n\n` +
    `🆔 ID: \`${uid}\`\n` +
    `👋 الاسم: ${user.name}\n` +
    `💰 النقاط: *${user.points}*\n` +
    `📦 المشتريات: ${db.getUserOrders(uid).length}\n` +
    `🚫 محظور: ${user.banned ? 'نعم' : 'لا'}\n` +
    `📅 تاريخ التسجيل: ${user.joined}`,
    { parse_mode: 'Markdown' }
  );
});

// /ban [id]
bot.onText(/\/ban (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  db.banUser(parseInt(match[1]), true);
  bot.sendMessage(msg.from.id, `✅ تم حظر المستخدم ${match[1]}`);
});

// /unban [id]
bot.onText(/\/unban (\d+)/, (msg, match) => {
  if (!isAdmin(msg.from.id)) return;
  db.banUser(parseInt(match[1]), false);
  bot.sendMessage(msg.from.id, `✅ تم رفع الحظر عن ${match[1]}`);
});

// /addadmin [id]
bot.onText(/\/addadmin (\d+)/, (msg, match) => {
  if (!isOwner(msg.from.id)) return bot.sendMessage(msg.from.id, '❌ الأوانر بس يقدر يضيف أدمن!');
  db.addAdmin(parseInt(match[1]));
  bot.sendMessage(msg.from.id, `✅ تم ترقية ${match[1]} لأدمن`);
});

// /removeadmin [id]
bot.onText(/\/removeadmin (\d+)/, (msg, match) => {
  if (!isOwner(msg.from.id)) return;
  db.removeAdmin(parseInt(match[1]));
  bot.sendMessage(msg.from.id, `✅ تم إلغاء صلاحية أدمن من ${match[1]}`);
});

// /admin
bot.onText(/\/admin/, (msg) => {
  bot.sendMessage(msg.from.id, `📞 للتواصل مع الأدمن راسله مباشرة`);
});

// ============================================================
// شراء المنتجات (Callback)
// ============================================================
bot.on('callback_query', async (query) => {
  const id   = query.from.id;
  const data = query.data;
  await bot.answerCallbackQuery(query.id);

  const user = db.getUser(id);
  if (user?.banned) return bot.sendMessage(id, '🚫 أنت محظور من المتجر!');

  if (data.startsWith('buy_')) {
    const pid     = parseInt(data.split('_')[1]);
    const product = db.getProduct(pid);
    if (!product) return bot.sendMessage(id, '❌ المنتج مش موجود!');

    if (product.stock === 0) return bot.sendMessage(id, '❌ المنتج خلص من المخزون!');

    const pts = db.getPoints(id);
    if (pts < product.price) {
      return bot.sendMessage(id,
        `❌ نقاطك مش كافية!\n💰 رصيدك: *${pts}* نقطة\n💎 السعر: *${product.price}* نقطة`,
        { parse_mode: 'Markdown' }
      );
    }

    // خصم النقاط وتسجيل الطلب
    db.removePoints(id, product.price);
    db.addOrder(id, pid, product.name);
    if (product.stock > 0) db.updateProductStock(pid, product.stock - 1);

    // إرسال الملف
    await bot.sendMessage(id,
      `✅ *تم الشراء بنجاح!*\n\n` +
      `📦 المنتج: *${product.name}*\n` +
      `💰 تم خصم: *${product.price} نقطة*\n` +
      `💎 رصيدك الجديد: *${db.getPoints(id)} نقطة*`,
      { parse_mode: 'Markdown' }
    );
    await bot.sendDocument(id, product.file_id, { caption: `📦 ${product.name}\nشكراً لشرائك! 🎉` });

    // إشعار الأوانر
    bot.sendMessage(OWNER,
      `🛒 *عملية شراء جديدة!*\n` +
      `👤 المشتري: ${query.from.first_name} (\`${id}\`)\n` +
      `📦 المنتج: ${product.name}\n` +
      `💰 السعر: ${product.price} نقطة`,
      { parse_mode: 'Markdown' }
    ).catch(() => {});
  }
});

// ============================================================
// حماية من المحظورين
// ============================================================
bot.on('message', (msg) => {
  const user = db.getUser(msg.from.id);
  if (user?.banned) {
    bot.sendMessage(msg.from.id, '🚫 أنت محظور من استخدام البوت!');
  }
}, { priority: 10 });
