/**
 * Zero-dependency Stripe invoice.payment_failed decline classifier,
 * idempotency key builder, and dunning retry/email schedule planner.
 */

const HARD_DECLINE_CODES = new Set([
  "stolen_card",
  "lost_card",
  "fraudulent",
  "do_not_honor",
  "card_not_supported",
  "currency_not_supported",
  "invalid_account",
  "pickup_card",
  "restricted_card",
]);

const SOFT_DECLINE_CODES = new Set([
  "insufficient_funds",
  "try_again_later",
  "processing_error",
  "issuer_not_available",
  "reenter_transaction",
  "exceeds_withdrawal_limit",
]);

export function classifyStripeDecline(declineCode) {
  const code = String(declineCode || "").trim().toLowerCase();
  if (HARD_DECLINE_CODES.has(code)) {
    return {
      category: "hard",
      retryRecommended: false,
      action: "request_card_update_immediately",
    };
  }
  if (code === "expired_card") {
    return {
      category: "expired",
      retryRecommended: false,
      action: "send_card_update_link",
    };
  }
  if (SOFT_DECLINE_CODES.has(code)) {
    return {
      category: "soft",
      retryRecommended: true,
      action: "retry_and_notify",
    };
  }
  return {
    category: "unknown",
    retryRecommended: true,
    action: "retry_with_update_link",
  };
}

/**
 * Build a deterministic idempotency key so Stripe webhook retries never double-email customers.
 */
export function buildDunningIdempotencyKey({ invoiceId, attemptCount, stepIndex }) {
  if (!invoiceId) throw new Error("invoiceId is required");
  return `dunning:${String(invoiceId).trim()}:attempt_${Number(attemptCount || 1)}:step_${Number(stepIndex || 0)}`;
}

/**
 * Plan a 4-step dunning sequence from an invoice.payment_failed timestamp.
 */
export function planDunningSchedule({ invoiceId, failedAt, declineCode }) {
  const baseMs = new Date(failedAt).getTime();
  if (Number.isNaN(baseMs)) throw new Error("Invalid failedAt timestamp");

  const classification = classifyStripeDecline(declineCode);
  const offsetsDays = classification.retryRecommended ? [0, 3, 7, 12] : [0, 2, 5, 9];
  const templates = classification.retryRecommended
    ? ["soft_decline_notice", "friendly_reminder_with_portal_link", "urgent_retry_warning", "final_pre_cancel_notice"]
    : ["card_update_required", "second_card_update_notice", "account_pause_warning", "final_grace_period_notice"];

  return {
    invoiceId,
    classification,
    steps: offsetsDays.map((dayOffset, idx) => ({
      stepIndex: idx + 1,
      dayOffset,
      sendAt: new Date(baseMs + dayOffset * 86400_000).toISOString(),
      template: templates[idx],
      idempotencyKey: buildDunningIdempotencyKey({ invoiceId, attemptCount: 1, stepIndex: idx + 1 }),
    })),
  };
}
