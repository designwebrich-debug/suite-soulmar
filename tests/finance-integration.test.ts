import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FINANCE_POLICY,
  calculatePeriodFinances,
  hydrateFinanceStateFromLegacy,
  buildAnalyticsSyncedIncomes,
  compareLegacyVsMaaserPolicy,
} from '../lib/finance-engine.ts';
import {
  buildFinanceCSVString,
  buildMaaserCSVString,
} from '../lib/finance-export.ts';
import type { FinanceExpense, FinanceVasija } from '../types/soulmar.ts';
import type { SoulmarAnalyticsPayload } from '../lib/analytics-types.ts';

function buildMockAnalytics(
  items: NonNullable<SoulmarAnalyticsPayload['timelineItems']>
): SoulmarAnalyticsPayload {
  const confirmedCount = items.filter((i) => i.status === 'confirmed').length;
  const pendingCount = items.filter((i) => i.status === 'pending').length;
  return {
    ok: true,
    todayDate: '2026-12-13',
    kpis: {
      todayCount: 0,
      conversionRate: '100.0%',
      totalActiveCount: items.length,
      confirmedCount,
      pendingCount,
      cancelledCount: 0,
      totalRecords: items.length,
    },
    chart7Days: [],
    timelineItems: items,
    demand: {
      topDay: 'Lunes',
      topDayPct: 50,
      lowestDay: 'Domingo',
      lowestDayPct: 0,
      peakHour: '02:00 PM',
      peakPeriod: 'PM',
      amCount: 1,
      pmCount: 1,
      topReason: 'Ansiedad clínica',
      topReasonCount: 2,
      topReasons: [{ reason: 'Ansiedad clínica', count: 2, pct: 100 }],
    },
    revenue: {
      sessionPrice: 120000,
      currentMonthRevenue: confirmedCount * 120000,
      currentMonthCount: confirmedCount,
      currentMonthLabel: 'Diciembre de 2026',
      totalConfirmedRevenue: confirmedCount * 120000,
      weeklyData: [],
      monthlyData: [],
    },
    connectivity: {
      supabaseConnected: true,
      googleCalendarConfigured: true,
      hasGoogleClientId: true,
      hasGoogleClientSecret: true,
      hasGoogleRefreshToken: true,
      sourceUrl: 'https://soulmar.org',
      syncedAt: '2026-12-13T12:00:00Z',
    },
  };
}

test('Integración 1: Hidratación legado preserva 100% de registros sin activar plantillas opcionales', () => {
  const legacyVasijas: FinanceVasija[] = [
    {
      id: 'v-esp',
      name: 'Especialización',
      percentage: 10,
      color: '#10B981',
      icon: 'graduation',
      description: 'Expandirme como profesional',
      createdBy: 'mariana-caicedo',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'v-aho',
      name: 'Ahorro',
      percentage: 5,
      color: '#067EFC',
      icon: 'piggy',
      description: 'Fondo personal',
      createdBy: 'mariana-caicedo',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
  ];

  const legacyExpenses: FinanceExpense[] = [
    {
      id: 'exp-capcut',
      title: 'CapCut',
      amount: 59900,
      category: 'marketing',
      date: '2026-12-10',
      notes: 'Mensual',
      isRecurring: true,
      paidBy: 'rich-moshe',
      createdBy: 'rich-moshe',
      createdAt: '2026-12-10T00:00:00Z',
    },
    {
      id: 'exp-canva',
      title: 'Canva Pro',
      amount: 23000,
      category: 'marketing',
      date: '2026-12-10',
      notes: 'Mensual',
      isRecurring: true,
      paidBy: 'mariana-caicedo',
      createdBy: 'mariana-caicedo',
      createdAt: '2026-12-10T00:00:00Z',
    },
  ];

  const hydrated = hydrateFinanceStateFromLegacy(
    undefined,
    legacyVasijas,
    legacyExpenses,
    {}
  );

  assert.equal(hydrated.vessels.length, 2, 'Solo deben existir las 2 vasijas legadas; plantillas opcionales NO activadas');
  assert.equal(hydrated.expenses.length, 2);
  assert.equal(hydrated.policy.tithePercentage, 10);

  const comp = compareLegacyVsMaaserPolicy(157100, hydrated.vessels);
  const esp = comp.find((c) => c.vesselId === 'v-esp')!;
  const aho = comp.find((c) => c.vesselId === 'v-aho')!;
  assert.equal(esp.legacyAmountCOP, 15710);
  assert.equal(esp.newOptionBAmountCOP, 14139);
  assert.equal(aho.legacyAmountCOP, 7855);
  assert.equal(aho.newOptionBAmountCOP, 7070);
});

test('Integración 2: Sync Analytics es idempotente y nunca expone diagnósticos clínicos', () => {
  const analyticsMock = buildMockAnalytics([
    {
      date: '2026-12-05',
      time: '10:00 AM',
      status: 'confirmed',
      reason: 'Ansiedad clínica',
      patientName: 'Paciente Confidencial',
    },
    {
      date: '2026-12-08',
      time: '03:00 PM',
      status: 'pending', // Sin pago -> NO suma ingreso ni diezmo
      reason: 'Depresión mayor',
      patientName: 'Otro Paciente',
    },
  ]);

  const first = buildAnalyticsSyncedIncomes(analyticsMock, [], DEFAULT_FINANCE_POLICY);
  const second = buildAnalyticsSyncedIncomes(analyticsMock, first, DEFAULT_FINANCE_POLICY);

  assert.equal(first.length, 2);
  assert.equal(second.length, 2, 'Segunda sincronización no debe duplicar registros');

  // Verificar que ningún registro financiero contiene el motivo clínico
  const serialized = JSON.stringify(second).toLowerCase();
  assert.ok(!serialized.includes('ansiedad'), 'No debe filtrar motivo clínico Ansiedad');
  assert.ok(!serialized.includes('depresi'), 'No debe filtrar motivo clínico Depresión');

  const calc = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes: second,
    expenses: [],
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  // Solo la sesión confirmada/pagada suma ingreso cobrado (120.000); la agendada pendiente NO suma ingreso ni diezmo ni CxC hasta ser realizada
  assert.equal(calc.I_collectedIncomeCOP, 120000);
  assert.equal(calc.accountsReceivableCOP, 0);
  assert.equal(calc.D_maaserCalculatedCOP, 12000);
});

test('Integración 3: Exportaciones CSV coinciden exactamente al peso y no contienen datos clínicos', () => {
  const hydrated = hydrateFinanceStateFromLegacy(
    undefined,
    [],
    [
      {
        id: 'e1',
        title: 'CapCut',
        amount: 59900,
        category: 'marketing',
        date: '2026-12-10',
        isRecurring: true,
        createdBy: 'rich-moshe',
        createdAt: '2026-12-10T00:00:00Z',
      },
      {
        id: 'e2',
        title: 'Canva Pro',
        amount: 23000,
        category: 'marketing',
        date: '2026-12-10',
        isRecurring: true,
        createdBy: 'mariana-caicedo',
        createdAt: '2026-12-10T00:00:00Z',
      },
    ],
    {}
  );

  const incomes = buildAnalyticsSyncedIncomes(
    buildMockAnalytics([
      { date: '2026-12-02', time: '09:00 AM', status: 'confirmed', reason: 'Ansiedad', patientName: 'A' },
      { date: '2026-12-09', time: '11:00 AM', status: 'confirmed', reason: 'Duelo', patientName: 'B' },
    ]),
    [],
    DEFAULT_FINANCE_POLICY
  );

  const calc = calculatePeriodFinances({
    periodKey: '2026-12',
    policy: DEFAULT_FINANCE_POLICY,
    incomes,
    expenses: hydrated.expenses,
    maaserDeliveries: [],
    vessels: [],
    vesselMovements: [],
  });

  const fullCsv = buildFinanceCSVString({
    calc,
    periodLabel: 'Diciembre de 2026',
    incomes,
    expenses: hydrated.expenses,
    deliveries: [],
  });

  const maaserCsv = buildMaaserCSVString({
    calc,
    periodLabel: 'Diciembre de 2026',
    deliveries: [],
  });

  assert.ok(fullCsv.includes('240000'));
  assert.ok(fullCsv.includes('82900'));
  assert.ok(fullCsv.includes('157100'));
  assert.ok(fullCsv.includes('15710'));
  assert.ok(fullCsv.includes('141390'));
  assert.ok(maaserCsv.includes('15710'));
  assert.ok(!fullCsv.toLowerCase().includes('ansiedad'));
  assert.ok(!fullCsv.toLowerCase().includes('duelo'));
  assert.ok(!fullCsv.toLowerCase().includes('diagnostico'));
});
