-- ==============================================================================
-- SUITE SOULMAR · MIGRACIÓN 001 (DOWN / ROLLBACK REVERSIBLE)
-- Elimina únicamente las tablas introducidas por 001_maaser_kesafim_up.sql.
-- NO toca soulmar_workspace, soulmar_media ni soulmar_analytics_cache.
-- ==============================================================================

BEGIN;

DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.reconciliation_records CASCADE;
DROP TABLE IF EXISTS public.vessel_movements CASCADE;
DROP TABLE IF EXISTS public.distribution_vessels CASCADE;
DROP TABLE IF EXISTS public.maaser_deliveries CASCADE;
DROP TABLE IF EXISTS public.maaser_reservations CASCADE;
DROP TABLE IF EXISTS public.maaser_calculations CASCADE;
DROP TABLE IF EXISTS public.business_expenses CASCADE;
DROP TABLE IF EXISTS public.recurring_expenses CASCADE;
DROP TABLE IF EXISTS public.payment_records CASCADE;
DROP TABLE IF EXISTS public.financial_transactions CASCADE;
DROP TABLE IF EXISTS public.exchange_rates CASCADE;
DROP TABLE IF EXISTS public.financial_snapshots CASCADE;
DROP TABLE IF EXISTS public.financial_periods CASCADE;
DROP TABLE IF EXISTS public.financial_policy_versions CASCADE;

COMMIT;
