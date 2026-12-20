const Database = require('better-sqlite3');
const path = require('path');
const os = require('os');

const dbPath = path.join(os.homedir(), 'AppData', 'Roaming', 'tailor-shop-pos', 'tailor-shop.db');
try {
    const db = new Database(dbPath);
    const info = db.prepare('PRAGMA table_info(customers)').all();
    console.log(JSON.stringify(info, null, 2));
} catch (e) {
    console.error(e.message);
}
