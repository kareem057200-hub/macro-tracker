---
name: Subscription pricing
description: User-approved pricing and payment direction for ماكروز.
---
The user specified a monthly subscription of SAR 14.80 or annual subscription of SAR 99.80.

**Why:** These are the owner's explicitly approved prices, not an inferred price recommendation.

**How to apply:** Use them when configuring subscription products, verify supported store pricing, and read localized price display from the billing provider rather than hardcoding UI prices.

The owner agreed to collecting subscription proceeds into their account and paying Replit AI usage separately.

**Why:** User explicitly accepted this model after clarification that subscription receipts do not automatically fund Replit credits.

**How to apply:** Do not claim that customer payments go directly to Replit or that usage is cost-free; test purchases without real charges before production activation.

The owner requested preparing real payments for final testing and delivering future basic changes, including subscription prices, without requiring a new app installation wherever supported.

**Why:** The owner explicitly requested real billing rather than temporarily disabling subscriptions, and wants remote updates for routine changes.

**How to apply:** Preserve the approved prices. Confirm platform store readiness before enabling billing. Read prices from the store and distinguish remote configuration and compatible over-the-air changes from native changes requiring a store build. Never promise silent price changes for existing subscribers or that every change can ship over the air.
