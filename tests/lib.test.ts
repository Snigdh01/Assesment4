// Tests for shared browser-side commerce logic (assessment 12).

import { applyPromoCode, isPromoCodeValid } from '../src/lib/pricing';
import { canTransitionReturn, transitionReturn } from '../src/lib/returns';
import { signPayload, verifyWebhookSignature } from '../src/lib/webhook-signature';
import { describe, expect, it } from 'vitest';

describe('applyPromoCode', () => {
  it('applies SPHERE10 as a 10% discount', () => {
    const result = applyPromoCode('SPHERE10', 200);
    expect(result.rule.percentOff).toBe(10);
    expect(result.total).toBe(180);
  });

  it('is case-insensitive and trims input', () => {
    expect(applyPromoCode('  sphere10 ', 100).total).toBe(90);
  });

  it('returns the subtotal unchanged for unknown codes', () => {
    const result = applyPromoCode('NOPE', 100);
    expect(result.rule.percentOff).toBe(0);
    expect(result.total).toBe(100);
  });

  it('never discounts below zero', () => {
    expect(applyPromoCode('SPHERE10', 0).total).toBe(0);
  });
});

describe('isPromoCodeValid', () => {
  it('recognizes valid codes case-insensitively', () => {
    expect(isPromoCodeValid('sphere10')).toBe(true);
    expect(isPromoCodeValid('WELCOME5')).toBe(true);
  });

  it('rejects unknown codes', () => {
    expect(isPromoCodeValid('FAKE')).toBe(false);
  });
});

describe('return state machine', () => {
  it('allows requested → approved and approved → refunded', () => {
    expect(canTransitionReturn('requested', 'approved')).toBe(true);
    expect(canTransitionReturn('approved', 'refunded')).toBe(true);
  });

  it('allows requested → rejected but rejected is terminal', () => {
    expect(canTransitionReturn('requested', 'rejected')).toBe(true);
    expect(canTransitionReturn('rejected', 'refunded')).toBe(false);
    expect(canTransitionReturn('rejected', 'approved')).toBe(false);
  });

  it('blocks skipping states', () => {
    expect(canTransitionReturn('requested', 'refunded')).toBe(false);
  });

  it('throws on an invalid transition', () => {
    expect(() => transitionReturn('refunded', 'requested')).toThrow();
  });
});

describe('webhook signature', () => {
  it('verifies a genuine signature', async () => {
    const payload = JSON.stringify({ eventId: 'evt_1', orderId: 'o1', status: 'paid', amount: 100 });
    const signature = await signPayload(payload, 'secret');
    expect(signature.startsWith('sha256=')).toBe(true);
    await expect(verifyWebhookSignature(payload, signature, 'secret')).resolves.toBe(true);
  });

  it('rejects a tampered payload', async () => {
    const payload = JSON.stringify({ amount: 100 });
    const signature = await signPayload(payload, 'secret');
    await expect(verifyWebhookSignature(`${payload} `, signature, 'secret')).resolves.toBe(false);
  });

  it('rejects the wrong secret', async () => {
    const payload = 'hello';
    const signature = await signPayload(payload, 'secret-a');
    await expect(verifyWebhookSignature(payload, signature, 'secret-b')).resolves.toBe(false);
  });

  it('rejects a missing signature header', async () => {
    await expect(verifyWebhookSignature('hello', undefined, 'secret')).resolves.toBe(false);
  });
});
