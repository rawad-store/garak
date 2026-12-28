# Supabase SQL Migrations (Garak)

Run these files in **exact numeric order** only on a brand-new database.
On an already-live database that is patched up to `012`, run `013`, `014`, `015` in that order.

1. `001_setup.sql` — core tables, listings, reviews, daily_prices, requests, photos bucket
2. `002_delivery_setup.sql` — couriers & delivery_orders
3. `003_subscriptions_setup.sql` — subscriptions & featured plans
4. `004_trust_setup.sql` — trust & verification fields
5. `005_security_hardening.sql` — stricter RLS policies
6. `006_security_patch_v54.sql` — strip reserved keys & listing re-approval
7. `007_security_patch_v58.sql` — v58 hardening patch
8. `008_push_setup.sql` — push_subscriptions table & service_role grants
9. `009_push_users_setup.sql` — owner-scoped push_subscriptions policy
10. `010_enable_realtime_all.sql` — enable Realtime publication
11. `011_security_patch_v78.sql` — full field re-approval + delivery order guards
12. `012_found_setup.sql` — shared `found_sightings` table («لقيناها»)
13. `013_review_fixes.sql` — re-approval, expire_plans, rate limits
14. `014_rate_guard_upsert.sql` — allow editing existing listings
15. `015_assign_owner.sql` — admin ownership assignment
16. `016_flash_deals.sql` — shared `flash_deals` table («العروض الخاطفة»)
17. `017_flash_deals_update.sql` — owner & admin UPDATE/DELETE policies on `flash_deals`
18. `018_audit_fixes.sql` — critical `delivery_orders_guard` `coalesce` PIN fix, `keep_created_at`, `zz_couriers_reapprove`, `zz_flash_owner_check`
19. `019_seed_all_38_listings.sql` — idempotent seed of all 38 directory listings (`ab1`–`ab38`)
20. `020_courier_edit_guard.sql` — block courier name/phone edits during active deliveries (`accepted`/`on_the_way`)

21. `021_v106_security_and_integrity.sql` — freezes delivery order details after acceptance, blocks extending flash deal expiry, tightens rate_guard upsert ownership check, and clears dangling found_sightings listing_id refs.

22. `024_abuse_fixes.sql` — flash deal ownership, lighter re-approval, rate limits, metric throttling, reviewer privacy. Publish the v168 web files first, then run it. Test: `bash supabase/tests/run.sh`.
