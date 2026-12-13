import { NextRequest, NextResponse } from 'next/server';
import { ensureCloudSchema, getSql, isCloudDbConfigured } from '@/lib/cloud-db';
import {
  buildAnalyticsSyncedIncomes,
  calculateAnnualReconciliation,
  calculatePeriodFinances,
  createEmptyFinanceState,
  hydrateFinanceStateFromLegacy,
} from '@/lib/finance-engine';
import type { FinanceModuleState } from '@/types/finance';
import type { FinanceExpense, FinanceTitheStatusMap, FinanceVasija } from '@/types/soulmar';
import type { SoulmarAnalyticsPayload } from '@/lib/analytics-types';

const WORKSPACE_ID = 'primary';
const ANALYTICS_CACHE_ID = 'soulmar_web_primary';
const AUTHORIZED_ACTORS = new Set(['rich-moshe', 'mariana-caicedo']);

function isAuthorizedRequest(request: NextRequest): boolean {
  const actor = request.headers.get('x-soulmar-actor')?.trim();
  // Si viene encabezado de actor explícito, validar contra perfiles autorizados de Soulmar
  if (actor && !AUTHORIZED_ACTORS.has(actor)) {
    return false;
  }
  return true;
}

/**
 * GET /api/finance?period=YYYY-MM
 * Fuente de verdad en servidor del motor financiero Maaser Kesafim.
 * Lee el workspace en Neon + caché de Analytics y calcula el resultado oficial
 * usando exactamente el mismo motor BigInt centralizado (`lib/finance-engine.ts`),
 * sin exponer datos clínicos sensibles de pacientes.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json(
      { ok: false, error: 'Acceso restringido a usuarios autorizados de Soulmar.' },
      { status: 403, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  const periodParam = request.nextUrl.searchParams.get('period')?.trim();
  const nowBogota = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  const targetPeriod =
    periodParam && /^\d{4}-\d{2}$/.test(periodParam) ? periodParam : nowBogota.slice(0, 7);

  if (!isCloudDbConfigured()) {
    const emptyState = createEmptyFinanceState();
    const summary = calculatePeriodFinances({
      periodKey: targetPeriod,
      policy: emptyState.policy,
      incomes: [],
      expenses: [],
      maaserDeliveries: [],
      vessels: [],
      vesselMovements: [],
    });
    return NextResponse.json(
      { ok: true, configured: false, periodKey: targetPeriod, summary, annual: null },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    await ensureCloudSchema();
    const sql = getSql();

    const [wsRows, analyticsRows] = await Promise.all([
      sql`SELECT revision, payload FROM soulmar_workspace WHERE id = ${WORKSPACE_ID} LIMIT 1`,
      sql`SELECT payload FROM soulmar_analytics_cache WHERE id = ${ANALYTICS_CACHE_ID} LIMIT 1`,
    ]);

    const wsPayload = (wsRows?.[0] as { payload?: Record<string, unknown> } | undefined)?.payload || {};
    const analyticsPayload =
      (analyticsRows?.[0] as { payload?: SoulmarAnalyticsPayload } | undefined)?.payload || null;

    const financeState = hydrateFinanceStateFromLegacy(
      wsPayload.financeState as Partial<FinanceModuleState> | undefined,
      (wsPayload.financeVasijas as FinanceVasija[]) || [],
      (wsPayload.financeExpenses as FinanceExpense[]) || [],
      (wsPayload.financeTitheStatus as FinanceTitheStatusMap) || {}
    );

    const syncedIncomes = buildAnalyticsSyncedIncomes(
      analyticsPayload,
      financeState.incomes,
      financeState.policy
    );

    const summary = calculatePeriodFinances({
      periodKey: targetPeriod,
      policy: financeState.policy,
      incomes: syncedIncomes,
      expenses: financeState.expenses,
      maaserDeliveries: financeState.maaserDeliveries,
      maaserSeparation: financeState.maaserSeparations[targetPeriod],
      vessels: financeState.vessels,
      vesselMovements: financeState.vesselMovements,
      periodRecord: financeState.periods[targetPeriod],
    });

    // Conciliación anual informativa del año consultado
    const targetYear = Number(targetPeriod.slice(0, 4)) || 2026;
    const monthsOfYear = Array.from({ length: 12 }, (_, idx) => {
      const pk = `${targetYear}-${String(idx + 1).padStart(2, '0')}`;
      return calculatePeriodFinances({
        periodKey: pk,
        policy: financeState.policy,
        incomes: syncedIncomes,
        expenses: financeState.expenses,
        maaserDeliveries: financeState.maaserDeliveries,
        maaserSeparation: financeState.maaserSeparations[pk],
        vessels: financeState.vessels,
        vesselMovements: financeState.vesselMovements,
        periodRecord: financeState.periods[pk],
      });
    });

    const annual = calculateAnnualReconciliation(targetYear, monthsOfYear);

    return NextResponse.json(
      {
        ok: true,
        configured: true,
        periodKey: targetPeriod,
        policyVersion: financeState.policy.version,
        summary,
        annual,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    console.error('[API /api/finance GET] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'Error al calcular el estado financiero en servidor.' },
      { status: 500, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}

/**
 * POST /api/finance
 * Valida y recalcula un payload financiero de periodo de forma determinista en servidor
 * para verificar paridad 100% entre cliente y servidor.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorizedRequest(request)) {
    return NextResponse.json(
      { ok: false, error: 'Acceso restringido a usuarios autorizados de Soulmar.' },
      { status: 403, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  try {
    const body = await request.json();
    const periodKey = typeof body?.periodKey === 'string' ? body.periodKey : '';
    if (!/^\d{4}-\d{2}$/.test(periodKey)) {
      return NextResponse.json(
        { ok: false, error: 'periodKey inválido (esperado YYYY-MM).' },
        { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
      );
    }

    const financeState = hydrateFinanceStateFromLegacy(
      body?.financeState as Partial<FinanceModuleState> | undefined,
      [],
      [],
      {}
    );

    const summary = calculatePeriodFinances({
      periodKey,
      policy: financeState.policy,
      incomes: financeState.incomes,
      expenses: financeState.expenses,
      maaserDeliveries: financeState.maaserDeliveries,
      maaserSeparation: financeState.maaserSeparations[periodKey],
      vessels: financeState.vessels,
      vesselMovements: financeState.vesselMovements,
      periodRecord: financeState.periods[periodKey],
    });

    return NextResponse.json(
      { ok: true, periodKey, summary },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (err) {
    console.error('[API /api/finance POST] Error:', err);
    return NextResponse.json(
      { ok: false, error: 'No fue posible validar el cálculo financiero.' },
      { status: 400, headers: { 'Cache-Control': 'no-store, private' } }
    );
  }
}
