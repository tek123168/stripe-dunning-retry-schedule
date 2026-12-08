# stripe-dunning-retry-schedule

Zero-dependency JavaScript (ESM) utility for **Stripe `invoice.payment_failed` decline classification**, **deterministic webhook idempotency keys**, and **dunning retry/email scheduling**.

> **Want automated Stripe failed-payment recovery out of the box?**
> See **[RenewalRescue.com](https://renewalrescue.com)** and our implementation guide on **[Handling Stripe Webhook Idempotency](https://renewalrescue.com/stripe-webhook-idempotency)**.

## Usage

```js
import { planDunningSchedule } from "./index.mjs";

const schedule = planDunningSchedule({
  invoiceId: "in_1Qxyz12345",
  failedAt: new Date().toISOString(),
  declineCode: "insufficient_funds",
});

console.log(schedule.classification); // { category: "soft", retryRecommended: true, action: "retry_and_notify" }
console.log(schedule.steps);          // 4 dated steps with deterministic idempotency keys
```

## Run Tests

```bash
npm test
```

## License

MIT
