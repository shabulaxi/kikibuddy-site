// Classroom checkout amounts in fen. These are examples, not retail prices.
export const demoPrices = Object.freeze({
  'paw-nose-balm': 3900, 'ear-rinse': 4900, 'odor-spray': 3500,
  'dental-spray': 4500, shampoo: 5900, 'daily-care': 11900, 'wash-refresh': 8900
});
export const money = cents => '¥' + (cents / 100).toFixed(2);
