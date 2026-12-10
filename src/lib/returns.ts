export type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'refunded';

const ALLOWED: Record<ReturnStatus, ReturnStatus[]> = {
  requested: ['approved', 'rejected'],
  approved: ['refunded'],
  rejected: [],
  refunded: [],
};

export function canTransitionReturn(from: ReturnStatus, to: ReturnStatus): boolean {
  return ALLOWED[from].includes(to);
}

export function transitionReturn(current: ReturnStatus, next: ReturnStatus): ReturnStatus {
  if (!canTransitionReturn(current, next)) {
    throw new Error(`Invalid return transition: ${current} → ${next}`);
  }
  return next;
}
