-- ==============================================================================
-- SUITE SOULMAR · MIGRACIÓN 001 (UP) — SISTEMA FINANCIERO & MAASER KESAFIM
-- Compatible con Neon PostgreSQL y Supabase PostgreSQL
-- Segura, idempotente (CREATE TABLE IF NOT EXISTS) y 100% no destructiva.
-- Moneda funcional: COP (BIGINT pesos enteros) | USD (BIGINT centavos)
-- ==============================================================================

BEGIN;

-- 1. Versiones de Política Financiera
CREATE TABLE IF NOT EXISTS public.financial_policy_versions (
  version TEXT PRIMARY KEY,
  default_national_price_cop BIGINT NOT NULL DEFAULT 120000 CHECK (default_national_price_cop >= 0),
  default_international_price_usd_cents BIGINT NOT NULL DEFAULT 4000 CHECK (default_international_price_usd_cents >= 0),
  tithe_percentage NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (tithe_percentage = 10.00),
  period_mode TEXT NOT NULL DEFAULT 'monthly' CHECK (period_mode IN ('monthly', 'annual_reconciliation_policy')),
  carry_over_losses BOOLEAN NOT NULL DEFAULT FALSE,
  include_verified_taxes BOOLEAN NOT NULL DEFAULT TRUE,
  include_capital_assets BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.financial_policy_versions (version, notes)
VALUES ('MK-2026.1-CO', 'Política inicial Opción B: Maaser Kesafim 10% sobre utilidad base antes de vasijas voluntarias.')
ON CONFLICT (version) DO NOTHING;

-- 2. Periodos Financieros y Cierre Mensual
CREATE TABLE IF NOT EXISTS public.financial_periods (
  period_key TEXT PRIMARY KEY CHECK (period_key ~ '^\d{4}-\d{2}$'),
  status TEXT NOT NULL DEFAULT 'abierto' CHECK (status IN ('abierto', 'en_revision', 'cerrado')),
  policy_version TEXT NOT NULL REFERENCES public.financial_policy_versions(version) DEFAULT 'MK-2026.1-CO',
  excess_decision TEXT CHECK (excess_decision IN ('en_revision', 'reconocer_ofrenda_adicional', 'aplicar_con_autorizacion')),
  closed_at TIMESTAMPTZ,
  closed_by TEXT,
  reopened_at TIMESTAMPTZ,
  reopened_by TEXT,
  reopen_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Instantáneas Inmutables de Cierre de Periodo
CREATE TABLE IF NOT EXISTS public.financial_snapshots (
  id TEXT PRIMARY KEY,
  period_key TEXT NOT NULL REFERENCES public.financial_periods(period_key) ON DELETE RESTRICT,
  policy_version TEXT NOT NULL REFERENCES public.financial_policy_versions(version),
  closed_by TEXT NOT NULL,
  closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  snapshot_payload JSONB NOT NULL,
  source_counts JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_financial_snapshots_period ON public.financial_snapshots(period_key, closed_at DESC);

-- 4. Tasas de Cambio Documentadas (USD -> COP)
CREATE TABLE IF NOT EXISTS public.exchange_rates (
  id TEXT PRIMARY KEY,
  base_currency TEXT NOT NULL DEFAULT 'USD' CHECK (base_currency = 'USD'),
  quote_currency TEXT NOT NULL DEFAULT 'COP' CHECK (quote_currency = 'COP'),
  rate NUMERIC(18,4) NOT NULL CHECK (rate > 0),
  effective_date DATE NOT NULL,
  source TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exchange_rates_date ON public.exchange_rates(effective_date DESC);

-- 5. Transacciones Financieras (Ingresos Nacionales e Internacionales)
CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id TEXT PRIMARY KEY,
  external_payment_id TEXT NOT NULL UNIQUE,
  internal_ref TEXT NOT NULL,
  concept TEXT NOT NULL,
  period_key TEXT NOT NULL CHECK (period_key ~ '^\d{4}-\d{2}$'),
  service_date DATE NOT NULL,
  payment_date DATE,
  agenda_status TEXT NOT NULL CHECK (agenda_status IN ('agendada', 'confirmada', 'realizada', 'cancelada', 'inasistencia')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('pendiente_pago', 'pago_parcial', 'pagada', 'reembolsada_parcial', 'reembolsada', 'contracargo')),
  currency TEXT NOT NULL CHECK (currency IN ('COP', 'USD')),
  agreed_price_minor BIGINT NOT NULL CHECK (agreed_price_minor >= 0),
  gross_amount_minor BIGINT NOT NULL DEFAULT 0 CHECK (gross_amount_minor >= 0),
  amount_entry_mode TEXT NOT NULL DEFAULT 'gross' CHECK (amount_entry_mode IN ('gross', 'net_received')),
  is_advance_prepayment BOOLEAN NOT NULL DEFAULT FALSE,
  is_advance_recognized BOOLEAN NOT NULL DEFAULT FALSE,
  fx_rate NUMERIC(18,4) CHECK (fx_rate IS NULL OR fx_rate > 0),
  fx_source TEXT,
  fx_conversion_date DATE,
  bank_settlement_cop BIGINT CHECK (bank_settlement_cop IS NULL OR bank_settlement_cop >= 0),
  platform_fee_cop BIGINT NOT NULL DEFAULT 0 CHECK (platform_fee_cop >= 0),
  bank_fee_cop BIGINT NOT NULL DEFAULT 0 CHECK (bank_fee_cop >= 0),
  fx_conversion_fee_cop BIGINT NOT NULL DEFAULT 0 CHECK (fx_conversion_fee_cop >= 0),
  refund_amount_cop BIGINT NOT NULL DEFAULT 0 CHECK (refund_amount_cop >= 0),
  chargeback_amount_cop BIGINT NOT NULL DEFAULT 0 CHECK (chargeback_amount_cop >= 0),
  payment_method TEXT,
  reference TEXT,
  reconciliation_status TEXT NOT NULL DEFAULT 'conciliado' CHECK (reconciliation_status IN ('conciliado', 'pendiente_tasa', 'pendiente_comision', 'provisional')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'analytics_sync', 'migration')),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fin_tx_period ON public.financial_transactions(period_key);

-- 6. Registros de Pago Parcial / Conciliación Individual
CREATE TABLE IF NOT EXISTS public.payment_records (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES public.financial_transactions(id) ON DELETE CASCADE,
  external_payment_id TEXT NOT NULL UNIQUE,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL CHECK (currency IN ('COP', 'USD')),
  paid_at TIMESTAMPTZ NOT NULL,
  payment_method TEXT,
  reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Reglas de Gastos Recurrentes (Idempotencia por regla + periodo)
CREATE TABLE IF NOT EXISTS public.recurring_expenses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (classification IN ('A','B','C','D','E','F','G','H','I','J','K','L','M')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL DEFAULT 'COP' CHECK (currency IN ('COP', 'USD')),
  day_of_month INT NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 28),
  paid_by TEXT NOT NULL,
  business_use_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (business_use_pct BETWEEN 0 AND 100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Gastos Empresariales Clasificados (A–M)
CREATE TABLE IF NOT EXISTS public.business_expenses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  subcategory TEXT,
  classification TEXT NOT NULL CHECK (classification IN ('A','B','C','D','E','F','G','H','I','J','K','L','M')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL DEFAULT 'COP' CHECK (currency IN ('COP', 'USD')),
  fx_rate NUMERIC(18,4) CHECK (fx_rate IS NULL OR fx_rate > 0),
  fx_source TEXT,
  fx_conversion_date DATE,
  bank_settlement_cop BIGINT CHECK (bank_settlement_cop IS NULL OR bank_settlement_cop >= 0),
  effective_date DATE NOT NULL,
  period_key TEXT NOT NULL CHECK (period_key ~ '^\d{4}-\d{2}$'),
  paid_by TEXT NOT NULL,
  payment_method TEXT,
  receipt_ref TEXT,
  frequency TEXT NOT NULL DEFAULT 'puntual' CHECK (frequency IN ('puntual', 'mensual', 'trimestral', 'anual')),
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  recurring_rule_id TEXT,
  payment_status TEXT NOT NULL DEFAULT 'pagado' CHECK (payment_status IN ('programado', 'pendiente', 'pagado')),
  business_use_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (business_use_pct BETWEEN 0 AND 100),
  maaser_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  classification_justification TEXT,
  paid_with_personal_card BOOLEAN NOT NULL DEFAULT FALSE,
  is_owner_reimbursement BOOLEAN NOT NULL DEFAULT FALSE,
  reimburses_expense_id TEXT REFERENCES public.business_expenses(id) ON DELETE SET NULL,
  funded_by_vessel_id TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_business_expenses_period ON public.business_expenses(period_key);
CREATE UNIQUE INDEX IF NOT EXISTS uq_business_expenses_recurring_period
  ON public.business_expenses(recurring_rule_id, period_key)
  WHERE recurring_rule_id IS NOT NULL;

-- 9. Cálculos de Maaser Kesafim (Entidad Independiente 10% Protegida)
CREATE TABLE IF NOT EXISTS public.maaser_calculations (
  period_key TEXT PRIMARY KEY REFERENCES public.financial_periods(period_key) ON DELETE RESTRICT,
  policy_version TEXT NOT NULL REFERENCES public.financial_policy_versions(version),
  base_positive_cop BIGINT NOT NULL DEFAULT 0 CHECK (base_positive_cop >= 0),
  percentage NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (percentage = 10.00),
  calculated_cop BIGINT NOT NULL DEFAULT 0 CHECK (calculated_cop >= 0),
  reserved_cop BIGINT NOT NULL DEFAULT 0 CHECK (reserved_cop >= 0),
  delivered_cop BIGINT NOT NULL DEFAULT 0 CHECK (delivered_cop >= 0),
  pending_cop BIGINT NOT NULL DEFAULT 0 CHECK (pending_cop >= 0),
  excess_cop BIGINT NOT NULL DEFAULT 0 CHECK (excess_cop >= 0),
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'parcialmente_entregado', 'entregado', 'entregado_en_exceso', 'en_revision')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Separación Confirmada en Cuenta Independiente de Maaser
CREATE TABLE IF NOT EXISTS public.maaser_reservations (
  period_key TEXT PRIMARY KEY,
  separated_amount_cop BIGINT NOT NULL DEFAULT 0 CHECK (separated_amount_cop >= 0),
  account_label TEXT,
  separated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_by TEXT NOT NULL
);

-- 11. Historial Inmutable de Entregas y Reversiones de Maaser Kesafim
CREATE TABLE IF NOT EXISTS public.maaser_deliveries (
  id TEXT PRIMARY KEY,
  period_key TEXT NOT NULL CHECK (period_key ~ '^\d{4}-\d{2}$'),
  delivery_date DATE NOT NULL,
  amount_cop BIGINT NOT NULL CHECK (amount_cop > 0),
  currency TEXT NOT NULL DEFAULT 'COP' CHECK (currency IN ('COP', 'USD')),
  original_amount_minor BIGINT,
  fx_rate NUMERIC(18,4),
  recipient_name TEXT,
  recipient_type TEXT NOT NULL DEFAULT 'organizacion_benefica',
  delivery_method TEXT NOT NULL,
  reference TEXT,
  receipt_ref TEXT,
  notes TEXT,
  is_reversal BOOLEAN NOT NULL DEFAULT FALSE,
  reverses_delivery_id TEXT REFERENCES public.maaser_deliveries(id) ON DELETE RESTRICT,
  is_additional_offering BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_maaser_deliveries_period ON public.maaser_deliveries(period_key, delivery_date DESC);

-- 12. Vasijas Voluntarias de Distribución (sobre saldo posterior al diezmo)
CREATE TABLE IF NOT EXISTS public.distribution_vessels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  percentage NUMERIC(5,2) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  target_amount_cop BIGINT CHECK (target_amount_cop IS NULL OR target_amount_cop >= 0),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Movimientos de Consumo de Vasijas (vinculados al gasto real sin duplicar salida)
CREATE TABLE IF NOT EXISTS public.vessel_movements (
  id TEXT PRIMARY KEY,
  vessel_id TEXT NOT NULL REFERENCES public.distribution_vessels(id) ON DELETE RESTRICT,
  period_key TEXT NOT NULL CHECK (period_key ~ '^\d{4}-\d{2}$'),
  movement_date DATE NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('consumo_vinculado', 'ajuste_manual')),
  amount_cop BIGINT NOT NULL CHECK (amount_cop > 0),
  linked_expense_id TEXT REFERENCES public.business_expenses(id) ON DELETE SET NULL,
  notes TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Registros de Conciliación Anual / Bancaria
CREATE TABLE IF NOT EXISTS public.reconciliation_records (
  id TEXT PRIMARY KEY,
  period_key TEXT NOT NULL,
  reconciliation_type TEXT NOT NULL CHECK (reconciliation_type IN ('mensual', 'anual_informativa', 'bancaria_fx')),
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'conciliado', 'con_diferencias')),
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Bitácora Inmutable de Auditoría Financiera
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  previous_value JSONB,
  next_value JSONB
);
CREATE INDEX IF NOT EXISTS idx_finance_audit_logs_time ON public.audit_logs(occurred_at DESC);

COMMIT;
