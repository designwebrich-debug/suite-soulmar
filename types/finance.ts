// ==============================================================================
// SUITE SOULMAR · SISTEMA FINANCIERO & MAASER KESAFIM (TIPOS CANÓNICOS)
// Política financiera: MK-2026.1-CO (Opción B — Maaser prioritario 10%)
// Zona horaria: America/Bogota | Moneda funcional: COP | Multidivisa: COP / USD
// ==============================================================================

import type { FinanceVasijaIcon, FinanceExpenseCategory } from './soulmar';

export type CurrencyCode = 'COP' | 'USD';

export type AgendaStatus =
  | 'agendada'
  | 'confirmada'
  | 'realizada'
  | 'cancelada'
  | 'inasistencia';

export type PaymentFinancialStatus =
  | 'pendiente_pago'
  | 'pago_parcial'
  | 'pagada'
  | 'reembolsada_parcial'
  | 'reembolsada'
  | 'contracargo';

export type IncomeAmountEntryMode = 'gross' | 'net_received';

export type ReconciliationStatus =
  | 'conciliado'
  | 'pendiente_tasa'
  | 'pendiente_comision'
  | 'provisional';

/**
 * Clasificaciones inteligentes de egresos (A–M).
 * A–H: costos y gastos empresariales (sujetos a % de uso empresarial y política).
 * I–M: reservas internas, utilidades, retiros, diezmos y ofrendas — NUNCA reducen la base del diezmo.
 */
export type ExpenseClassificationCode =
  | 'A' // Costos de prestación del servicio
  | 'B' // Gastos operativos
  | 'C' // Marketing y publicidad ejecutada
  | 'D' // Tecnología y software
  | 'E' // Honorarios profesionales reales
  | 'F' // Comisiones financieras
  | 'G' // Obligaciones tributarias verificadas
  | 'H' // Activos e inversiones
  | 'I' // Reservas internas (NO elegible)
  | 'J' // Distribución de utilidades (NO elegible)
  | 'K' // Retiros personales (NO elegible)
  | 'L' // Diezmos (NO elegible)
  | 'M'; // Ofrendas voluntarias (NO elegible)

export type ExpenseFrequency = 'puntual' | 'mensual' | 'trimestral' | 'anual';

export type ExpensePaymentStatus = 'programado' | 'pendiente' | 'pagado';

export type PeriodStatus = 'abierto' | 'en_revision' | 'cerrado';

export type MaaserDeliveryStatus =
  | 'pendiente'
  | 'parcialmente_entregado'
  | 'entregado'
  | 'entregado_en_exceso'
  | 'en_revision';

export type MaaserRecipientType =
  | 'organizacion_benefica'
  | 'comunidad_fe'
  | 'familia_necesitada'
  | 'educacion_beca'
  | 'salud_apoyo'
  | 'otro';

export type MaaserExcessDecision =
  | 'en_revision'
  | 'reconocer_ofrenda_adicional'
  | 'aplicar_con_autorizacion';

export interface FinancePolicyConfig {
  version: string; // e.g. 'MK-2026.1-CO'
  defaultNationalSessionPriceCOP: number; // default 120000
  defaultInternationalSessionPriceUSD: number; // default 40 (exact dollars)
  tithePercentage: number; // Protected fixed 10%
  periodMode: 'monthly' | 'annual_reconciliation_policy';
  carryOverLossesBetweenMonths: boolean; // default false
  includeVerifiedTaxesInBase: boolean; // policy documented: default true only when verified & paid
  includeCapitalAssetsInBase: boolean; // policy documented: default false (requires explicit policy)
  updatedAt: string;
}

export interface ExchangeRateRecord {
  id: string;
  baseCurrency: 'USD';
  quoteCurrency: 'COP';
  /** Tasa decimal exacta como string (ej. "4000.0000" o "4125.50") para evitar flotantes */
  rate: string;
  effectiveDate: string; // YYYY-MM-DD
  source: string; // ej. 'Liquidación Bancolombia', 'TRM Superfinanciera', 'Registro manual'
  notes?: string;
  createdAt: string;
}

/**
 * Registro financiero de ingreso (sesión nacional COP o internacional USD, pago parcial, reembolso, contracargo).
 * Nota de privacidad: nunca almacenar diagnósticos ni notas clínicas aquí; usar `internalRef`.
 */
export interface FinancialIncomeRecord {
  id: string;
  /** Identificador único de pago para idempotencia absoluta (evita duplicados de Analytics/webhooks) */
  externalPaymentId: string;
  /** Referencia interna anónima (ej. SES-20261211-01) — sin datos clínicos sensibles */
  internalRef: string;
  concept: string;
  periodKey: string; // YYYY-MM (fecha efectiva del cobro)
  serviceDate: string; // YYYY-MM-DD (fecha de la sesión)
  paymentDate?: string; // YYYY-MM-DD (fecha efectiva del cobro)

  agendaStatus: AgendaStatus;
  paymentStatus: PaymentFinancialStatus;

  /** Precio histórico pactado de la sesión en su moneda original (ej. 120000 COP o 40.00 USD) */
  agreedPriceMinor: number; // COP en pesos enteros; USD en centavos (ej. 4000 = $40.00 USD)
  currency: CurrencyCode;
  /** Importe bruto efectivamente pagado en moneda original (COP enteros; USD centavos) */
  grossAmountMinor: number;
  /** Si el registro se ingresó como neto recibido en banco (evita descontar comisiones dos veces) */
  amountEntryMode: IncomeAmountEntryMode;
  /** Si el monto corresponde a un anticipo de servicio futuro aún no elegible como ingreso */
  isAdvancePrepayment?: boolean;
  isAdvanceRecognized?: boolean;

  /** Conversión multidivisa (obligatoria para USD salvo liquidación bancaria COP directa) */
  fxRate?: string; // ej. "4000.0000" COP por 1 USD
  fxSource?: string;
  fxConversionDate?: string;
  /** Liquidación bancaria real recibida en COP (si existe, prevalece para conciliación) */
  bankSettlementCOP?: number;

  /** Comisiones asociadas en COP (si amountEntryMode === 'net_received' son solo informativas) */
  platformFeeCOP: number;
  bankFeeCOP: number;
  fxConversionFeeCOP: number;

  /** Devoluciones o contracargos aplicados en COP */
  refundAmountCOP: number;
  chargebackAmountCOP: number;

  paymentMethod?: string;
  reference?: string;
  reconciliationStatus: ReconciliationStatus;
  source: 'manual' | 'analytics_sync' | 'migration';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Gasto empresarial inteligente con clasificación A–M, porcentaje de uso empresarial,
 * soporte multidivisa y protección contra doble contabilización (reembolsos a socios / vasijas).
 */
export interface BusinessExpenseRecord {
  id: string;
  title: string;
  description?: string;
  category: FinanceExpenseCategory;
  subcategory?: string;
  classification: ExpenseClassificationCode;
  /** Importe bruto original en unidades menores (COP enteros; USD centavos) */
  amountMinor: number;
  currency: CurrencyCode;
  fxRate?: string;
  fxSource?: string;
  fxConversionDate?: string;
  bankSettlementCOP?: number;
  /** Fecha efectiva del gasto YYYY-MM-DD */
  date: string;
  periodKey: string; // YYYY-MM
  paidBy: string; // 'rich-moshe' | 'mariana-caicedo'
  paymentMethod?: string;
  receiptRef?: string;
  frequency: ExpenseFrequency;
  isRecurring: boolean;
  /** Clave única de regla recurrente para garantizar idempotencia 1 vez por periodo */
  recurringRuleId?: string;
  paymentStatus: ExpensePaymentStatus;
  /** Porcentaje de uso empresarial (0 a 100, default 100). Ej. 60% en gasto compartido. */
  businessUsePct: number;
  /** Override explícito solo para clasificaciones que lo permiten (A–H); I–M siempre false */
  maaserEligible: boolean;
  classificationJustification?: string;
  /** Si el socio pagó con tarjeta personal y queda pendiente reembolso (el gasto se cuenta 1 vez) */
  paidWithPersonalCard?: boolean;
  /** Si este movimiento es el reembolso al socio (NO duplica el gasto en la base del diezmo) */
  isOwnerReimbursement?: boolean;
  reimbursesExpenseId?: string;
  /** Si este gasto consume reserva de una Vasija (libera la reserva sin duplicar salida) */
  fundedByVesselId?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

/**
 * Entrega (parcial o total) o reversión trazable del Maaser Kesafim.
 * Nunca se eliminan registros históricos: las correcciones se registran como reversiones.
 */
export interface MaaserDeliveryRecord {
  id: string;
  periodKey: string; // YYYY-MM al que corresponde
  deliveryDate: string; // YYYY-MM-DD
  amountCOP: number; // entero positivo (si isReversal === true, resta del entregado neto)
  currency: CurrencyCode;
  originalAmountMinor?: number;
  fxRate?: string;
  recipientName?: string;
  recipientType: MaaserRecipientType;
  deliveryMethod: string;
  reference?: string;
  receiptRef?: string;
  notes?: string;
  /** True si es una reversión contable trazable de una entrega previa */
  isReversal?: boolean;
  reversesDeliveryId?: string;
  /** True si es ofrenda voluntaria adicional (independiente del 10% obligatorio) */
  isAdditionalOffering?: boolean;
  createdBy: string;
  createdAt: string;
}

/**
 * Confirmación opcional del usuario de traslado físico a cuenta/bolsillo separado de Maaser.
 * Representa un estado distinto del mismo dinero reservado — jamás se resta de nuevo.
 */
export interface MaaserAccountSeparation {
  periodKey: string;
  separatedAmountCOP: number;
  accountLabel?: string;
  separatedAt: string;
  confirmedBy: string;
}

/**
 * Vasija voluntaria de distribución sobre BASE_VASIJAS = MAX(0, U - D).
 * Independiente 100% del Diezmo (su límite global es 0%–100% propio).
 */
export interface DistributionVessel {
  id: string;
  name: string;
  percentage: number; // 0 a 100 (% sobre saldo posterior al diezmo)
  color: string;
  icon: FinanceVasijaIcon;
  description?: string;
  isActive: boolean;
  targetAmountCOP?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface VesselMovement {
  id: string;
  vesselId: string;
  periodKey: string;
  date: string;
  type: 'consumo_vinculado' | 'ajuste_manual';
  amountCOP: number;
  linkedExpenseId?: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface FinanceAuditLog {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  entityType:
    | 'income'
    | 'expense'
    | 'maaser_delivery'
    | 'maaser_separation'
    | 'vessel'
    | 'vessel_movement'
    | 'period'
    | 'policy';
  entityId: string;
  action: string;
  reason?: string;
  previousValue?: unknown;
  nextValue?: unknown;
}

export interface VesselAllocationResult {
  vesselId: string;
  name: string;
  color: string;
  icon: FinanceVasijaIcon;
  percentage: number;
  isActive: boolean;
  targetAmountCOP?: number;
  allocatedCOP: number;
  consumedCOP: number;
  remainingReserveCOP: number;
  /** Porcentaje expresado sobre BASE_VASIJAS */
  pctOfVesselBase: number;
  /** Porcentaje expresado sobre Utilidad Base (U) */
  pctOfOperatingProfit: number;
}

export interface MaaserSummaryResult {
  periodKey: string;
  basePositiveCOP: number; // B = MAX(0, U)
  percentage: number; // 10 fijo
  calculatedCOP: number; // D = ROUND_HALF_UP(B * 0.10)
  reservedCOP: number; // D (reserva lógica excluida del saldo libre)
  separatedInAccountCOP: number; // traslado físico confirmado por el usuario (si existe)
  deliveredCOP: number; // entregas netas aplicadas (sin reversiones ni ofrendas aparte)
  additionalOfferingsCOP: number; // ofrendas voluntarias independientes
  pendingCOP: number; // MAX(0, D - deliveredCOP)
  excessCOP: number; // MAX(0, deliveredCOP - D)
  deliveryProgressPct: number; // 0..100
  status: MaaserDeliveryStatus;
  requiresExcessReview: boolean;
  excessDecision?: MaaserExcessDecision;
}

export interface PeriodCloseChecklist {
  canCloseCleanly: boolean;
  warningsCount: number;
  items: Array<{
    id: string;
    label: string;
    count: number;
    severity: 'ok' | 'warning' | 'blocker';
    detail: string;
  }>;
}

export interface PeriodCalculationResult {
  periodKey: string;
  policyVersion: string;
  periodStatus: PeriodStatus;
  isFromImmutableSnapshot: boolean;
  isProvisional: boolean;
  provisionalReasons: string[];

  // Variables canónicas obligatorias (Sección 04)
  I_collectedIncomeCOP: number;
  R_refundsAndChargebacksCOP: number;
  G_eligibleExpensesCOP: number;
  U_baseResultCOP: number; // U = I - R - G
  B_maaserBaseCOP: number; // B = MAX(0, U)
  D_maaserCalculatedCOP: number; // D = ROUND_HALF_UP(B * 0.10)
  A_postMaaserResultCOP: number; // A = U - D
  BASE_VASIJAS_COP: number; // MAX(0, A)
  V_vesselsTotalCOP: number; // SUMA(vasijas)
  L_freeAvailableCOP: number; // L = A - V (si U <= 0: D=0, V=0, L=U)

  // Métricas complementarias explícitamente separadas (nunca contaminan U ni D)
  nonEligibleOutflowsCOP: number; // Categorías I–M o parte personal de gastos compartidos
  scheduledExpensesCOP: number; // Gastos programados aún no vencidos/pagados
  commissionsIncludedCOP: number; // Total comisiones informativas/deducidas
  accountsReceivableCOP: number; // Sesiones realizadas o confirmadas pendientes de pago
  advancesPendingRecognitionCOP: number; // Anticipos futuros aún no elegibles
  pendingFxMovementsCount: number; // Movimientos USD sin tasa conciliada
  pendingFxTotalUsdCents: number; // Suma USD pendiente de tasa (en centavos)

  // Desglose nacional vs internacional (solo cobros elegibles)
  nationalIncomeCOP: number;
  internationalIncomeCOP: number;
  internationalIncomeUsdCents: number;
  paidSessionsCount: number;
  unpaidSessionsCount: number;

  // Márgenes con denominador explícito
  operatingMarginPct: number; // U / I * 100 (0 si I <= 0)
  expensesOverIncomePct: number; // G / I * 100 (0 si I <= 0)
  postMaaserOverIncomePct: number; // A / I * 100 (0 si I <= 0)
  postMaaserOverBasePct: number; // A / B * 100 (90% si B > 0, 0 si B === 0)
  maaserOverBasePct: number; // D / B * 100 (10% si B > 0, 0 si B === 0)

  // Maaser Kesafim & Vasijas
  maaser: MaaserSummaryResult;
  vessels: VesselAllocationResult[];
  totalVesselsPct: number; // 0..100% sobre BASE_VASIJAS
  unallocatedVesselsPct: number; // 100 - totalVesselsPct

  // Desglose de gastos elegibles por categoría (denominador = G_eligibleExpensesCOP)
  expenseCategoryBreakdown: Array<{
    category: FinanceExpenseCategory;
    amountCOP: number;
    pctOfExpenses: number; // suma 100% de G
    pctOfIncome: number; // G_cat / I
  }>;

  // Desglose por clasificación A–M
  classificationBreakdown: Array<{
    code: ExpenseClassificationCode;
    eligibleCOP: number;
    nonEligibleCOP: number;
    totalCOP: number;
  }>;

  // Auditoría previa al cierre
  closeChecklist: PeriodCloseChecklist;
}

export interface PeriodImmutableSnapshot {
  periodKey: string;
  closedAt: string;
  closedBy: string;
  policyVersion: string;
  result: Omit<PeriodCalculationResult, 'isFromImmutableSnapshot' | 'periodStatus' | 'closeChecklist'>;
  sourceCounts: {
    incomes: number;
    expenses: number;
    deliveries: number;
    vessels: number;
  };
}

export interface FinancialPeriodRecord {
  periodKey: string;
  status: PeriodStatus;
  closedAt?: string;
  closedBy?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenReason?: string;
  excessDecision?: MaaserExcessDecision;
  snapshot?: PeriodImmutableSnapshot;
}

export interface AnnualReconciliationSummary {
  year: number;
  sumMonthlyCollectedIncomeCOP: number;
  sumMonthlyRefundsCOP: number;
  sumMonthlyEligibleExpensesCOP: number;
  annualConsolidatedResultCOP: number;
  sumMonthlyMaaserCalculatedCOP: number;
  sumMonthlyMaaserDeliveredCOP: number;
  tenPercentOfAnnualConsolidatedCOP: number;
  informativeDifferenceCOP: number; // sumMonthlyMaaserCalculated - tenPercentOfAnnualConsolidated
  monthsWithLoss: string[];
}

export interface FinanceModuleState {
  policy: FinancePolicyConfig;
  incomes: FinancialIncomeRecord[];
  expenses: BusinessExpenseRecord[];
  maaserDeliveries: MaaserDeliveryRecord[];
  maaserSeparations: Record<string, MaaserAccountSeparation>;
  vessels: DistributionVessel[];
  vesselMovements: VesselMovement[];
  periods: Record<string, FinancialPeriodRecord>;
  exchangeRates: ExchangeRateRecord[];
  auditLogs: FinanceAuditLog[];
  /** Marcador de migración no destructiva desde formato legado */
  migratedLegacyV1?: boolean;
  legacyComparisonDismissed?: boolean;
}
