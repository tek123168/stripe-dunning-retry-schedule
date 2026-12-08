import test from "node:test";
import assert from "node:assert/strict";
import { classifyStripeDecline, buildDunningIdempotencyKey, planDunningSchedule } from "./index.mjs";

test("classifies hard vs soft vs expired Stripe decline codes", () => {
  assert.equal(classifyStripeDecline("insufficient_funds").category, "soft");
  assert.equal(classifyStripeDecline("insufficient_funds").retryRecommended, true);
  assert.equal(classifyStripeDecline("stolen_card").category, "hard");
  assert.equal(classifyStripeDecline("stolen_card").retryRecommended, false);
  assert.equal(classifyStripeDecline("expired_card").category, "expired");
});

test("builds deterministic idempotency keys and 4-step schedule", () => {
  const key = buildDunningIdempotencyKey({ invoiceId: "in_12345", attemptCount: 1, stepIndex: 2 });
  assert.equal(key, "dunning:in_12345:attempt_1:step_2");

  const plan = planDunningSchedule({
    invoiceId: "in_12345",
    failedAt: "2026-12-08T12:00:00.000Z",
    declineCode: "insufficient_funds",
  });
  assert.equal(plan.steps.length, 4);
  assert.equal(plan.steps[0].dayOffset, 0);
  assert.equal(plan.steps[3].dayOffset, 12);
});
