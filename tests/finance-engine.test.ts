import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FINANCE_POLICY,
  applyPercentageHalfUp,
  calculateAnnualReconciliation,
  calculatePeriodFinances,
  convertUsdCentsToCop,
  createImmutablePeriodSnapshot,
  distributeVesselsLargestRemainder,
  generateRecurringExpensesIdempotent,
  roundHalfUpDiv,
} from '../lib/finance-engine.ts';
import type {
  BusinessExpenseRecord,
  DistributionVessel,
  FinancialIncomeRecord,
  FinancialPeriodRecord,
  MaaserDeliveryRecord,
} from '../types/finance.ts';

function makeIncome(overrides: Partial<FinancialIncomeRecord> = {}): FinancialIncomeRecord {
  const id = overrides.id || `inc-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    externalPaymentId: overrides.externalPaymentId || `pay-${id}`,
    internalRef: overrides.internalRef || 'SES-20261201-01',
    concept: overrides.concept || 'Sesión clínica virtual',
    periodKey: overrides.periodKey || '2026-12',
    serviceDate: overrides.serviceDate || '2026-12-10',
    paymentDate: overrides.paymentDate ?? '2026-12-10',
    agendaStatus: overrides.agendaStatus || 'realizada',
    paymentStatus: overrides.paymentStatus || 'pagada',
    agreedPriceMinor: overrides.agreedPriceMinor ?? 120000,
    currency: overrides.currency || 'COP',
    grossAmountMinor: overrides.grossAmountMinor ?? 120000,
    amountEntryMode: overrides.amountEntryMode || 'gross',
    platformFeeCOP: overrides.platformFeeCOP ?? 0,
    bankFeeCOP: overrides.bankFeeCOP ?? 0,
    fxConversionFeeCOP: overrides.fxConversionFeeCOP ?? 0,
    refundAmountCOP: overrides.refundAmountCOP ?? 0,
    chargebackAmountCOP: overrides.chargebackAmountCOP ?? 0,
    reconciliationStatus: overrides.reconciliationStatus || 'conciliado',
    source: overrides.source || 'manual',
    createdBy: 'rich-moshe',
    createdAt: '2026-12-10T12:00:00.000Z',
    updatedAt: '2026-12-10T12:00:00.000Z',
    ...overrides,
  };
}

function makeExpense(overrides: Partial<BusinessExpenseRecord> = {}): BusinessExpenseRecord {
  const id = overrides.id || `exp-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    title: overrides.title || 'Gasto operativo',
    category: overrides.category || 'operacion',
    classification: overrides.classification || 'D',
    amountMinor: overrides.amountMinor ?? 0,
    currency: overrides.currency || 'COP',
    date: overrides.date || '2026-12-10',
    periodKey: overrides.periodKey || '2026-12',
    paidBy: overrides.paidBy || 'rich-moshe',
    frequency: overrides.frequency || 'puntual',
    isRecurring: overrides.isRecurring ?? false,
    paymentStatus: overrides.paymentStatus || 'pagado',
    businessUsePct: overrides.businessUsePct ?? 100,
    maaserEligible: overrides.maaserEligible ?? true,
    createdBy: 'rich-moshe',
    createdAt: '2026-12-10T12:00:00.000Z',
    ...overrides,
  };
}

function makeVessel(overrides: Partial<DistributionVessel> = {}): DistributionVessel {
  return {
    id: overrides.id || 'vasija-1',
    name: overrides.name || 'Vasija 1',
    percentage: overrides.percentage ?? 15,
    color: overrides.color || '#8DA9C3',
    icon: overrides.icon || 'piggy',
    isActive: overrides.isActive ?? true,
    createdBy: 'rich-moshe',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeDelivery(overrides: Partial<MaaserDeliveryRecord> = {}): MaaserDeliveryRecord {
  return {
    id: overrides.id || `del-${Math.random().toString(36).slice(2, 8)}`,
    periodKey: overrides.periodKey || '2026-12',
    deliveryDate: overrides.deliveryDate || '2026-12-15',
    amountCOP: overrides.amountCOP ?? 0,
    currency: 'COP',
    recipientType: 'organizacion_benefica',
    deliveryMethod: 'Transferencia bancaria',
    createdBy: 'mariana-caicedo',
    createdAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  };
}

// ==============================================================================
// PRIMITIVAS EXACTAS BIGINT
// ==============================================================================
test('BigInt primitives: ROUND_HALF_UP & USD->COP sin flotantes', () => {
  assert.equal(roundHalfUpDiv(212085n, 10n), 21209n);
  assert.equal(roundHalfUpDiv(212084n, 10n), 21208n);
  assert.equal(convertUsdCentsToCop(4000n, '4000.0000'), 160000n);
  assert.equal(applyPercentageHalfUp(157100n, 1000n), 15710n);
  assert.equal(applyPercentageHalfUp(141390n, 1500n), 21209n);
});

// ==============================================================================
// CASO 1 — DATOS ACTUALES DE SOULMAR
// ==============================================================================
test('CASO 1 — Datos actuales de Soulmar (240000 - 82900 = 157100 -> Diezmo 15710, Libre 141390)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({ id: 's1', externalPaymentId: 'pay-1', grossAmountMinor: 120000 }),
      makeIncome({ id: 's2', externalPaymentId: 'pay-2', grossAmountMinor: 120000 }),
    ],
    expenses: [
      makeExpense({ id: 'e1', title: 'CapCut', category: 'marketing', classification: 'C', amountMinor: 59900 }),
      makeExpense({ id: 'e2', title: 'Canva Pro', category: 'marketing', classification: 'C', amountMinor: 23000 }),
    ],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 240000);
  assert.equal(res.G_eligibleExpensesCOP, 82900);
  assert.equal(res.U_baseResultCOP, 157100);
  assert.equal(res.D_maaserCalculatedCOP, 15710);
  assert.equal(res.V_vesselsTotalCOP, 0);
  assert.equal(res.L_freeAvailableCOP, 141390);
  // Verificar denominador correcto de gráfica Gastos / Ingresos = 34.54%
  assert.equal(res.expensesOverIncomePct, 34.54);
  assert.equal(res.postMaaserOverIncomePct, 58.91);
  assert.equal(res.postMaaserOverBasePct, 90);
  assert.equal(res.maaserOverBasePct, 10);
});

// ==============================================================================
// CASO 2 — VASIJA DEL 15 %
// ==============================================================================
test('CASO 2 — Vasija del 15 % sobre base post-diezmo (141390 * 15% = 21209, Libre 120181)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 240000, agreedPriceMinor: 240000 })],
    expenses: [makeExpense({ amountMinor: 82900 })],
    maaserDeliveries: [],
    vessels: [makeVessel({ id: 'v-15', name: 'Reserva 15%', percentage: 15 })],
    vesselMovements: [],
  });

  assert.equal(res.U_baseResultCOP, 157100);
  assert.equal(res.D_maaserCalculatedCOP, 15710);
  assert.equal(res.BASE_VASIJAS_COP, 141390);
  assert.equal(res.V_vesselsTotalCOP, 21209);
  assert.equal(res.L_freeAvailableCOP, 120181);
  assert.equal(res.D_maaserCalculatedCOP + res.V_vesselsTotalCOP + res.L_freeAvailableCOP, res.U_baseResultCOP);
});

// ==============================================================================
// CASO 3 — MES SIN GANANCIA
// ==============================================================================
test('CASO 3 — Mes sin ganancia (120000 - 120000 = 0 -> Diezmo 0, Vasijas 0, Saldo 0)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 120000 })],
    expenses: [makeExpense({ amountMinor: 120000 })],
    maaserDeliveries: [],
    vessels: [makeVessel({ percentage: 20 })],
    vesselMovements: [],
  });

  assert.equal(res.U_baseResultCOP, 0);
  assert.equal(res.D_maaserCalculatedCOP, 0);
  assert.equal(res.V_vesselsTotalCOP, 0);
  assert.equal(res.L_freeAvailableCOP, 0);
});

// ==============================================================================
// CASO 4 — MES CON PÉRDIDAS
// ==============================================================================
test('CASO 4 — Mes con pérdidas (120000 - 150000 = -30000 -> Diezmo 0, Vasijas 0, Saldo -30000)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 120000 })],
    expenses: [makeExpense({ amountMinor: 150000 })],
    maaserDeliveries: [],
    vessels: [makeVessel({ percentage: 25 })],
    vesselMovements: [],
  });

  assert.equal(res.U_baseResultCOP, -30000);
  assert.equal(res.B_maaserBaseCOP, 0);
  assert.equal(res.D_maaserCalculatedCOP, 0);
  assert.equal(res.V_vesselsTotalCOP, 0);
  assert.equal(res.L_freeAvailableCOP, -30000);
});

// ==============================================================================
// CASO 5 — SESIÓN INTERNACIONAL
// ==============================================================================
test('CASO 5 — Sesión internacional USD 40 @ 4000 COP/USD con comisión 6000', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({
        currency: 'USD',
        agreedPriceMinor: 4000, // $40.00 USD
        grossAmountMinor: 4000,
        fxRate: '4000.0000',
        fxSource: 'Tasa de prueba',
        fxConversionDate: '2026-12-10',
        amountEntryMode: 'gross',
        platformFeeCOP: 6000,
      }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 160000);
  assert.equal(res.G_eligibleExpensesCOP, 6000);
  assert.equal(res.U_baseResultCOP, 154000);
  assert.equal(res.D_maaserCalculatedCOP, 15400);
  assert.equal(res.L_freeAvailableCOP, 138600);
});

// ==============================================================================
// CASO 6 — INGRESOS MIXTOS
// ==============================================================================
test('CASO 6 — Ingresos mixtos (2 nacionales 240000 + 1 USD 40 @ 4000 = 400000, G 82900 + 6000)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({ externalPaymentId: 'nat-1', currency: 'COP', grossAmountMinor: 120000 }),
      makeIncome({ externalPaymentId: 'nat-2', currency: 'COP', grossAmountMinor: 120000 }),
      makeIncome({
        externalPaymentId: 'intl-1',
        currency: 'USD',
        agreedPriceMinor: 4000,
        grossAmountMinor: 4000,
        fxRate: '4000',
        platformFeeCOP: 6000,
      }),
    ],
    expenses: [makeExpense({ amountMinor: 82900 })],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 400000);
  assert.equal(res.G_eligibleExpensesCOP, 88900);
  assert.equal(res.U_baseResultCOP, 311100);
  assert.equal(res.D_maaserCalculatedCOP, 31110);
  assert.equal(res.L_freeAvailableCOP, 279990);
});

// ==============================================================================
// CASO 7 — ENTREGA PARCIAL
// ==============================================================================
test('CASO 7 — Entrega parcial de diezmo (10000 de 15710 -> Pendiente 5710, Libre intacto 141390)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 240000, agreedPriceMinor: 240000 })],
    expenses: [makeExpense({ amountMinor: 82900 })],
    maaserDeliveries: [makeDelivery({ amountCOP: 10000 })],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.D_maaserCalculatedCOP, 15710);
  assert.equal(res.maaser.deliveredCOP, 10000);
  assert.equal(res.maaser.pendingCOP, 5710);
  assert.equal(res.maaser.status, 'parcialmente_entregado');
  assert.equal(res.L_freeAvailableCOP, 141390);
});

// ==============================================================================
// CASO 8 — SESIÓN CONFIRMADA SIN PAGO
// ==============================================================================
test('CASO 8 — Sesión confirmada sin pago no suma ingresos ni diezmo (aparece en cuentas por cobrar)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({
        agendaStatus: 'confirmada',
        paymentStatus: 'pendiente_pago',
        agreedPriceMinor: 120000,
        grossAmountMinor: 0,
        paymentDate: undefined,
      }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 0);
  assert.equal(res.D_maaserCalculatedCOP, 0);
  assert.equal(res.accountsReceivableCOP, 120000);
});

// ==============================================================================
// CASO 9 — GASTO COMPARTIDO
// ==============================================================================
test('CASO 9 — Gasto compartido (100000 con 60 % uso empresarial -> 60000 elegibles)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 200000, agreedPriceMinor: 200000 })],
    expenses: [makeExpense({ amountMinor: 100000, businessUsePct: 60 })],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.G_eligibleExpensesCOP, 60000);
  assert.equal(res.nonEligibleOutflowsCOP, 40000);
  assert.equal(res.U_baseResultCOP, 140000);
  assert.equal(res.D_maaserCalculatedCOP, 14000);
});

// ==============================================================================
// CASO 10 — VASIJAS AL 100 % (CON DISTRIBUCIÓN DE RESIDUOS EXACTA)
// ==============================================================================
test('CASO 10 — Vasijas al 100 % (157100 -> Diezmo 15710, Vasijas exactas 141390, Saldo libre 0)', () => {
  const vessels: DistributionVessel[] = [
    makeVessel({ id: 'v-a', name: 'A', percentage: 33.33 }),
    makeVessel({ id: 'v-b', name: 'B', percentage: 33.33 }),
    makeVessel({ id: 'v-c', name: 'C', percentage: 33.34 }),
  ];

  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 240000, agreedPriceMinor: 240000 })],
    expenses: [makeExpense({ amountMinor: 82900 })],
    maaserDeliveries: [],
    vessels,
    vesselMovements: [],
  });

  assert.equal(res.U_baseResultCOP, 157100);
  assert.equal(res.D_maaserCalculatedCOP, 15710);
  assert.equal(res.V_vesselsTotalCOP, 141390);
  assert.equal(res.L_freeAvailableCOP, 0);
  const sumIndividual = res.vessels.reduce((s, v) => s + v.allocatedCOP, 0);
  assert.equal(sumIndividual, 141390);
});

// ==============================================================================
// CASO 11 — GASTO POSTERIOR A ENTREGA (EXCEDENTE EN REVISIÓN)
// ==============================================================================
test('CASO 11 — Gasto posterior a entrega de diezmo conserva histórico, marca excedente 2000 en revisión y NO recupera efectivo', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 240000, agreedPriceMinor: 240000 })],
    expenses: [
      makeExpense({ id: 'e1', amountMinor: 82900 }),
      makeExpense({ id: 'e2-retro', amountMinor: 20000 }),
    ],
    maaserDeliveries: [makeDelivery({ amountCOP: 15710 })],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.U_baseResultCOP, 137100);
  assert.equal(res.D_maaserCalculatedCOP, 13710);
  assert.equal(res.maaser.deliveredCOP, 15710);
  assert.equal(res.maaser.excessCOP, 2000);
  assert.equal(res.maaser.pendingCOP, 0);
  assert.equal(res.maaser.status, 'en_revision');
  assert.equal(res.maaser.requiresExcessReview, true);
  // Jamás presentar los 2000 ya entregados como efectivo libre recuperado (137100 - 15710 = 121390)
  assert.equal(res.L_freeAvailableCOP, 121390);
});

// ==============================================================================
// CASO 12 — REEMBOLSO TOTAL
// ==============================================================================
test('CASO 12 — Reembolso total (Ingreso 120000, Devolución 120000 -> Base 0, Diezmo 0)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({
        paymentStatus: 'reembolsada',
        grossAmountMinor: 120000,
        refundAmountCOP: 120000,
      }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 120000);
  assert.equal(res.R_refundsAndChargebacksCOP, 120000);
  assert.equal(res.B_maaserBaseCOP, 0);
  assert.equal(res.D_maaserCalculatedCOP, 0);
});

// ==============================================================================
// CASO 13 — DUPLICACIÓN DE PAGO
// ==============================================================================
test('CASO 13 — Procesar dos veces el mismo externalPaymentId contabiliza un único ingreso', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({ id: 'inc-1', externalPaymentId: 'PAY-UNIQUE-999', grossAmountMinor: 120000 }),
      makeIncome({ id: 'inc-2', externalPaymentId: 'PAY-UNIQUE-999', grossAmountMinor: 120000 }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 120000);
  assert.equal(res.D_maaserCalculatedCOP, 12000);
});

// ==============================================================================
// CASO 14 — INTEGRIDAD HISTÓRICA
// ==============================================================================
test('CASO 14 — Cambiar el precio default de sesión no altera ingresos de periodos anteriores', () => {
  const historicalIncome = makeIncome({
    periodKey: '2026-11',
    serviceDate: '2026-11-15',
    paymentDate: '2026-11-15',
    agreedPriceMinor: 120000,
    grossAmountMinor: 120000,
  });

  const beforePolicyChange = calculatePeriodFinances({
    periodKey: '2026-11',
    policy: { ...DEFAULT_FINANCE_POLICY, defaultNationalSessionPriceCOP: 120000 },
    incomes: [historicalIncome],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  const afterPolicyChange = calculatePeriodFinances({
    periodKey: '2026-11',
    policy: { ...DEFAULT_FINANCE_POLICY, defaultNationalSessionPriceCOP: 180000 },
    incomes: [historicalIncome],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(beforePolicyChange.I_collectedIncomeCOP, 120000);
  assert.equal(afterPolicyChange.I_collectedIncomeCOP, 120000);
  assert.equal(afterPolicyChange.D_maaserCalculatedCOP, 12000);
});

// ==============================================================================
// CASO 15 — INDEPENDENCIA DEL DIEZMO
// ==============================================================================
test('CASO 15 — Modificar vasijas de 0 % hasta 100 % mantiene el diezmo exactamente idéntico', () => {
  const incomes = [makeIncome({ grossAmountMinor: 240000, agreedPriceMinor: 240000 })];
  const expenses = [makeExpense({ amountMinor: 82900 })];

  for (const pct of [0, 15, 45, 75, 100]) {
    const res = calculatePeriodFinances({
      periodKey: '2026-12',
      policy: DEFAULT_FINANCE_POLICY,
      incomes,
      expenses,
      maaserDeliveries: [],
      vessels: pct > 0 ? [makeVessel({ percentage: pct })] : [],
      vesselMovements: [],
    });
    assert.equal(res.D_maaserCalculatedCOP, 15710, `Diezmo cambió con vasija=${pct}%`);
  }
});

// ==============================================================================
// CASO 16 — GASTOS RECURRENTES IDEMPOTENTES
// ==============================================================================
test('CASO 16 — Actualizar 10 veces gastos recurrentes en el mismo periodo genera cada regla una única vez', () => {
  let expenses: BusinessExpenseRecord[] = [
    makeExpense({
      id: 'exp-nov-capcut',
      title: 'CapCut',
      date: '2026-11-10',
      periodKey: '2026-11',
      amountMinor: 59900,
      isRecurring: true,
      frequency: 'mensual',
      recurringRuleId: 'rule-capcut',
    }),
  ];

  for (let i = 0; i < 10; i++) {
    const out = generateRecurringExpensesIdempotent(expenses, '2026-12', 'rich-moshe');
    expenses = out.combined;
  }

  const decCapcut = expenses.filter((e) => e.periodKey === '2026-12' && e.recurringRuleId === 'rule-capcut');
  assert.equal(decCapcut.length, 1);
});

// ==============================================================================
// CASO 17 — PERIODO CERRADO INMUTABLE
// ==============================================================================
test('CASO 17 — Periodo cerrado conserva instantánea inmutable pese a cambios futuros de configuración', () => {
  const initialCalc = calculatePeriodFinances({
    periodKey: '2026-11',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ periodKey: '2026-11', serviceDate: '2026-11-10', paymentDate: '2026-11-10', grossAmountMinor: 240000 })],
    expenses: [makeExpense({ periodKey: '2026-11', date: '2026-11-10', amountMinor: 40000 })],
    maaserDeliveries: [],
    vessels: [makeVessel({ percentage: 10 })],
    vesselMovements: [],
  });

  const snapshot = createImmutablePeriodSnapshot(initialCalc, 'rich-moshe', {
    incomes: 1,
    expenses: 1,
    deliveries: 0,
    vessels: 1,
  });

  const closedPeriod: FinancialPeriodRecord = {
    periodKey: '2026-11',
    status: 'cerrado',
    closedAt: snapshot.closedAt,
    closedBy: 'rich-moshe',
    snapshot,
  };

  // Cambiar vasijas a 90 % y agregar un gasto posterior NO altera el resultado congelado
  const afterFutureChanges = calculatePeriodFinances({
    periodKey: '2026-11',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [],
    expenses: [makeExpense({ periodKey: '2026-11', date: '2026-11-20', amountMinor: 100000 })],
    maaserDeliveries: [],
    vessels: [makeVessel({ percentage: 90 })],
    vesselMovements: [],
    periodRecord: closedPeriod,
  });

  assert.equal(afterFutureChanges.isFromImmutableSnapshot, true);
  assert.equal(afterFutureChanges.U_baseResultCOP, 200000);
  assert.equal(afterFutureChanges.D_maaserCalculatedCOP, 20000);
  assert.equal(afterFutureChanges.V_vesselsTotalCOP, 18000);
});

// ==============================================================================
// CASO 18 — COMISIÓN YA DESCONTADA (NET_RECEIVED)
// ==============================================================================
test('CASO 18 — Importe neto recibido 154000 con comisión informativa 6000 nunca se convierte en 148000', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({
        currency: 'COP',
        agreedPriceMinor: 160000,
        grossAmountMinor: 154000,
        amountEntryMode: 'net_received',
        platformFeeCOP: 6000,
      }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 154000);
  assert.equal(res.G_eligibleExpensesCOP, 0);
  assert.equal(res.commissionsIncludedCOP, 6000);
  assert.equal(res.U_baseResultCOP, 154000);
  assert.equal(res.D_maaserCalculatedCOP, 15400);
});

// ==============================================================================
// CASO 19 — PAGO PARCIAL
// ==============================================================================
test('CASO 19 — Pago parcial (60000 de 120000 -> Cuenta pendiente 60000, Diezmo provisional 6000)', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({
        paymentStatus: 'pago_parcial',
        agreedPriceMinor: 120000,
        grossAmountMinor: 60000,
      }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 60000);
  assert.equal(res.accountsReceivableCOP, 60000);
  assert.equal(res.D_maaserCalculatedCOP, 6000);
});

// ==============================================================================
// CASO 20 — MULTIDIVISA SIN TASA
// ==============================================================================
test('CASO 20 — USD 40 sin tasa conciliada: conserva movimiento, no inventa COP y marca advertencia provisional', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [
      makeIncome({
        currency: 'USD',
        agreedPriceMinor: 4000,
        grossAmountMinor: 4000,
        fxRate: undefined,
        bankSettlementCOP: undefined,
        reconciliationStatus: 'pendiente_tasa',
      }),
    ],
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.I_collectedIncomeCOP, 0);
  assert.equal(res.pendingFxMovementsCount, 1);
  assert.equal(res.pendingFxTotalUsdCents, 4000);
  assert.equal(res.isProvisional, true);
  assert.equal(res.closeChecklist.canCloseCleanly, false);
});

// ==============================================================================
// PRUEBAS ADICIONALES DE SEGURIDAD CONTABLE (CATEGORÍAS I–M, REEMBOLSO SOCIO, CONCILIACIÓN ANUAL)
// ==============================================================================
test('Extra: Categorías I–M y reembolso a socio jamás reducen la base del diezmo', () => {
  const res = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ grossAmountMinor: 200000, agreedPriceMinor: 200000 })],
    expenses: [
      makeExpense({ id: 'e-i', classification: 'I', amountMinor: 30000, maaserEligible: true }),
      makeExpense({ id: 'e-j', classification: 'J', amountMinor: 20000, maaserEligible: true }),
      makeExpense({ id: 'e-k', classification: 'K', amountMinor: 25000, maaserEligible: true }),
      makeExpense({ id: 'e-l', classification: 'L', amountMinor: 15000, maaserEligible: true }),
      makeExpense({ id: 'e-m', classification: 'M', amountMinor: 10000, maaserEligible: true }),
      makeExpense({ id: 'e-reimb', classification: 'B', amountMinor: 50000, isOwnerReimbursement: true }),
    ],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  assert.equal(res.G_eligibleExpensesCOP, 0);
  assert.equal(res.U_baseResultCOP, 200000);
  assert.equal(res.D_maaserCalculatedCOP, 20000);
});

test('Extra: Conciliación anual informativa con mes en pérdida (sin compensación automática)', () => {
  const nov = calculatePeriodFinances({
    periodKey: '2026-11',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ periodKey: '2026-11', serviceDate: '2026-11-10', paymentDate: '2026-11-10', grossAmountMinor: 120000 })],
    expenses: [makeExpense({ periodKey: '2026-11', date: '2026-11-10', amountMinor: 150000 })],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });
  const dec = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: [makeIncome({ periodKey: '2026-12', serviceDate: '2026-12-10', paymentDate: '2026-12-10', grossAmountMinor: 240000 })],
    expenses: [makeExpense({ periodKey: '2026-12', date: '2026-12-10', amountMinor: 82900 })],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  const annual = calculateAnnualReconciliation(2026, [nov, dec]);
  assert.equal(annual.annualConsolidatedResultCOP, 127100); // -30000 + 157100
  assert.equal(annual.sumMonthlyMaaserCalculatedCOP, 15710); // Nov 0 + Dec 15710
  assert.equal(annual.tenPercentOfAnnualConsolidatedCOP, 12710);
  assert.equal(annual.informativeDifferenceCOP, 3000);
  assert.deepEqual(annual.monthsWithLoss, ['2026-11']);
});

test('Extra: Determinismo estable de mayores restos en empate exacto', () => {
  const vessels: DistributionVessel[] = [
    makeVessel({ id: 'vasija-b', name: 'B', percentage: 50 }),
    makeVessel({ id: 'vasija-a', name: 'A', percentage: 50 }),
  ];
  // Base impar: 101 COP -> 50.5 cada una; desempate determinista favorece 'vasija-a' -> 51 y 'vasija-b' -> 50
  const out = distributeVesselsLargestRemainder(101n, vessels, [], '2026-12', 112n);
  const map = new Map(out.allocations.map((a) => [a.vesselId, a.allocatedCOP]));
  assert.equal(map.get('vasija-a'), 51);
  assert.equal(map.get('vasija-b'), 50);
  assert.equal(out.totalAllocatedCOP, 101n);
});
