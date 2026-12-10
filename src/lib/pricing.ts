export type PricingRule = {
  percentOff: number;
  label: string;
};

const PROMO_CODES: Record<string, PricingRule> = {
  SPHERE10: { percentOff: 10, label: 'Sphere10 discount' },
  WELCOME5: { percentOff: 5, label: 'Welcome discount' },
};

export const EMPTY_PRICING_RULE: PricingRule = { percentOff: 0, label: '' };

export function applyPromoCode(code: string, subtotal: number): { rule: PricingRule; total: number } {
  const rule = PROMO_CODES[code.trim().toUpperCase()] ?? EMPTY_PRICING_RULE;
  const capped = Math.min(100, Math.max(0, rule.percentOff));
  const total = Math.max(0, subtotal * (1 - capped / 100));
  return { rule, total: Number(total.toFixed(2)) };
}

export function isPromoCodeValid(code: string): boolean {
  return code.trim().toUpperCase() in PROMO_CODES;
}
