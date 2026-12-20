const crypto = require('crypto');

// This must match the secret in main/index.js exactly!
const APP_SECRET = 'tailor_pos_secret_2026_xYz!@';

/**
 * Generates an activation key for a given shop name.
 * Format: TAIL-2026-[8 CHAR HASH]
 */
function generateKey(shopName) {
  if (!shopName || shopName.trim() === '') {
    console.error('Error: Shop name is required.');
    console.log('Usage: node keygen.js "Shop Name"');
    process.exit(1);
  }

  // Normalize shop name: lowercase and trim
  const normalized = shopName.trim().toLowerCase();

  // Create HMAC SHA-256 hash using the secret
  const hash = crypto.createHmac('sha256', APP_SECRET)
                     .update(normalized)
                     .digest('hex');
  
  // Take first 8 chars of the hash and uppercase it
  const shortHash = hash.substring(0, 8).toUpperCase();
  
  const key = `TAIL-2026-${shortHash.substring(0,4)}-${shortHash.substring(4,8)}`;
  
  console.log('\n=============================================');
  console.log(`🔑 ACTIVATION KEY GENERATED`);
  console.log('=============================================');
  console.log(`Shop Name : ${shopName}`);
  console.log(`Key       : ${key}`);
  console.log('=============================================\n');
  console.log('Give BOTH the exact Shop Name and this Key to the customer.');
}

// Get the shop name from command line arguments
const args = process.argv.slice(2);
const shopName = args.join(' ');

generateKey(shopName);
