// ==============================================================================
// SUITE SOULMAR · MOTOR FINANCIERO CENTRALIZADO & MAASER KESAFIM (EXACTO BIGINT)
// Política: MK-2026.1-CO · Opción B (Maaser prioritario 10%, independiente de Vasijas)
// Cero aritmética de punto flotante para cálculos monetarios (100% BigInt).
// Fuente única de verdad para Backend, UI, Gráficas, Analytics y Exportaciones.
// ==============================================================================

import type {
  AnnualReconciliationSummary,
  BusinessExpenseRecord,
  DistributionVessel,
  ExpenseClassificationCode,
  FinanceModuleState,
  FinancePolicyConfig,
  FinancialIncomeRecord,
  FinancialPeriodRecord,
  MaaserAccountSeparation,
  MaaserDeliveryRecord,
  MaaserDeliveryStatus,
  PeriodCalculationResult,
  PeriodCloseChecklist,
  PeriodImmutableSnapshot,
  VesselAllocationResult,
  VesselMovement,
} from '@/types/finance';
import type { FinanceExpense, FinanceExpenseCategory, FinanceTitheStatusMap, FinanceVasija } from '@/types/soulmar';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';

export const FINANCE_POLICY_VERSION = 'MK-2026.1-CO';
export const MAASER_PERCENTAGE = 10;
export const MAASER_PERCENTAGE_SCALED_100 = 1000n; // 10.00% * 100

/** Clasificaciones que JAMÁS reducen la base del diezmo (Sección 08) */
export const NON_DEDUCTIBLE_CLASSIFICATIONS: ReadonlySet<ExpenseClassificationCode> = new Set([
  'I', // Reservas internas
  'J', // Distribución de utilidades
  'K', // Retiros personales
  'L', // Diezmos
  'M', // Ofrendas voluntarias
]);

export const EXPENSE_CLASSIFICATION_CATALOG: ReadonlyArray<{
  code: ExpenseClassificationCode;
  label: string;
  shortLabel: string;
  defaultMaaserEligible: boolean;
  lockedNonEligible: boolean;
  requiresPolicyNote?: boolean;
  description: string;
}> = [
  {
    code: 'A',
    label: 'A · Costos de prestación del servicio',
    shortLabel: 'Prestación',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    description: 'Herramientas clínicas, videollamadas, historia clínica y costos directos de consulta.',
  },
  {
    code: 'B',
    label: 'B · Gastos operativos',
    shortLabel: 'Operativos',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    description: 'Servicios esenciales, internet empresarial, papelería y operación administrativa.',
  },
  {
    code: 'C',
    label: 'C · Marketing y publicidad ejecutada',
    shortLabel: 'Marketing',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    description: 'Pauta digital, diseño, edición de contenido y adquisición de pacientes.',
  },
  {
    code: 'D',
    label: 'D · Tecnología y software',
    shortLabel: 'Tecnología',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    description: 'Suscripciones SaaS, hosting, dominios, IA y licencias de producción.',
  },
  {
    code: 'E',
    label: 'E · Honorarios profesionales reales',
    shortLabel: 'Honorarios',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    description: 'Contador, asesoría legal o servicios profesionales facturados (no retiros de socios).',
  },
  {
    code: 'F',
    label: 'F · Comisiones financieras',
    shortLabel: 'Comisiones',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    description: 'Comisiones de pasarela, bancarias o cambiarias no descontadas previamente del ingreso.',
  },
  {
    code: 'G',
    label: 'G · Obligaciones tributarias verificadas',
    shortLabel: 'Impuestos',
    defaultMaaserEligible: true,
    lockedNonEligible: false,
    requiresPolicyNote: true,
    description: 'Impuestos efectivamente liquidados y pagados (no reservas tributarias).',
  },
  {
    code: 'H',
    label: 'H · Activos e inversiones',
    shortLabel: 'Activos',
    defaultMaaserEligible: false,
    lockedNonEligible: false,
    requiresPolicyNote: true,
    description: 'Equipos o inversiones de capital; sujetos a política explícita antes de deducirse.',
  },
  {
    code: 'I',
    label: 'I · Reservas internas',
    shortLabel: 'Reservas',
    defaultMaaserEligible: false,
    lockedNonEligible: true,
    description: 'Ahorro o reservas empresariales — no reducen la base del diezmo.',
  },
  {
    code: 'J',
    label: 'J · Distribución de utilidades',
    shortLabel: 'Utilidades',
    defaultMaaserEligible: false,
    lockedNonEligible: true,
    description: 'Reparto de ganancias a propietarios — no reduce la base del diezmo.',
  },
  {
    code: 'K',
    label: 'K · Retiros personales',
    shortLabel: 'Retiros',
    defaultMaaserEligible: false,
    lockedNonEligible: true,
    description: 'Gastos o retiros personales — no reducen la base del diezmo.',
  },
  {
    code: 'L',
    label: 'L · Diezmos',
    shortLabel: 'Diezmos',
    defaultMaaserEligible: false,
    lockedNonEligible: true,
    description: 'El propio diezmo jamás se deduce de su propia base.',
  },
  {
    code: 'M',
    label: 'M · Ofrendas voluntarias',
    shortLabel: 'Ofrendas',
    defaultMaaserEligible: false,
    lockedNonEligible: true,
    description: 'Donaciones u ofrendas voluntarias — independientes del Maaser Kesafim.',
  },
];

/** Plantillas opcionales de Vasijas (inicialmente desactivadas hasta decisión explícita del usuario) */
export const OPTIONAL_VESSEL_TEMPLATES: ReadonlyArray<{
  templateId: string;
  name: string;
  percentage: number;
  color: string;
  icon: DistributionVessel['icon'];
  description: string;
}> = [
  {
    templateId: 'tpl-marketing',
    name: 'Marketing y adquisición',
    percentage: 20,
    color: '#A78BF7',
    icon: 'trending',
    description: 'Pauta, contenido y crecimiento orgánico para captar nuevos pacientes.',
  },
  {
    templateId: 'tpl-emergencia',
    name: 'Fondo de emergencia',
    percentage: 15,
    color: '#8DA9C3',
    icon: 'shield',
    description: 'Colchón de liquidez operativa para imprevistos clínicos o tecnológicos.',
  },
  {
    templateId: 'tpl-tecnologia',
    name: 'Tecnología e innovación',
    percentage: 10,
    color: '#067EFC',
    icon: 'briefcase',
    description: 'Plataformas, automatización y mejora continua de la experiencia virtual.',
  },
  {
    templateId: 'tpl-formacion',
    name: 'Formación profesional',
    percentage: 5,
    color: '#C1FF38',
    icon: 'graduation',
    description: 'Especializaciones clínicas, congresos y educación continuada.',
  },
  {
    templateId: 'tpl-propietarios',
    name: 'Distribución a propietarios',
    percentage: 50,
    color: '#C9CAA4',
    icon: 'landmark',
    description: 'Utilidades libres asignadas a los propietarios tras diezmo y reservas.',
  },
];

export const DEFAULT_FINANCE_POLICY: FinancePolicyConfig = {
  version: FINANCE_POLICY_VERSION,
  defaultNationalSessionPriceCOP: 120000,
  defaultInternationalSessionPriceUSD: 40,
  tithePercentage: MAASER_PERCENTAGE,
  periodMode: 'monthly',
  carryOverLossesBetweenMonths: false,
  includeVerifiedTaxesInBase: true,
  includeCapitalAssetsInBase: false,
  updatedAt: '2026-12-13T00:00:00.000Z',
};

export function createEmptyFinanceState(): FinanceModuleState {
  return {
    policy: { ...DEFAULT_FINANCE_POLICY },
    incomes: [],
    expenses: [],
    maaserDeliveries: [],
    maaserSeparations: {},
    vessels: [],
    vesselMovements: [],
    periods: {},
    exchangeRates: [],
    auditLogs: [],
  };
}

// ==============================================================================
// PRIMITIVAS EXACTAS EN BIGINT (ZERO FLOATING POINT ARITHMETIC)
// ==============================================================================

/**
 * Redondeo comercial HALF_UP exacto sobre división entera BigInt:
 * Para n >= 0: floor((2*n + d) / (2*d)).
 * Para n < 0: simétrico hacia afuera (-roundHalfUpDiv(-n, d)).
 */
export function roundHalfUpDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) {
    throw new Error('Division by zero in monetary calculation');
  }
  const neg = (numerator < 0n) !== (denominator < 0n);
  const absN = numerator < 0n ? -numerator : numerator;
  const absD = denominator < 0n ? -denominator : denominator;
  const rounded = (absN * 2n + absD) / (absD * 2n);
  return neg ? -rounded : rounded;
}

/**
 * Parsea un número decimal (string o number) a un BigInt escalado por 10^decimals
 * usando únicamente manipulación de texto (sin aritmética flotante binaria).
 */
export function parseDecimalToScaledBigInt(input: string | number, decimals: number): bigint {
  const raw = String(input ?? '').trim().replace(/,/g, '.');
  if (!raw) return 0n;
  const negative = raw.startsWith('-');
  const unsigned = negative ? raw.slice(1) : raw;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) return 0n;

  const [intPart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = fracPart.padEnd(decimals + 1, '0');
  const keptFrac = paddedFrac.slice(0, decimals);
  const nextDigit = Number(paddedFrac[decimals] || '0');
  let scaled = BigInt(`${intPart}${keptFrac}`);
  if (nextDigit >= 5) {
    scaled += 1n;
  }
  return negative ? -scaled : scaled;
}

/** Convierte centavos de USD y tasa COP/USD (string decimal) a pesos COP enteros con HALF_UP */
export function convertUsdCentsToCop(usdCents: bigint, fxRateStr: string): bigint {
  const rateScaled1e4 = parseDecimalToScaledBigInt(fxRateStr, 4);
  if (rateScaled1e4 <= 0n || usdCents === 0n) return 0n;
  // (usdCents / 100) * (rateScaled1e4 / 10_000) = (usdCents * rateScaled1e4) / 1_000_000
  return roundHalfUpDiv(usdCents * rateScaled1e4, 1_000_000n);
}

/** Aplica un porcentaje (escalado x100, ej. 15% = 1500n, 10.5% = 1050n) con HALF_UP exacto */
export function applyPercentageHalfUp(baseCop: bigint, pctScaled100: bigint): bigint {
  if (baseCop === 0n || pctScaled100 === 0n) return 0n;
  return roundHalfUpDiv(baseCop * pctScaled100, 10_000n);
}

/** Calcula porcentaje con 2 decimales de precisión sin NaN/Infinity (ej. 34.54) */
export function safePercent2(numerator: bigint, denominator: bigint): number {
  if (denominator <= 0n) return 0;
  const scaled = roundHalfUpDiv(numerator * 10_000n, denominator);
  return Number(scaled) / 100;
}

export function bigIntToSafeNumber(val: bigint): number {
  return Number(val);
}

export function toBigIntSafe(value: number | bigint | undefined | null): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0n;
  return BigInt(Math.trunc(value));
}

// ==============================================================================
// UTILIDADES DE FORMATO MONETARIO (CO)
// ==============================================================================

export function formatCOPExact(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}$${formatted} COP`;
}

export function formatUSDFromCents(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  const formattedDollars = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${formattedDollars}.${rem} USD`;
}

export function formatPctES(pct: number): string {
  if (!Number.isFinite(pct)) return '0 %';
  const rounded = Math.round(pct * 100) / 100;
  if (Number.isInteger(rounded)) return `${rounded} %`;
  return `${rounded.toFixed(2).replace('.', ',')} %`;
}

// ==============================================================================
// IDEMPOTENCIA Y DEDUPLICACIÓN
// ==============================================================================

/** Deduplica ingresos por externalPaymentId (evita doble contabilización por sync/webhooks) */
export function deduplicateIncomesByPaymentId(
  incomes: FinancialIncomeRecord[]
): { unique: FinancialIncomeRecord[]; duplicatesCount: number } {
  const map = new Map<string, FinancialIncomeRecord>();
  let duplicatesCount = 0;

  for (const item of incomes) {
    const key = (item.externalPaymentId || item.id).trim().toLowerCase();
    if (!key) continue;
    if (map.has(key)) {
      duplicatesCount += 1;
      continue;
    }
    map.set(key, item);
  }

  return { unique: Array.from(map.values()), duplicatesCount };
}

/**
 * Genera gastos recurrentes de forma estrictamente idempotente (1 sola vez por regla y periodo).
 * Ejecutar 10 veces sobre el mismo periodo produce exactamente 1 instancia por regla.
 */
export function generateRecurringExpensesIdempotent(
  existingExpenses: BusinessExpenseRecord[],
  targetPeriodKey: string,
  actorId: string,
  defaultDay = '01'
): { created: BusinessExpenseRecord[]; combined: BusinessExpenseRecord[] } {
  const existingKeys = new Set<string>();
  const templates = new Map<string, BusinessExpenseRecord>();

  for (const exp of existingExpenses) {
    const ruleKey =
      exp.recurringRuleId ||
      `rule-${exp.title.trim().toLowerCase()}-${exp.category}-${exp.classification}`;
    if (exp.periodKey === targetPeriodKey || exp.date.startsWith(targetPeriodKey)) {
      existingKeys.add(`${ruleKey}::${targetPeriodKey}`);
    }
    if (exp.isRecurring && exp.frequency === 'mensual') {
      if (!templates.has(ruleKey)) {
        templates.set(ruleKey, { ...exp, recurringRuleId: ruleKey });
      }
    }
  }

  const created: BusinessExpenseRecord[] = [];
  const nowIso = new Date().toISOString();

  for (const [ruleKey, tpl] of templates.entries()) {
    const compositeKey = `${ruleKey}::${targetPeriodKey}`;
    if (existingKeys.has(compositeKey)) continue;

    existingKeys.add(compositeKey);
    const tplDay = tpl.date?.slice(8, 10) || defaultDay;
    const clampedDay = Math.min(28, Math.max(1, Number(tplDay) || 1));
    const dateStr = `${targetPeriodKey}-${String(clampedDay).padStart(2, '0')}`;

    created.push({
      ...tpl,
      id: `gasto-rec-${targetPeriodKey}-${ruleKey.replace(/[^a-z0-9_-]/gi, '').slice(0, 32)}`,
      date: dateStr,
      periodKey: targetPeriodKey,
      recurringRuleId: ruleKey,
      paymentStatus: 'pagado',
      createdBy: actorId,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  return {
    created,
    combined: [...created, ...existingExpenses],
  };
}

// ==============================================================================
// EVALUACIÓN DE INGRESOS (MULTIDIVISA, COMISIONES, REEMBOLSOS, ANTICIPOS, CXC)
// ==============================================================================

export interface EvaluatedIncome {
  record: FinancialIncomeRecord;
  collectedGrossCOP: bigint; // Aporta a I
  refundsAndChargebacksCOP: bigint; // Aporta a R
  deductibleFeesCOP: bigint; // Aporta a G (solo si NO fueron descontadas previamente)
  informationalFeesCOP: bigint; // Total comisiones (incluidas o deducidas)
  accountsReceivableCOP: bigint; // Saldo pendiente de cobro
  advancePendingCOP: bigint; // Anticipo no reconocido aún
  pendingFxReconciliation: boolean;
  pendingFxUsdCents: bigint;
  isNational: boolean;
  isInternational: boolean;
  internationalUsdCents: bigint;
  isPaidSession: boolean;
  isUnpaidSession: boolean;
}

export function evaluateIncomeRecord(inc: FinancialIncomeRecord): EvaluatedIncome {
  const isInternational = inc.currency === 'USD';
  const isNational = !isInternational;

  const platformFee = toBigIntSafe(inc.platformFeeCOP);
  const bankFee = toBigIntSafe(inc.bankFeeCOP);
  const fxFee = toBigIntSafe(inc.fxConversionFeeCOP);
  const totalFees = platformFee + bankFee + fxFee;

  const agreedMinor = toBigIntSafe(inc.agreedPriceMinor);
  const grossPaidMinor = toBigIntSafe(inc.grossAmountMinor);

  // Helper de conversión de unidades menores a COP
  const toCop = (minor: bigint): { cop: bigint; missingFx: boolean } => {
    if (minor <= 0n) return { cop: 0n, missingFx: false };
    if (inc.currency === 'COP') return { cop: minor, missingFx: false };
    if (inc.bankSettlementCOP && inc.bankSettlementCOP > 0) {
      // Si el importe es el cobro completo, usar liquidación bancaria real
      if (minor === grossPaidMinor) {
        return { cop: toBigIntSafe(inc.bankSettlementCOP), missingFx: false };
      }
      if (grossPaidMinor > 0n) {
        return {
          cop: roundHalfUpDiv(toBigIntSafe(inc.bankSettlementCOP) * minor, grossPaidMinor),
          missingFx: false,
        };
      }
    }
    if (inc.fxRate && parseDecimalToScaledBigInt(inc.fxRate, 4) > 0n) {
      return { cop: convertUsdCentsToCop(minor, inc.fxRate), missingFx: false };
    }
    return { cop: 0n, missingFx: true };
  };

  // 1. Sesión sin pago (pendiente_pago): jamás genera ingresos ni diezmo
  if (inc.paymentStatus === 'pendiente_pago') {
    const isReceivable = inc.agendaStatus === 'realizada' || inc.agendaStatus === 'confirmada';
    const convertedAgreed = isReceivable ? toCop(agreedMinor) : { cop: 0n, missingFx: false };
    return {
      record: inc,
      collectedGrossCOP: 0n,
      refundsAndChargebacksCOP: 0n,
      deductibleFeesCOP: 0n,
      informationalFeesCOP: 0n,
      accountsReceivableCOP: isReceivable ? convertedAgreed.cop : 0n,
      advancePendingCOP: 0n,
      pendingFxReconciliation: isReceivable && convertedAgreed.missingFx,
      pendingFxUsdCents: isReceivable && convertedAgreed.missingFx ? agreedMinor : 0n,
      isNational,
      isInternational,
      internationalUsdCents: 0n,
      isPaidSession: false,
      isUnpaidSession: isReceivable,
    };
  }

  // 2. Conversión del importe cobrado
  const convertedPaid = toCop(grossPaidMinor);
  if (convertedPaid.missingFx) {
    // Multidivisa USD sin tasa conciliada: conservar movimiento, NO inventar COP, marcar provisional
    return {
      record: inc,
      collectedGrossCOP: 0n,
      refundsAndChargebacksCOP: 0n,
      deductibleFeesCOP: 0n,
      informationalFeesCOP: totalFees,
      accountsReceivableCOP: 0n,
      advancePendingCOP: 0n,
      pendingFxReconciliation: true,
      pendingFxUsdCents: grossPaidMinor,
      isNational,
      isInternational,
      internationalUsdCents: grossPaidMinor,
      isPaidSession: true,
      isUnpaidSession: false,
    };
  }

  // 3. Anticipo futuro aún no reconocido como ingreso elegible
  if (inc.isAdvancePrepayment && !inc.isAdvanceRecognized) {
    return {
      record: inc,
      collectedGrossCOP: 0n,
      refundsAndChargebacksCOP: 0n,
      deductibleFeesCOP: 0n,
      informationalFeesCOP: totalFees,
      accountsReceivableCOP: 0n,
      advancePendingCOP: convertedPaid.cop,
      pendingFxReconciliation: false,
      pendingFxUsdCents: 0n,
      isNational,
      isInternational,
      internationalUsdCents: 0n,
      isPaidSession: false,
      isUnpaidSession: false,
    };
  }

  // 4. Cobro elegible + devoluciones/contracargos + cuentas por cobrar por pago parcial
  const collectedGrossCOP = convertedPaid.cop;
  let refundsCOP = toBigIntSafe(inc.refundAmountCOP) + toBigIntSafe(inc.chargebackAmountCOP);
  if (
    (inc.paymentStatus === 'reembolsada' || inc.paymentStatus === 'contracargo') &&
    refundsCOP === 0n
  ) {
    refundsCOP = collectedGrossCOP;
  }

  // Protección absoluta contra doble descuento de comisiones (Caso 18)
  const deductibleFeesCOP = inc.amountEntryMode === 'net_received' ? 0n : totalFees;

  // Pago parcial: cuenta por cobrar = MAX(0, precio pactado - pagado)
  let arCOP = 0n;
  if (inc.paymentStatus === 'pago_parcial' && agreedMinor > grossPaidMinor) {
    const remainingMinor = agreedMinor - grossPaidMinor;
    arCOP = toCop(remainingMinor).cop;
  }

  return {
    record: inc,
    collectedGrossCOP,
    refundsAndChargebacksCOP: refundsCOP,
    deductibleFeesCOP,
    informationalFeesCOP: totalFees,
    accountsReceivableCOP: arCOP,
    advancePendingCOP: 0n,
    pendingFxReconciliation: false,
    pendingFxUsdCents: 0n,
    isNational,
    isInternational,
    internationalUsdCents: isInternational ? grossPaidMinor : 0n,
    isPaidSession: collectedGrossCOP > 0n && refundsCOP < collectedGrossCOP,
    isUnpaidSession: arCOP > 0n,
  };
}

// ==============================================================================
// EVALUACIÓN DE GASTOS (CLASIFICACIÓN A–M, USO EMPRESARIAL %, MULTIDIVISA)
// ==============================================================================

export interface EvaluatedExpense {
  record: BusinessExpenseRecord;
  totalCOP: bigint;
  eligibleCOP: bigint;
  nonEligibleCOP: bigint;
  scheduledCOP: bigint;
  pendingFxReconciliation: boolean;
  pendingFxUsdCents: bigint;
}

export function evaluateExpenseRecord(
  exp: BusinessExpenseRecord,
  policy: FinancePolicyConfig
): EvaluatedExpense {
  const minor = toBigIntSafe(exp.amountMinor);
  let totalCOP = 0n;
  let pendingFx = false;

  if (exp.currency === 'COP') {
    totalCOP = minor;
  } else if (exp.bankSettlementCOP && exp.bankSettlementCOP > 0) {
    totalCOP = toBigIntSafe(exp.bankSettlementCOP);
  } else if (exp.fxRate && parseDecimalToScaledBigInt(exp.fxRate, 4) > 0n) {
    totalCOP = convertUsdCentsToCop(minor, exp.fxRate);
  } else {
    pendingFx = true;
    totalCOP = 0n;
  }

  if (pendingFx) {
    return {
      record: exp,
      totalCOP: 0n,
      eligibleCOP: 0n,
      nonEligibleCOP: 0n,
      scheduledCOP: 0n,
      pendingFxReconciliation: true,
      pendingFxUsdCents: minor,
    };
  }

  // Gastos programados a futuro aún no reducen el resultado actual
  if (exp.paymentStatus === 'programado') {
    return {
      record: exp,
      totalCOP,
      eligibleCOP: 0n,
      nonEligibleCOP: 0n,
      scheduledCOP: totalCOP,
      pendingFxReconciliation: false,
      pendingFxUsdCents: 0n,
    };
  }

  // Reembolso al socio por tarjeta personal: cancela deuda interna sin duplicar el gasto
  if (exp.isOwnerReimbursement) {
    return {
      record: exp,
      totalCOP,
      eligibleCOP: 0n,
      nonEligibleCOP: totalCOP,
      scheduledCOP: 0n,
      pendingFxReconciliation: false,
      pendingFxUsdCents: 0n,
    };
  }

  // Categorías I, J, K, L, M: jamás reducen la base del diezmo
  if (NON_DEDUCTIBLE_CLASSIFICATIONS.has(exp.classification)) {
    return {
      record: exp,
      totalCOP,
      eligibleCOP: 0n,
      nonEligibleCOP: totalCOP,
      scheduledCOP: 0n,
      pendingFxReconciliation: false,
      pendingFxUsdCents: 0n,
    };
  }

  // Política explícita para activos (H) e impuestos (G)
  let policyAllows = exp.maaserEligible;
  if (exp.classification === 'H' && !policy.includeCapitalAssetsInBase) {
    policyAllows = false;
  }
  if (exp.classification === 'G' && (!policy.includeVerifiedTaxesInBase || exp.paymentStatus !== 'pagado')) {
    policyAllows = false;
  }

  if (!policyAllows) {
    return {
      record: exp,
      totalCOP,
      eligibleCOP: 0n,
      nonEligibleCOP: totalCOP,
      scheduledCOP: 0n,
      pendingFxReconciliation: false,
      pendingFxUsdCents: 0n,
    };
  }

  // Porcentaje de uso empresarial (ej. 60% sobre $100.000 = $60.000 elegibles)
  const clampedPct = Math.max(0, Math.min(100, Number.isFinite(exp.businessUsePct) ? exp.businessUsePct : 100));
  const pctScaled100 = parseDecimalToScaledBigInt(String(clampedPct), 2);
  const eligibleCOP = applyPercentageHalfUp(totalCOP, pctScaled100);
  const nonEligibleCOP = totalCOP - eligibleCOP;

  return {
    record: exp,
    totalCOP,
    eligibleCOP,
    nonEligibleCOP,
    scheduledCOP: 0n,
    pendingFxReconciliation: false,
    pendingFxUsdCents: 0n,
  };
}

// ==============================================================================
// DISTRIBUCIÓN DE VASIJAS POR MAYORES RESTOS (DETERMINISTA, CERO DESCUADRE 1 COP)
// ==============================================================================

export function distributeVesselsLargestRemainder(
  baseVasijasCOP: bigint,
  vessels: DistributionVessel[],
  vesselMovements: VesselMovement[],
  periodKey: string,
  baseOperatingProfitCOP: bigint
): {
  allocations: VesselAllocationResult[];
  totalAllocatedCOP: bigint;
  totalActivePct: number;
} {
  const activeVessels = vessels.filter((v) => v.isActive && v.percentage > 0);
  const pctEntries = activeVessels.map((v) => ({
    vessel: v,
    pctScaled100: parseDecimalToScaledBigInt(String(v.percentage), 2),
  }));

  const totalPctScaled = pctEntries.reduce((acc, item) => acc + item.pctScaled100, 0n);
  const clampedTotalPctScaled = totalPctScaled > 10_000n ? 10_000n : totalPctScaled;

  // Consumo vinculado a vasijas en el periodo (libera reserva sin duplicar salida)
  const consumedByVessel = new Map<string, bigint>();
  for (const mov of vesselMovements) {
    if (mov.periodKey !== periodKey) continue;
    const prev = consumedByVessel.get(mov.vesselId) || 0n;
    consumedByVessel.set(mov.vesselId, prev + toBigIntSafe(mov.amountCOP));
  }

  if (baseVasijasCOP <= 0n || pctEntries.length === 0) {
    const zeroAllocs: VesselAllocationResult[] = vessels.map((v) => {
      const consumed = consumedByVessel.get(v.id) || 0n;
      return {
        vesselId: v.id,
        name: v.name,
        color: v.color,
        icon: v.icon,
        percentage: v.percentage,
        isActive: v.isActive,
        targetAmountCOP: v.targetAmountCOP,
        allocatedCOP: 0,
        consumedCOP: bigIntToSafeNumber(consumed),
        remainingReserveCOP: 0,
        pctOfVesselBase: v.isActive ? v.percentage : 0,
        pctOfOperatingProfit: 0,
      };
    });
    return {
      allocations: zeroAllocs,
      totalAllocatedCOP: 0n,
      totalActivePct: Number(clampedTotalPctScaled) / 100,
    };
  }

  // Total exacto a repartir entre todas las vasijas activas
  const targetTotalCOP = applyPercentageHalfUp(baseVasijasCOP, clampedTotalPctScaled);

  // Cuotas piso + residuos exactos
  const quotas = pctEntries.map((item) => {
    const numerator = baseVasijasCOP * item.pctScaled100;
    const floorVal = numerator / 10_000n;
    const remainder = numerator % 10_000n;
    return {
      vessel: item.vessel,
      pctScaled100: item.pctScaled100,
      allocated: floorVal,
      remainder,
    };
  });

  const sumFloor = quotas.reduce((acc, q) => acc + q.allocated, 0n);
  let diff = targetTotalCOP - sumFloor;

  // Orden determinista: mayor resto primero, desempate estable por identificador ascendente
  const sortedForRemainder = [...quotas].sort((a, b) => {
    if (a.remainder !== b.remainder) {
      return b.remainder > a.remainder ? 1 : -1;
    }
    return a.vessel.id.localeCompare(b.vessel.id);
  });

  if (diff > 0n) {
    let idx = 0;
    while (diff > 0n && sortedForRemainder.length > 0) {
      sortedForRemainder[idx % sortedForRemainder.length].allocated += 1n;
      diff -= 1n;
      idx += 1;
    }
  } else if (diff < 0n) {
    // En caso extremo de redondeo hacia abajo, descontar desde el menor resto
    const reverseSorted = [...sortedForRemainder].reverse();
    let idx = 0;
    while (diff < 0n && reverseSorted.length > 0) {
      const candidate = reverseSorted[idx % reverseSorted.length];
      if (candidate.allocated > 0n) {
        candidate.allocated -= 1n;
        diff += 1n;
      }
      idx += 1;
    }
  }

  const allocatedMap = new Map<string, bigint>();
  quotas.forEach((q) => allocatedMap.set(q.vessel.id, q.allocated));

  const allocations: VesselAllocationResult[] = vessels.map((v) => {
    const alloc = v.isActive ? allocatedMap.get(v.id) || 0n : 0n;
    const consumed = consumedByVessel.get(v.id) || 0n;
    const remaining = alloc > consumed ? alloc - consumed : 0n;
    return {
      vesselId: v.id,
      name: v.name,
      color: v.color,
      icon: v.icon,
      percentage: v.percentage,
      isActive: v.isActive,
      targetAmountCOP: v.targetAmountCOP,
      allocatedCOP: bigIntToSafeNumber(alloc),
      consumedCOP: bigIntToSafeNumber(consumed),
      remainingReserveCOP: bigIntToSafeNumber(remaining),
      pctOfVesselBase: safePercent2(alloc, baseVasijasCOP),
      pctOfOperatingProfit: safePercent2(alloc, baseOperatingProfitCOP),
    };
  });

  const verifiedSum = quotas.reduce((acc, q) => acc + q.allocated, 0n);

  return {
    allocations,
    totalAllocatedCOP: verifiedSum,
    totalActivePct: Number(clampedTotalPctScaled) / 100,
  };
}

// ==============================================================================
// MOTOR CENTRAL DE CÁLCULO DE UN PERIODO (OPCIÓN B — MAASER KESAFIM)
// ==============================================================================

export interface CalculatePeriodInput {
  periodKey: string; // YYYY-MM
  policy: FinancePolicyConfig;
  incomes: FinancialIncomeRecord[];
  expenses: BusinessExpenseRecord[];
  maaserDeliveries: MaaserDeliveryRecord[];
  maaserSeparation?: MaaserAccountSeparation;
  vessels: DistributionVessel[];
  vesselMovements: VesselMovement[];
  periodRecord?: FinancialPeriodRecord;
  /** Opcional: gastos recurrentes de meses anteriores pendientes por aplicar */
  pendingRecurringCount?: number;
}

export function calculatePeriodFinances(input: CalculatePeriodInput): PeriodCalculationResult {
  const {
    periodKey,
    policy,
    incomes,
    expenses,
    maaserDeliveries,
    maaserSeparation,
    vessels,
    vesselMovements,
    periodRecord,
    pendingRecurringCount = 0,
  } = input;

  // Caso 17: Si el periodo está CERRADO con instantánea inmutable, preservarla intacta
  if (periodRecord?.status === 'cerrado' && periodRecord.snapshot) {
    const snap = periodRecord.snapshot.result;
    return {
      ...snap,
      periodStatus: 'cerrado',
      isFromImmutableSnapshot: true,
      closeChecklist: {
        canCloseCleanly: true,
        warningsCount: 0,
        items: [
          {
            id: 'closed-immutable',
            label: 'Periodo cerrado con instantánea inmutable',
            count: 0,
            severity: 'ok',
            detail: `Cerrado el ${periodRecord.snapshot.closedAt} bajo política ${periodRecord.snapshot.policyVersion}.`,
          },
        ],
      },
    };
  }

  // 1. Filtrar y deduplicar ingresos del periodo por externalPaymentId (Caso 13)
  const rawPeriodIncomes = incomes.filter(
    (inc) => inc.periodKey === periodKey || (inc.paymentDate || inc.serviceDate).startsWith(periodKey)
  );
  const { unique: periodIncomes, duplicatesCount: duplicateIncomesCount } =
    deduplicateIncomesByPaymentId(rawPeriodIncomes);

  // 2. Filtrar gastos del periodo
  const periodExpenses = expenses.filter(
    (exp) => exp.periodKey === periodKey || exp.date.startsWith(periodKey)
  );

  // Detectar posibles gastos duplicados (mismo título + monto + fecha)
  const expSigSet = new Set<string>();
  let potentialDuplicateExpenses = 0;
  for (const e of periodExpenses) {
    const sig = `${e.title.trim().toLowerCase()}|${e.amountMinor}|${e.date}|${e.currency}`;
    if (expSigSet.has(sig)) potentialDuplicateExpenses += 1;
    else expSigSet.add(sig);
  }

  // 3. Evaluar todos los ingresos en BigInt
  let I = 0n;
  let R = 0n;
  let incomeDeductibleFees = 0n;
  let totalInformationalFees = 0n;
  let accountsReceivable = 0n;
  let advancesPending = 0n;
  let pendingFxCount = 0;
  let pendingFxUsdCents = 0n;
  let nationalIncomeCOP = 0n;
  let internationalIncomeCOP = 0n;
  let internationalIncomeUsdCents = 0n;
  let paidSessionsCount = 0;
  let unpaidSessionsCount = 0;
  let pendingCommissionsCount = 0;

  for (const inc of periodIncomes) {
    if (inc.reconciliationStatus === 'pendiente_comision') {
      pendingCommissionsCount += 1;
    }
    const ev = evaluateIncomeRecord(inc);
    I += ev.collectedGrossCOP;
    R += ev.refundsAndChargebacksCOP;
    incomeDeductibleFees += ev.deductibleFeesCOP;
    totalInformationalFees += ev.informationalFeesCOP;
    accountsReceivable += ev.accountsReceivableCOP;
    advancesPending += ev.advancePendingCOP;
    if (ev.pendingFxReconciliation) {
      pendingFxCount += 1;
      pendingFxUsdCents += ev.pendingFxUsdCents;
    }
    if (ev.isNational) nationalIncomeCOP += ev.collectedGrossCOP;
    if (ev.isInternational) {
      internationalIncomeCOP += ev.collectedGrossCOP;
      internationalIncomeUsdCents += ev.internationalUsdCents;
    }
    if (ev.isPaidSession) paidSessionsCount += 1;
    if (ev.isUnpaidSession) unpaidSessionsCount += 1;
  }

  // 4. Evaluar todos los gastos en BigInt
  let expensesEligible = 0n;
  let nonEligibleOutflows = 0n;
  let scheduledExpenses = 0n;
  let unclassifiedExpensesCount = 0;

  const categoryTotals = new Map<FinanceExpenseCategory, bigint>();
  const classificationTotals = new Map<
    ExpenseClassificationCode,
    { eligible: bigint; nonEligible: bigint; total: bigint }
  >();

  for (const exp of periodExpenses) {
    if (!exp.classification) unclassifiedExpensesCount += 1;
    const ev = evaluateExpenseRecord(exp, policy);
    if (ev.pendingFxReconciliation) {
      pendingFxCount += 1;
      pendingFxUsdCents += ev.pendingFxUsdCents;
    }
    expensesEligible += ev.eligibleCOP;
    nonEligibleOutflows += ev.nonEligibleCOP;
    scheduledExpenses += ev.scheduledCOP;

    if (ev.eligibleCOP > 0n) {
      categoryTotals.set(exp.category, (categoryTotals.get(exp.category) || 0n) + ev.eligibleCOP);
    }

    const prevClass = classificationTotals.get(exp.classification) || {
      eligible: 0n,
      nonEligible: 0n,
      total: 0n,
    };
    classificationTotals.set(exp.classification, {
      eligible: prevClass.eligible + ev.eligibleCOP,
      nonEligible: prevClass.nonEligible + ev.nonEligibleCOP,
      total: prevClass.total + ev.totalCOP,
    });
  }

  // G total elegible = gastos empresariales elegibles + comisiones de ingresos no descontadas previamente
  const G = expensesEligible + incomeDeductibleFees;

  if (incomeDeductibleFees > 0n) {
    const prevF = classificationTotals.get('F') || { eligible: 0n, nonEligible: 0n, total: 0n };
    classificationTotals.set('F', {
      eligible: prevF.eligible + incomeDeductibleFees,
      nonEligible: prevF.nonEligible,
      total: prevF.total + incomeDeductibleFees,
    });
  }

  // 5. FÓRMULAS OBLIGATORIAS DE LA SECCIÓN 04 (OPCIÓN B)
  // U = I - R - G
  const U = I - R - G;
  // B = MAX(0, U)
  const B = U > 0n ? U : 0n;
  // D = ROUND_HALF_UP(B * 0.10)
  const D = B > 0n ? applyPercentageHalfUp(B, MAASER_PERCENTAGE_SCALED_100) : 0n;

  // 6. Historial de entregas y reversiones del Maaser Kesafim para este periodo
  const periodDeliveries = maaserDeliveries.filter((d) => d.periodKey === periodKey);
  let deliveredNet = 0n;
  let additionalOfferings = 0n;

  for (const del of periodDeliveries) {
    const amt = toBigIntSafe(del.amountCOP);
    if (del.isAdditionalOffering) {
      additionalOfferings += del.isReversal ? -amt : amt;
    } else {
      deliveredNet += del.isReversal ? -amt : amt;
    }
  }
  if (deliveredNet < 0n) deliveredNet = 0n;
  if (additionalOfferings < 0n) additionalOfferings = 0n;

  const pendingMaaser = D > deliveredNet ? D - deliveredNet : 0n;
  const excessMaaser = deliveredNet > D ? deliveredNet - D : 0n;
  const separatedInAccount = maaserSeparation ? toBigIntSafe(maaserSeparation.separatedAmountCOP) : 0n;

  let maaserStatus: MaaserDeliveryStatus = 'pendiente';
  if (excessMaaser > 0n) {
    maaserStatus =
      periodRecord?.excessDecision === 'reconocer_ofrenda_adicional'
        ? 'entregado_en_exceso'
        : 'en_revision';
  } else if (D === 0n && deliveredNet === 0n) {
    maaserStatus = 'entregado';
  } else if (deliveredNet === 0n) {
    maaserStatus = 'pendiente';
  } else if (deliveredNet < D) {
    maaserStatus = 'parcialmente_entregado';
  } else {
    maaserStatus = 'entregado';
  }

  // A = U - D (y si existe excedente ya entregado, jamás devolverlo como efectivo recuperado — Caso 11)
  const effectiveMaaserOutflow = D + excessMaaser;
  const A_raw = U - D;
  const A_effectiveForFreeCash = U - effectiveMaaserOutflow;
  const BASE_VASIJAS = A_effectiveForFreeCash > 0n ? A_effectiveForFreeCash : 0n;

  // 7. Distribución de Vasijas sobre BASE_VASIJAS = MAX(0, A) (método mayores restos)
  const {
    allocations: vesselAllocations,
    totalAllocatedCOP: V,
    totalActivePct: totalVesselsPct,
  } = distributeVesselsLargestRemainder(BASE_VASIJAS, vessels, vesselMovements, periodKey, B);

  // Si U <= 0: D = 0, V = 0, L = U (y si hubo excedente ya entregado, se mantiene excluido)
  const L = U <= 0n ? U - excessMaaser : A_effectiveForFreeCash - V;

  // 8. Desglose de categorías de gastos elegibles (denominador = G)
  const expenseCategoryBreakdown = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({
      category,
      amountCOP: bigIntToSafeNumber(amount),
      pctOfExpenses: safePercent2(amount, G),
      pctOfIncome: safePercent2(amount, I),
    }))
    .sort((a, b) => b.amountCOP - a.amountCOP);

  const classificationBreakdown = Array.from(classificationTotals.entries())
    .map(([code, vals]) => ({
      code,
      eligibleCOP: bigIntToSafeNumber(vals.eligible),
      nonEligibleCOP: bigIntToSafeNumber(vals.nonEligible),
      totalCOP: bigIntToSafeNumber(vals.total),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  // 9. Razones provisionales & checklist previo al cierre (Sección 11)
  const provisionalReasons: string[] = [];
  if (pendingFxCount > 0) {
    provisionalReasons.push(
      `${pendingFxCount} movimiento(s) en USD (${formatUSDFromCents(bigIntToSafeNumber(pendingFxUsdCents))}) sin tasa de cambio conciliada.`
    );
  }
  if (pendingCommissionsCount > 0) {
    provisionalReasons.push(`${pendingCommissionsCount} movimiento(s) con comisiones pendientes de conciliar.`);
  }
  if (excessMaaser > 0n && maaserStatus === 'en_revision') {
    provisionalReasons.push(
      `Excedente de diezmo entregado (${formatCOPExact(bigIntToSafeNumber(excessMaaser))}) pendiente de decisión explícita.`
    );
  }

  const checklistItems: PeriodCloseChecklist['items'] = [
    {
      id: 'fx-pending',
      label: 'Diferencias de cambio / USD sin conciliar',
      count: pendingFxCount,
      severity: pendingFxCount > 0 ? 'blocker' : 'ok',
      detail:
        pendingFxCount > 0
          ? `Falta registrar tasa o liquidación bancaria en ${pendingFxCount} movimiento(s) USD.`
          : 'Todas las conversiones multidivisa están conciliadas.',
    },
    {
      id: 'ar-pending',
      label: 'Pagos pendientes (cuentas por cobrar)',
      count: unpaidSessionsCount,
      severity: unpaidSessionsCount > 0 ? 'warning' : 'ok',
      detail:
        unpaidSessionsCount > 0
          ? `${unpaidSessionsCount} sesión(es) por cobrar (${formatCOPExact(bigIntToSafeNumber(accountsReceivable))}).`
          : 'Sin cuentas por cobrar pendientes en el periodo.',
    },
    {
      id: 'commissions-pending',
      label: 'Comisiones pendientes de desglose',
      count: pendingCommissionsCount,
      severity: pendingCommissionsCount > 0 ? 'warning' : 'ok',
      detail:
        pendingCommissionsCount > 0
          ? `${pendingCommissionsCount} cobro(s) requieren confirmación de comisiones.`
          : 'Comisiones verificadas sin doble descuento.',
    },
    {
      id: 'recurring-pending',
      label: 'Gastos recurrentes pendientes de aplicar',
      count: pendingRecurringCount,
      severity: pendingRecurringCount > 0 ? 'warning' : 'ok',
      detail:
        pendingRecurringCount > 0
          ? `${pendingRecurringCount} gasto(s) fijo(s) mensual(es) aún no aplicado(s) en este periodo.`
          : 'Todos los gastos fijos del periodo están aplicados.',
    },
    {
      id: 'unclassified',
      label: 'Obligaciones o gastos sin clasificar',
      count: unclassifiedExpensesCount,
      severity: unclassifiedExpensesCount > 0 ? 'warning' : 'ok',
      detail:
        unclassifiedExpensesCount > 0
          ? `${unclassifiedExpensesCount} movimiento(s) sin clasificación A–M.`
          : 'Todos los gastos tienen clasificación contable A–M.',
    },
    {
      id: 'duplicates',
      label: 'Movimientos duplicados potenciales',
      count: duplicateIncomesCount + potentialDuplicateExpenses,
      severity: duplicateIncomesCount + potentialDuplicateExpenses > 0 ? 'warning' : 'ok',
      detail:
        duplicateIncomesCount + potentialDuplicateExpenses > 0
          ? `${duplicateIncomesCount} cobro(s) deduplicado(s) y ${potentialDuplicateExpenses} posible(s) gasto(s) repetido(s).`
          : 'Sin duplicados detectados.',
    },
    {
      id: 'maaser-excess',
      label: 'Revisión de excedente de Maaser Kesafim',
      count: excessMaaser > 0n && maaserStatus === 'en_revision' ? 1 : 0,
      severity: excessMaaser > 0n && maaserStatus === 'en_revision' ? 'warning' : 'ok',
      detail:
        excessMaaser > 0n
          ? `Entregado histórico (${formatCOPExact(bigIntToSafeNumber(deliveredNet))}) supera el diezmo recalculado (${formatCOPExact(bigIntToSafeNumber(D))}) por ${formatCOPExact(bigIntToSafeNumber(excessMaaser))}.`
          : `Diezmo calculado: ${formatCOPExact(bigIntToSafeNumber(D))} · Entregado: ${formatCOPExact(bigIntToSafeNumber(deliveredNet))}.`,
    },
  ];

  const warningsCount = checklistItems.filter((i) => i.severity !== 'ok').length;
  const hasBlocker = checklistItems.some((i) => i.severity === 'blocker');

  const deliveryProgressPct =
    D > 0n ? Math.min(100, safePercent2(deliveredNet, D)) : deliveredNet > 0n ? 100 : 0;

  return {
    periodKey,
    policyVersion: policy.version,
    periodStatus: periodRecord?.status || 'abierto',
    isFromImmutableSnapshot: false,
    isProvisional: provisionalReasons.length > 0,
    provisionalReasons,

    I_collectedIncomeCOP: bigIntToSafeNumber(I),
    R_refundsAndChargebacksCOP: bigIntToSafeNumber(R),
    G_eligibleExpensesCOP: bigIntToSafeNumber(G),
    U_baseResultCOP: bigIntToSafeNumber(U),
    B_maaserBaseCOP: bigIntToSafeNumber(B),
    D_maaserCalculatedCOP: bigIntToSafeNumber(D),
    A_postMaaserResultCOP: bigIntToSafeNumber(A_raw),
    BASE_VASIJAS_COP: bigIntToSafeNumber(BASE_VASIJAS),
    V_vesselsTotalCOP: bigIntToSafeNumber(V),
    L_freeAvailableCOP: bigIntToSafeNumber(L),

    nonEligibleOutflowsCOP: bigIntToSafeNumber(nonEligibleOutflows),
    scheduledExpensesCOP: bigIntToSafeNumber(scheduledExpenses),
    commissionsIncludedCOP: bigIntToSafeNumber(totalInformationalFees),
    accountsReceivableCOP: bigIntToSafeNumber(accountsReceivable),
    advancesPendingRecognitionCOP: bigIntToSafeNumber(advancesPending),
    pendingFxMovementsCount: pendingFxCount,
    pendingFxTotalUsdCents: bigIntToSafeNumber(pendingFxUsdCents),

    nationalIncomeCOP: bigIntToSafeNumber(nationalIncomeCOP),
    internationalIncomeCOP: bigIntToSafeNumber(internationalIncomeCOP),
    internationalIncomeUsdCents: bigIntToSafeNumber(internationalIncomeUsdCents),
    paidSessionsCount,
    unpaidSessionsCount,

    operatingMarginPct: safePercent2(U, I),
    expensesOverIncomePct: safePercent2(G, I),
    postMaaserOverIncomePct: safePercent2(A_raw > 0n ? A_raw : 0n, I),
    postMaaserOverBasePct: B > 0n ? safePercent2(A_raw > 0n ? A_raw : 0n, B) : 0,
    maaserOverBasePct: B > 0n ? safePercent2(D, B) : 0,

    maaser: {
      periodKey,
      basePositiveCOP: bigIntToSafeNumber(B),
      percentage: MAASER_PERCENTAGE,
      calculatedCOP: bigIntToSafeNumber(D),
      reservedCOP: bigIntToSafeNumber(D),
      separatedInAccountCOP: bigIntToSafeNumber(separatedInAccount),
      deliveredCOP: bigIntToSafeNumber(deliveredNet),
      additionalOfferingsCOP: bigIntToSafeNumber(additionalOfferings),
      pendingCOP: bigIntToSafeNumber(pendingMaaser),
      excessCOP: bigIntToSafeNumber(excessMaaser),
      deliveryProgressPct,
      status: maaserStatus,
      requiresExcessReview: excessMaaser > 0n && maaserStatus === 'en_revision',
      excessDecision: periodRecord?.excessDecision,
    },

    vessels: vesselAllocations,
    totalVesselsPct,
    unallocatedVesselsPct: Math.max(0, Math.round((100 - totalVesselsPct) * 100) / 100),

    expenseCategoryBreakdown,
    classificationBreakdown,

    closeChecklist: {
      canCloseCleanly: !hasBlocker,
      warningsCount,
      items: checklistItems,
    },
  };
}

/** Construye una instantánea inmutable al cerrar un periodo financiero */
export function createImmutablePeriodSnapshot(
  calc: PeriodCalculationResult,
  closedBy: string,
  sourceCounts: PeriodImmutableSnapshot['sourceCounts']
): PeriodImmutableSnapshot {
  const frozen: PeriodImmutableSnapshot['result'] = {
    periodKey: calc.periodKey,
    policyVersion: calc.policyVersion,
    isProvisional: calc.isProvisional,
    provisionalReasons: calc.provisionalReasons,
    I_collectedIncomeCOP: calc.I_collectedIncomeCOP,
    R_refundsAndChargebacksCOP: calc.R_refundsAndChargebacksCOP,
    G_eligibleExpensesCOP: calc.G_eligibleExpensesCOP,
    U_baseResultCOP: calc.U_baseResultCOP,
    B_maaserBaseCOP: calc.B_maaserBaseCOP,
    D_maaserCalculatedCOP: calc.D_maaserCalculatedCOP,
    A_postMaaserResultCOP: calc.A_postMaaserResultCOP,
    BASE_VASIJAS_COP: calc.BASE_VASIJAS_COP,
    V_vesselsTotalCOP: calc.V_vesselsTotalCOP,
    L_freeAvailableCOP: calc.L_freeAvailableCOP,
    nonEligibleOutflowsCOP: calc.nonEligibleOutflowsCOP,
    scheduledExpensesCOP: calc.scheduledExpensesCOP,
    commissionsIncludedCOP: calc.commissionsIncludedCOP,
    accountsReceivableCOP: calc.accountsReceivableCOP,
    advancesPendingRecognitionCOP: calc.advancesPendingRecognitionCOP,
    pendingFxMovementsCount: calc.pendingFxMovementsCount,
    pendingFxTotalUsdCents: calc.pendingFxTotalUsdCents,
    nationalIncomeCOP: calc.nationalIncomeCOP,
    internationalIncomeCOP: calc.internationalIncomeCOP,
    internationalIncomeUsdCents: calc.internationalIncomeUsdCents,
    paidSessionsCount: calc.paidSessionsCount,
    unpaidSessionsCount: calc.unpaidSessionsCount,
    operatingMarginPct: calc.operatingMarginPct,
    expensesOverIncomePct: calc.expensesOverIncomePct,
    postMaaserOverIncomePct: calc.postMaaserOverIncomePct,
    postMaaserOverBasePct: calc.postMaaserOverBasePct,
    maaserOverBasePct: calc.maaserOverBasePct,
    maaser: calc.maaser,
    vessels: calc.vessels,
    totalVesselsPct: calc.totalVesselsPct,
    unallocatedVesselsPct: calc.unallocatedVesselsPct,
    expenseCategoryBreakdown: calc.expenseCategoryBreakdown,
    classificationBreakdown: calc.classificationBreakdown,
  };
  return {
    periodKey: calc.periodKey,
    closedAt: new Date().toISOString(),
    closedBy,
    policyVersion: calc.policyVersion,
    result: frozen,
    sourceCounts,
  };
}

/**
 * Conciliación anual informativa (no modifica cierres mensuales):
 * Compara la suma de diezmos mensuales vs el 10% del resultado anual consolidado.
 */
export function calculateAnnualReconciliation(
  year: number,
  monthlyResults: PeriodCalculationResult[]
): AnnualReconciliationSummary {
  const yearResults = monthlyResults.filter((r) => r.periodKey.startsWith(`${year}-`));

  let sumI = 0n;
  let sumR = 0n;
  let sumG = 0n;
  let sumMonthlyD = 0n;
  let sumDelivered = 0n;
  const monthsWithLoss: string[] = [];

  for (const r of yearResults) {
    sumI += toBigIntSafe(r.I_collectedIncomeCOP);
    sumR += toBigIntSafe(r.R_refundsAndChargebacksCOP);
    sumG += toBigIntSafe(r.G_eligibleExpensesCOP);
    sumMonthlyD += toBigIntSafe(r.D_maaserCalculatedCOP);
    sumDelivered += toBigIntSafe(r.maaser.deliveredCOP);
    if (r.U_baseResultCOP < 0) {
      monthsWithLoss.push(r.periodKey);
    }
  }

  const annualResult = sumI - sumR - sumG;
  const annualPositive = annualResult > 0n ? annualResult : 0n;
  const tenPctAnnual = applyPercentageHalfUp(annualPositive, MAASER_PERCENTAGE_SCALED_100);
  const diff = sumMonthlyD - tenPctAnnual;

  return {
    year,
    sumMonthlyCollectedIncomeCOP: bigIntToSafeNumber(sumI),
    sumMonthlyRefundsCOP: bigIntToSafeNumber(sumR),
    sumMonthlyEligibleExpensesCOP: bigIntToSafeNumber(sumG),
    annualConsolidatedResultCOP: bigIntToSafeNumber(annualResult),
    sumMonthlyMaaserCalculatedCOP: bigIntToSafeNumber(sumMonthlyD),
    sumMonthlyMaaserDeliveredCOP: bigIntToSafeNumber(sumDelivered),
    tenPercentOfAnnualConsolidatedCOP: bigIntToSafeNumber(tenPctAnnual),
    informativeDifferenceCOP: bigIntToSafeNumber(diff),
    monthsWithLoss,
  };
}

// ==============================================================================
// ADAPTADOR NO DESTRUCTIVO DE MIGRACIÓN LEGADA & ANALYTICS SYNC
// ==============================================================================

export function mapLegacyCategoryToClassification(
  category: FinanceExpenseCategory
): ExpenseClassificationCode {
  switch (category) {
    case 'consultorio':
      return 'A';
    case 'operacion':
      return 'D';
    case 'marketing':
      return 'C';
    case 'impuestos':
      return 'G';
    case 'formacion':
      return 'B';
    case 'otros':
    default:
      return 'B';
  }
}

export function convertLegacyExpense(exp: FinanceExpense): BusinessExpenseRecord {
  const classification = mapLegacyCategoryToClassification(exp.category);
  const periodKey = exp.date.slice(0, 7);
  return {
    id: exp.id,
    title: exp.title,
    description: exp.notes || '',
    category: exp.category,
    classification,
    amountMinor: Math.max(0, Math.round(Number(exp.amount) || 0)),
    currency: 'COP',
    date: exp.date,
    periodKey,
    paidBy: exp.paidBy || exp.createdBy || 'mariana-caicedo',
    frequency: exp.isRecurring ? 'mensual' : 'puntual',
    isRecurring: Boolean(exp.isRecurring),
    recurringRuleId: exp.isRecurring
      ? `rule-${exp.title.trim().toLowerCase()}-${exp.category}`
      : undefined,
    paymentStatus: 'pagado',
    businessUsePct: 100,
    maaserEligible: !NON_DEDUCTIBLE_CLASSIFICATIONS.has(classification),
    notes: exp.notes,
    createdBy: exp.createdBy,
    createdAt: exp.createdAt,
  };
}

export function convertLegacyVasija(v: FinanceVasija): DistributionVessel {
  return {
    id: v.id,
    name: v.name,
    percentage: v.percentage,
    color: v.color,
    icon: v.icon,
    description: v.description,
    isActive: true,
    createdBy: v.createdBy,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

/**
 * Sincroniza sesiones de Analytics como registros financieros con ID único idempotente,
 * eliminando diagnósticos clínicos sensibles (solo usa `internalRef`) y respetando
 * registros ya editados manualmente (precios históricos / USD / estado de pago real).
 */
export function buildAnalyticsSyncedIncomes(
  analytics: SoulmarAnalyticsPayload | null,
  existingIncomes: FinancialIncomeRecord[],
  policy: FinancePolicyConfig
): FinancialIncomeRecord[] {
  const existingByExternalId = new Map<string, FinancialIncomeRecord>();
  for (const inc of existingIncomes) {
    existingByExternalId.set((inc.externalPaymentId || inc.id).trim().toLowerCase(), inc);
  }

  const merged: FinancialIncomeRecord[] = [...existingIncomes];
  if (!analytics) return merged;

  const sessionPrice =
    analytics.revenue?.sessionPrice || policy.defaultNationalSessionPriceCOP || 120000;

  // 1. Preferir timelineItems individuales (conservan fecha y hora exactas)
  const timeline = analytics.timelineItems || [];
  const countedByMonth = new Map<string, number>();

  timeline.forEach((item, idx) => {
    if (!item.date) return;
    const periodKey = item.date.slice(0, 7);
    const normalizedTime = (item.time || '00:00').replace(/\s+/g, '').toUpperCase();
    const externalPaymentId = `soulmar-web-${item.date}-${normalizedTime}-${idx}`;
    const lookupKey = externalPaymentId.toLowerCase();

    if (item.status === 'confirmed') {
      countedByMonth.set(periodKey, (countedByMonth.get(periodKey) || 0) + 1);
    }

    if (existingByExternalId.has(lookupKey)) {
      // Preservar precio histórico, divisa y conciliación manual intactos (Caso 14)
      return;
    }

    const agendaStatus =
      item.status === 'confirmed'
        ? 'confirmada'
        : item.status === 'cancelled'
        ? 'cancelada'
        : item.status === 'no_show'
        ? 'inasistencia'
        : 'agendada';

    // Las sesiones confirmadas en soulmar.org pasan por confirmación de pago directo;
    // las pendientes permanecen como pendiente_pago (jamás inflan ingresos ni diezmo).
    const isPaid = item.status === 'confirmed';
    const seq = String(idx + 1).padStart(2, '0');
    const internalRef = `SES-${item.date.replace(/-/g, '')}-${seq}`;

    const record: FinancialIncomeRecord = {
      id: `inc-${externalPaymentId}`,
      externalPaymentId,
      internalRef,
      concept: `Sesión clínica virtual · ${internalRef}`,
      periodKey,
      serviceDate: item.date,
      paymentDate: isPaid ? item.date : undefined,
      agendaStatus,
      paymentStatus: isPaid ? 'pagada' : 'pendiente_pago',
      agreedPriceMinor: sessionPrice,
      currency: 'COP',
      grossAmountMinor: isPaid ? sessionPrice : 0,
      amountEntryMode: 'gross',
      platformFeeCOP: 0,
      bankFeeCOP: 0,
      fxConversionFeeCOP: 0,
      refundAmountCOP: 0,
      chargebackAmountCOP: 0,
      paymentMethod: 'soulmar.org',
      reference: internalRef,
      reconciliationStatus: isPaid ? 'conciliado' : 'provisional',
      source: 'analytics_sync',
      createdBy: 'sistema',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    existingByExternalId.set(lookupKey, record);
    merged.push(record);
  });

  // 2. Respaldo para meses históricos en monthlyData que tengan sesiones sin timelineItem individual
  for (const m of analytics.revenue?.monthlyData || []) {
    if (!m.monthKey || m.count <= 0) continue;
    const alreadyFromTimeline = countedByMonth.get(m.monthKey) || 0;
    const missingCount = Math.max(0, m.count - alreadyFromTimeline);
    if (missingCount <= 0) continue;

    const unitPrice = m.count > 0 ? Math.round(m.revenue / m.count) : sessionPrice;
    for (let i = 0; i < missingCount; i++) {
      const externalPaymentId = `soulmar-web-agg-${m.monthKey}-${i + 1}`;
      const lookupKey = externalPaymentId.toLowerCase();
      if (existingByExternalId.has(lookupKey)) continue;

      const internalRef = `SES-${m.monthKey.replace('-', '')}-H${String(i + 1).padStart(2, '0')}`;
      const record: FinancialIncomeRecord = {
        id: `inc-${externalPaymentId}`,
        externalPaymentId,
        internalRef,
        concept: `Sesión clínica consolidada · ${internalRef}`,
        periodKey: m.monthKey,
        serviceDate: `${m.monthKey}-01`,
        paymentDate: `${m.monthKey}-01`,
        agendaStatus: 'realizada',
        paymentStatus: 'pagada',
        agreedPriceMinor: unitPrice,
        currency: 'COP',
        grossAmountMinor: unitPrice,
        amountEntryMode: 'gross',
        platformFeeCOP: 0,
        bankFeeCOP: 0,
        fxConversionFeeCOP: 0,
        refundAmountCOP: 0,
        chargebackAmountCOP: 0,
        paymentMethod: 'soulmar.org',
        reference: internalRef,
        reconciliationStatus: 'conciliado',
        source: 'analytics_sync',
        createdBy: 'sistema',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      existingByExternalId.set(lookupKey, record);
      merged.push(record);
    }
  }

  return merged;
}

/**
 * Compara la política anterior (vasijas sobre utilidad base U antes del diezmo)
 * con la nueva política Opción B (vasijas sobre saldo posterior al diezmo A = U - D).
 */
export function compareLegacyVsMaaserPolicy(
  baseResultCOP: number,
  vessels: DistributionVessel[]
): Array<{
  vesselId: string;
  name: string;
  percentage: number;
  legacyAmountCOP: number;
  newOptionBAmountCOP: number;
  differenceCOP: number;
}> {
  const U = toBigIntSafe(baseResultCOP);
  const B = U > 0n ? U : 0n;
  const D = B > 0n ? applyPercentageHalfUp(B, MAASER_PERCENTAGE_SCALED_100) : 0n;
  const BASE_VASIJAS = B > D ? B - D : 0n;

  return vessels
    .filter((v) => v.isActive)
    .map((v) => {
      const pct = parseDecimalToScaledBigInt(String(v.percentage), 2);
      const legacyAmt = applyPercentageHalfUp(B, pct);
      const newAmt = applyPercentageHalfUp(BASE_VASIJAS, pct);
      return {
        vesselId: v.id,
        name: v.name,
        percentage: v.percentage,
        legacyAmountCOP: bigIntToSafeNumber(legacyAmt),
        newOptionBAmountCOP: bigIntToSafeNumber(newAmt),
        differenceCOP: bigIntToSafeNumber(newAmt - legacyAmt),
      };
    });
}

/**
 * Migra de forma 100% no destructiva los datos legados existentes (`financeVasijas`,
 * `financeExpenses`, `financeTitheStatus`) al modelo Maaser Kesafim.
 */
export function hydrateFinanceStateFromLegacy(
  existingFinanceState: Partial<FinanceModuleState> | undefined,
  legacyVasijas: FinanceVasija[],
  legacyExpenses: FinanceExpense[],
  legacyTitheStatus: FinanceTitheStatusMap
): FinanceModuleState {
  const base = createEmptyFinanceState();
  const state: FinanceModuleState = {
    ...base,
    ...(existingFinanceState || {}),
    policy: {
      ...DEFAULT_FINANCE_POLICY,
      ...(existingFinanceState?.policy || {}),
      tithePercentage: MAASER_PERCENTAGE, // Siempre protegido al 10%
    },
    incomes: Array.isArray(existingFinanceState?.incomes) ? [...existingFinanceState.incomes] : [],
    expenses: Array.isArray(existingFinanceState?.expenses) ? [...existingFinanceState.expenses] : [],
    maaserDeliveries: Array.isArray(existingFinanceState?.maaserDeliveries)
      ? [...existingFinanceState.maaserDeliveries]
      : [],
    maaserSeparations: existingFinanceState?.maaserSeparations
      ? { ...existingFinanceState.maaserSeparations }
      : {},
    vessels: Array.isArray(existingFinanceState?.vessels) ? [...existingFinanceState.vessels] : [],
    vesselMovements: Array.isArray(existingFinanceState?.vesselMovements)
      ? [...existingFinanceState.vesselMovements]
      : [],
    periods: existingFinanceState?.periods ? { ...existingFinanceState.periods } : {},
    exchangeRates: Array.isArray(existingFinanceState?.exchangeRates)
      ? [...existingFinanceState.exchangeRates]
      : [],
    auditLogs: Array.isArray(existingFinanceState?.auditLogs)
      ? [...existingFinanceState.auditLogs]
      : [],
  };

  // Preservar gastos legados que aún no existan en el nuevo modelo
  const expenseIds = new Set(state.expenses.map((e) => e.id));
  for (const legExp of legacyExpenses || []) {
    if (!expenseIds.has(legExp.id)) {
      state.expenses.push(convertLegacyExpense(legExp));
      expenseIds.add(legExp.id);
    }
  }

  // Preservar vasijas legadas existentes sin sobrescribir ni activar plantillas no elegidas
  const vesselIds = new Set(state.vessels.map((v) => v.id));
  for (const legV of legacyVasijas || []) {
    if (!vesselIds.has(legV.id)) {
      state.vessels.push(convertLegacyVasija(legV));
      vesselIds.add(legV.id);
    }
  }

  // Preservar registros legados de diezmo marcado como entregado (trazable)
  const deliveryPeriodKeys = new Set(state.maaserDeliveries.map((d) => d.periodKey));
  for (const [periodKey, info] of Object.entries(legacyTitheStatus || {})) {
    if (info?.paid && !deliveryPeriodKeys.has(periodKey)) {
      // Se marca en el periodo como migrado sin inventar un importe si no hay base;
      // cuando haya ingresos, el usuario puede confirmar el importe real entregado.
      if (!state.periods[periodKey]) {
        state.periods[periodKey] = {
          periodKey,
          status: 'abierto',
        };
      }
    }
  }

  state.migratedLegacyV1 = true;
  return state;
}
