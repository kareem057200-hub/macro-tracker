---
name: Google Play credential access
description: Separate Play Console permissions from Google Cloud notification permissions when validating RevenueCat credentials.
---

RevenueCat purchase validation needs its service account invited in Google Play Console and granted access to the specific Android app. Google Cloud Pub/Sub roles only cover notification topics; connecting a topic does not grant the service account Play purchase or catalog access. RevenueCat's package lookup can also lag until an Android build has been uploaded and the store listing is prepared. Credential changes may take up to 36 hours to propagate.

The required Google Play account permissions are: **View app information and download bulk reports (read-only)**, **View financial data, orders, and cancellation survey responses**, **Manage orders and subscriptions**, and **Manage store presence**.

**Why:** A connected Play notification topic can look complete while RevenueCat still reports that the package cannot be found or purchases cannot be validated.

**How to apply:** When RevenueCat validation fails, check the service account's app access and account permissions in Play Console separately from Pub/Sub roles. Then recheck RevenueCat after the app bundle is uploaded and allow for propagation time.
