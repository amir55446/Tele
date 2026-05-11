// ============================================================
//   قاعدة البيانات - SQLite
// ============================================================

const Database = require('better-sqlite3');
const db = new Database('./store.db');

// ─── إنشاء الجداول ───
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id      INTEGER PRIMARY KEY,
    name    TEXT,
    username TEXT,
    points  INTEGER DEFAULT 0,
    banned  INTEGER DEFAULT 0,
    joined  TEXT DEFAULT (date('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT,
    description TEXT,
    price       INTEGER,
    stock       INTEGER DEFAULT -1,
    file_id     TEXT,
    active      INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS orders (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER,
    product_id   INTEGER,
    product_name TEXT,
    date         TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY
  );

  CREATE TABLE IF NOT EXISTS admin_state (
    id       INTEGER PRIMARY KEY,
    state    TEXT,
    tempdata TEXT
  );
`);

module.exports = {

  // ══════════════════════════════════════════
  // 👤 المستخدمين
  // ══════════════════════════════════════════
  addUser(id, name, username) {
    db.prepare(`
      INSERT OR IGNORE INTO users (id, name, username) VALUES (?, ?, ?)
    `).run(id, name, username || '');
  },

  getUser(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },

  getAllUsers() {
    return db.prepare('SELECT * FROM users').all();
  },

  banUser(id, banned) {
    db.prepare('UPDATE users SET banned = ? WHERE id = ?').run(banned ? 1 : 0, id);
  },

  // ══════════════════════════════════════════
  // 💰 النقاط
  // ══════════════════════════════════════════
  getPoints(id) {
    const user = db.prepare('SELECT points FROM users WHERE id = ?').get(id);
    return user ? user.points : 0;
  },

  addPoints(id, pts) {
    db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(pts, id);
  },

  removePoints(id, pts) {
    db.prepare('UPDATE users SET points = MAX(0, points - ?) WHERE id = ?').run(pts, id);
  },

  setPoints(id, pts) {
    db.prepare('UPDATE users SET points = ? WHERE id = ?').run(pts, id);
  },

  // ══════════════════════════════════════════
  // 📦 المنتجات
  // ══════════════════════════════════════════
  addProduct(name, desc, price, stock, fileId) {
    db.prepare(`
      INSERT INTO products (name, description, price, stock, file_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(name, desc, price, stock, fileId);
  },

  getProducts() {
    return db.prepare('SELECT * FROM products WHERE active = 1').all();
  },

  getProduct(id) {
    return db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(id);
  },

  deleteProduct(id) {
    const res = db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(id);
    return res.changes > 0;
  },

  updateProductStock(id, stock) {
    db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(stock, id);
  },

  updateProductPrice(id, price) {
    db.prepare('UPDATE products SET price = ? WHERE id = ?').run(price, id);
  },

  // ══════════════════════════════════════════
  // 🛒 الطلبات
  // ══════════════════════════════════════════
  addOrder(userId, productId, productName) {
    db.prepare(`
      INSERT INTO orders (user_id, product_id, product_name)
      VALUES (?, ?, ?)
    `).run(userId, productId, productName);
  },

  getUserOrders(userId) {
    return db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(userId);
  },

  // ══════════════════════════════════════════
  // 📊 إحصائيات
  // ══════════════════════════════════════════
  getStats() {
    const users    = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
    const products = db.prepare('SELECT COUNT(*) as c FROM products WHERE active = 1').get().c;
    const orders   = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
    const totalSold = db.prepare(`
      SELECT SUM(p.price) as total FROM orders o
      JOIN products p ON o.product_id = p.id
    `).get().total || 0;
    return { users, products, orders, totalSold };
  },

  // ══════════════════════════════════════════
  // 👮 الأدمنز
  // ══════════════════════════════════════════
  isAdmin(id) {
    return !!db.prepare('SELECT id FROM admins WHERE id = ?').get(id);
  },

  addAdmin(id) {
    db.prepare('INSERT OR IGNORE INTO admins (id) VALUES (?)').run(id);
  },

  removeAdmin(id) {
    db.prepare('DELETE FROM admins WHERE id = ?').run(id);
  },

  // ══════════════════════════════════════════
  // 🔄 حالة الأدمن (multi-step)
  // ══════════════════════════════════════════
  setAdminState(id, state) {
    db.prepare(`
      INSERT INTO admin_state (id, state) VALUES (?, ?)
      ON CONFLICT(id) DO UPDATE SET state = excluded.state
    `).run(id, state);
  },

  getAdminState(id) {
    const row = db.prepare('SELECT state FROM admin_state WHERE id = ?').get(id);
    return row ? row.state : null;
  },

  setAdminTempData(id, data) {
    db.prepare(`
      INSERT INTO admin_state (id, tempdata) VALUES (?, ?)
      ON CONFLICT(id) DO UPDATE SET tempdata = excluded.tempdata
    `).run(id, data ? JSON.stringify(data) : null);
  },

  getAdminTempData(id) {
    const row = db.prepare('SELECT tempdata FROM admin_state WHERE id = ?').get(id);
    return row?.tempdata ? JSON.parse(row.tempdata) : null;
  },
};
