// Merchants customers can pay. IDs match the accounts seeded in the ledger
// database (infra/postgres/init.sql).
export const MERCHANTS = Object.freeze([
  { id: 'MER-001', name: 'Corner Coffee' },
  { id: 'MER-002', name: 'Daily Deli' },
  { id: 'MER-003', name: 'Bookworm Books' },
  { id: 'MER-004', name: 'Gadget Hub' },
]);

export const isMerchant = (accountId) => MERCHANTS.some((m) => m.id === accountId);
