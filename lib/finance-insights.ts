import type { FinanceExcelExportInput } from './finance-excel-exporter';

export type GrowthStatus = 'growing' | 'stable' | 'declining' | 'initial';

export interface GrowthAnalysis {
  hasPreviousMonth: boolean;
  prevMonthLabel: string;
  prevRevenue: number;
  prevExpenses: number;
  prevOperatingNet: number;
  prevFinalNet: number;
  deltaRevenue: number;
  deltaRevenuePct: number | null;
  deltaExpenses: number;
  deltaOperatingNet: number;
  deltaOperatingPct: number | null;
  deltaFinalNet: number;
  deltaFinalNetPct: number | null;
  status: GrowthStatus;
  badgeText: string;
  subtitleText: string;
  totalRevenue12M: number;
  totalExpenses12M: number;
  avgActiveRevenue: number;
  bestMonthLabel: string;
  bestMonthRevenue: number;
  sessionsNeededForExpenses: number;
  topCategory: { label: string; amount: number; pct: number } | null;
  topPayer: { name: string; amount: number; pct: number } | null;
  topVasija: { name: string; percentage: number; amount: number } | null;
}

export interface ExecutiveConclusion {
  headline: string;
  growthParagraph: string;
  efficiencyParagraph: string;
  actionParagraph: string;
}

function formatCOP(val: number): string {
  const rounded = Math.round(val);
  const abs = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${abs} COP` : `$${abs} COP`;
}

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

export function analyzeFinanceGrowth(input: FinanceExcelExportInput): GrowthAnalysis {
  const idx = input.monthlySeries.findIndex((m) => m.monthKey === input.monthKey);
  // monthlySeries suele venir del más reciente (0) al más antiguo (n-1)
  const prev = idx >= 0 && idx + 1 < input.monthlySeries.length ? input.monthlySeries[idx + 1] : null;

  const hasPreviousMonth = Boolean(prev);
  const prevMonthLabel = prev?.label || 'Mes anterior';
  const prevRevenue = prev?.revenue || 0;
  const prevExpenses = prev?.expenses || 0;
  const prevOperatingNet = prevRevenue - prevExpenses;
  const prevFinalNet = prev?.netAvailable || 0;

  const deltaRevenue = input.grossIncome - prevRevenue;
  const deltaRevenuePct = prev ? pctChange(input.grossIncome, prevRevenue) : null;
  const deltaExpenses = input.totalExpenses - prevExpenses;
  const deltaOperatingNet = input.rawNetIncome - prevOperatingNet;
  const deltaOperatingPct = prev ? pctChange(input.rawNetIncome, prevOperatingNet) : null;
  const deltaFinalNet = input.finalNetAvailable - prevFinalNet;
  const deltaFinalNetPct = prev ? pctChange(input.finalNetAvailable, prevFinalNet) : null;

  // Veredicto integral: prioriza crecimiento de ingresos y valor neto real
  let status: GrowthStatus = 'initial';
  let badgeText = 'PRIMER MES REGISTRADO';
  let subtitleText = 'Sin mes anterior para comparar';

  if (hasPreviousMonth) {
    if (deltaRevenue > 0 && deltaFinalNet >= 0) {
      status = 'growing';
      badgeText =
        deltaRevenuePct !== null ? `CRECIENDO (+${deltaRevenuePct}% INGRESOS)` : 'CRECIENDO EN INGRESOS';
      subtitleText = `Subiste ${formatCOP(deltaRevenue)} en ingresos vs ${prevMonthLabel}`;
    } else if (deltaRevenue > 0 && deltaFinalNet < 0) {
      status = 'growing';
      badgeText =
        deltaRevenuePct !== null
          ? `CRECEN INGRESOS (+${deltaRevenuePct}%)`
          : 'CRECEN INGRESOS';
      subtitleText = `Más ingresos, pero gastos redujeron el neto en ${formatCOP(Math.abs(deltaFinalNet))}`;
    } else if (deltaRevenue === 0 && deltaFinalNet > 0) {
      status = 'growing';
      badgeText =
        deltaFinalNetPct !== null ? `CRECIENDO (+${deltaFinalNetPct}% NETO)` : 'CRECIENDO EN NETO';
      subtitleText = `Mismos ingresos con mayor eficiencia (+${formatCOP(deltaFinalNet)} netos)`;
    } else if (deltaRevenue === 0 && deltaFinalNet === 0) {
      status = 'stable';
      badgeText = 'ESTABLE (0% VS MES ANTERIOR)';
      subtitleText = `Desempeño idéntico a ${prevMonthLabel}`;
    } else if (deltaRevenue === 0 && deltaFinalNet < 0) {
      status = 'declining';
      badgeText =
        deltaFinalNetPct !== null
          ? `INGRESOS ESTABLES · NETO ${deltaFinalNetPct}%`
          : 'MENOR VALOR NETO';
      subtitleText = `Mismos ingresos que ${prevMonthLabel}, pero ${formatCOP(
        Math.abs(deltaExpenses)
      )} más en gastos`;
    } else {
      status = 'declining';
      badgeText =
        deltaRevenuePct !== null
          ? `EN DESCENSO (${deltaRevenuePct}% INGRESOS)`
          : 'EN DESCENSO VS MES ANTERIOR';
      subtitleText = `${formatCOP(Math.abs(deltaRevenue))} menos en ingresos que ${prevMonthLabel}`;
    }
  }

  const totalRevenue12M = input.monthlySeries.reduce((s, m) => s + m.revenue, 0);
  const totalExpenses12M = input.monthlySeries.reduce((s, m) => s + m.expenses, 0);
  const activeMonths = input.monthlySeries.filter((m) => m.revenue > 0);
  const avgActiveRevenue =
    activeMonths.length > 0 ? Math.round(totalRevenue12M / activeMonths.length) : input.grossIncome;

  let bestMonthLabel = input.monthLabel;
  let bestMonthRevenue = input.grossIncome;
  for (const m of input.monthlySeries) {
    if (m.revenue > bestMonthRevenue) {
      bestMonthRevenue = m.revenue;
      bestMonthLabel = m.label;
    }
  }

  const sessionsNeededForExpenses =
    input.sessionPrice > 0 ? Math.ceil(input.totalExpenses / input.sessionPrice) : 0;

  // Top categoría de gastos
  let topCategory: GrowthAnalysis['topCategory'] = null;
  if (input.totalExpenses > 0 && input.expenses.length > 0) {
    const map = new Map<string, { label: string; amount: number }>();
    for (const e of input.expenses) {
      const prevC = map.get(e.category);
      map.set(e.category, { label: e.categoryLabel, amount: (prevC?.amount || 0) + e.amount });
    }
    const sorted = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    if (sorted[0]) {
      topCategory = {
        label: sorted[0].label,
        amount: sorted[0].amount,
        pct: Math.round((sorted[0].amount / input.totalExpenses) * 100),
      };
    }
  }

  // Top responsable de pago
  let topPayer: GrowthAnalysis['topPayer'] = null;
  if (input.totalExpenses > 0 && input.expenses.length > 0) {
    const map = new Map<string, number>();
    for (const e of input.expenses) {
      const name = e.payerName || 'Sin asignar';
      map.set(name, (map.get(name) || 0) + e.amount);
    }
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted[0]) {
      topPayer = {
        name: sorted[0][0],
        amount: sorted[0][1],
        pct: Math.round((sorted[0][1] / input.totalExpenses) * 100),
      };
    }
  }

  // Vasija con mayor porcentaje
  const sortedVasijas = [...input.vasijas].sort((a, b) => b.percentage - a.percentage);
  const topVasija = sortedVasijas[0]
    ? {
        name: sortedVasijas[0].name,
        percentage: sortedVasijas[0].percentage,
        amount: sortedVasijas[0].monthAmount,
      }
    : null;

  return {
    hasPreviousMonth,
    prevMonthLabel,
    prevRevenue,
    prevExpenses,
    prevOperatingNet,
    prevFinalNet,
    deltaRevenue,
    deltaRevenuePct,
    deltaExpenses,
    deltaOperatingNet,
    deltaOperatingPct,
    deltaFinalNet,
    deltaFinalNetPct,
    status,
    badgeText,
    subtitleText,
    totalRevenue12M,
    totalExpenses12M,
    avgActiveRevenue,
    bestMonthLabel,
    bestMonthRevenue,
    sessionsNeededForExpenses,
    topCategory,
    topPayer,
    topVasija,
  };
}

export function generateExecutiveConclusion(
  input: FinanceExcelExportInput,
  growth: GrowthAnalysis
): ExecutiveConclusion {
  // 1. Titular claro en una sola frase
  let headline = '';
  if (input.rawNetIncome < 0) {
    headline = `${input.monthLabel} cerró en déficit operativo (${formatCOP(
      input.rawNetIncome
    )}); los gastos superaron los ingresos confirmados.`;
  } else if (growth.status === 'growing' && growth.deltaRevenue > 0) {
    headline = `${input.monthLabel} mostró crecimiento positivo: los ingresos subieron ${formatCOP(
      growth.deltaRevenue
    )} frente a ${growth.prevMonthLabel} y el saldo neto real cerró en ${formatCOP(
      input.finalNetAvailable
    )}.`;
  } else if (growth.hasPreviousMonth && growth.deltaRevenue === 0 && growth.deltaExpenses > 0) {
    headline = `${input.monthLabel} mantuvo ingresos estables (${formatCOP(
      input.grossIncome
    )}), pero el neto libre bajó ${Math.abs(growth.deltaFinalNetPct || 0)}% debido a ${formatCOP(
      growth.deltaExpenses
    )} adicionales en gastos operativos.`;
  } else if (growth.status === 'declining') {
    headline = `${input.monthLabel} registró una contracción frente a ${growth.prevMonthLabel}, cerrando con ${formatCOP(
      input.grossIncome
    )} en ingresos y ${formatCOP(input.finalNetAvailable)} netos libres.`;
  } else {
    headline = `${input.monthLabel} cerró con salud financiera positiva: ${formatCOP(
      input.grossIncome
    )} confirmados, ${input.totalAllocatedPct}% protegido en Diezmo y Vasijas, y ${formatCOP(
      input.finalNetAvailable
    )} libres.`;
  }

  // 2. Párrafo de crecimiento
  let growthParagraph = '';
  if (growth.hasPreviousMonth) {
    const revVerb =
      growth.deltaRevenue > 0
        ? `crecieron ${formatCOP(growth.deltaRevenue)} (${
            growth.deltaRevenuePct !== null ? `+${growth.deltaRevenuePct}%` : 'al alza'
          })`
        : growth.deltaRevenue < 0
        ? `disminuyeron ${formatCOP(Math.abs(growth.deltaRevenue))} (${growth.deltaRevenuePct}%)`
        : 'se mantuvieron iguales';
    const netVerb =
      growth.deltaFinalNet > 0
        ? `aumentó en ${formatCOP(growth.deltaFinalNet)}`
        : growth.deltaFinalNet < 0
        ? `se redujo en ${formatCOP(Math.abs(growth.deltaFinalNet))}`
        : 'no presentó variación';
    growthParagraph = `En ${input.monthLabel} se confirmaron ${input.sessionsCount} ${
      input.sessionsCount === 1 ? 'sesión' : 'sesiones'
    } por ${formatCOP(input.grossIncome)}. Frente a ${growth.prevMonthLabel}, los ingresos ${revVerb} y el valor neto real disponible ${netVerb}. En los últimos 12 meses el acumulado confirmado suma ${formatCOP(
      growth.totalRevenue12M
    )} (promedio activo de ${formatCOP(growth.avgActiveRevenue)}/mes).`;
  } else {
    growthParagraph = `En ${input.monthLabel} se confirmaron ${input.sessionsCount} ${
      input.sessionsCount === 1 ? 'sesión' : 'sesiones'
    } por ${formatCOP(input.grossIncome)}, estableciendo la línea base para medir el crecimiento en los próximos meses.`;
  }

  // 3. Párrafo de gastos y disciplina de Vasijas
  const expensePart =
    input.totalExpenses > 0
      ? `Los gastos operativos sumaron ${formatCOP(input.totalExpenses)} (${
          input.expenseRatioPct
        }% de los ingresos)${
          growth.topCategory
            ? `, concentrados principalmente en ${growth.topCategory.label} (${growth.topCategory.pct}%)`
            : ''
        }${
          growth.topPayer ? ` y cubiertos en mayor medida por ${growth.topPayer.name}` : ''
        }.`
      : 'No se registraron gastos operativos este mes, por lo que el 100% de los ingresos pasó directo a utilidad operativa.';

  const vasijaPart = `De la utilidad operativa (${formatCOP(
    Math.max(0, input.rawNetIncome)
  )}), se apartaron ${formatCOP(input.totalVasijasAllocatedCOP)} (${
    input.totalAllocatedPct
  }%): ${formatCOP(input.titheAmount)} para Diezmo (${
    input.isTithePaid ? 'ya entregado' : 'pendiente de entrega'
  })${
    growth.topVasija
      ? ` y el resto en ${input.vasijas.length} vasijas, lideradas por ${growth.topVasija.name} (${growth.topVasija.percentage}% · ${formatCOP(
          growth.topVasija.amount
        )})`
      : ''
  }.`;
  const efficiencyParagraph = `${expensePart} ${vasijaPart}`;

  // 4. Párrafo de acción recomendada
  const extraSessionsToGrow =
    input.sessionPrice > 0
      ? Math.max(
          1,
          Math.ceil(
            (Math.max(growth.prevRevenue, input.grossIncome) + input.sessionPrice - input.grossIncome) /
              input.sessionPrice
          )
        )
      : 1;
  const titheReminder =
    !input.isTithePaid && input.titheAmount > 0
      ? ` Recuerda marcar como entregado el Diezmo de ${formatCOP(input.titheAmount)} al realizar la transferencia.`
      : '';

  let actionParagraph = '';
  if (input.rawNetIncome < 0) {
    const needed =
      input.sessionPrice > 0 ? Math.ceil(Math.abs(input.rawNetIncome) / input.sessionPrice) : 1;
    actionParagraph = `Prioridad inmediata: sumar al menos ${needed} ${
      needed === 1 ? 'sesión adicional' : 'sesiones adicionales'
    } o optimizar gastos fijos para volver a terreno positivo antes del cierre.`;
  } else if (input.expenseRatioPct > 30) {
    actionParagraph = `Los gastos representan el ${input.expenseRatioPct}% de tus ingresos (equivale a ${growth.sessionsNeededForExpenses} ${
      growth.sessionsNeededForExpenses === 1 ? 'sesión' : 'sesiones'
    }). Con solo ${extraSessionsToGrow} ${
      extraSessionsToGrow === 1 ? 'sesión adicional' : 'sesiones adicionales'
    } el próximo mes superarás el nivel actual y elevarás tu margen neto libre por encima del 35%.${titheReminder}`;
  } else {
    actionParagraph = `Mantienes una estructura liviana y un margen saludable (${input.finalNetMarginPct}% neto libre final). Agregar ${extraSessionsToGrow} ${
      extraSessionsToGrow === 1 ? 'sesión más' : 'sesiones más'
    } el próximo mes acelerará directamente el crecimiento de tus Vasijas y tu fondo libre.${titheReminder}`;
  }

  return {
    headline,
    growthParagraph,
    efficiencyParagraph,
    actionParagraph,
  };
}
