---
name: Calorie goal update policy
description: User-approved calorie target floor and weight-change recalculation behavior.
---

Do not apply a fixed calorie minimum to either sex. When the user logs a new weight, do not silently recalculate calorie or macro goals; ask first and keep existing goals unless the user approves. If no automatic estimate is available, offer manual goal editing.

**Why:** The user explicitly chose to remove the minimum and asked for a choice before goals change after weight updates.

**How to apply:** Keep the estimate formula unclamped, show a caution for estimates below 1200 calories without blocking them, and require confirmation before applying weight-based goals.
