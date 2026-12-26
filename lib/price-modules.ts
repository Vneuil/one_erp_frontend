// Modules that have the "Harga" permission. Keep in step with priceModules in
// the backend (internal/modules/rbac/price_guard.go).
export const PRICE_MODULES = new Set([
  "sales", "trade-invoices", "procurement", "product", "inventory", "manufacturing",
  "bom", "qc", "shipping-methods", "pos", "crm", "project", "contracts",
  "commission", "assets", "finance", "banking", "payroll", "hrm", "report",
]);
