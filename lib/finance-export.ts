import type {
  PeriodCalculationResult,
  FinancialIncomeRecord,
  BusinessExpenseRecord,
  MaaserDeliveryRecord,
  AnnualReconciliationSummary,
  ExpenseClassificationCode,
} from '@/types/finance';

const EXPORT_CLASSIFICATION_LABELS: Record<ExpenseClassificationCode, string> = {
  A: 'Costos de prestacion del servicio',
  B: 'Gastos operativos',
  C: 'Marketing y publicidad ejecutada',
  D: 'Tecnologia y software',
  E: 'Honorarios profesionales reales',
  F: 'Comisiones financieras',
  G: 'Obligaciones tributarias verificadas',
  H: 'Activos e inversiones',
  I: 'Reservas internas',
  J: 'Distribucion de utilidades',
  K: 'Retiros personales',
  L: 'Diezmos',
  M: 'Ofrendas voluntarias',
};

export function formatExportCOP(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-$${formatted} COP` : `$${formatted} COP`;
}

export function formatExportUSD(cents: number): string {
  const safe = Math.round(Number(cents) || 0);
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  const formatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return safe < 0 ? `-USD $${formatted}.${rem}` : `USD $${formatted}.${rem}`;
}

export function formatExportPercent(pct: number): string {
  const safe = Number.isFinite(pct) ? pct : 0;
  return `${safe.toFixed(2).replace('.', ',')}%`;
}

function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function sanitizeFinanceText(input?: string): string {
  if (!input) return '';
  return input
    .replace(/[\u2190-\u21FF\u2022]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

function triggerFileDownload(content: Blob, filename: string): void {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// CONSTRUCTORES CSV PUROS (TESTEABLES Y 100% CONSISTENTES CON EL MOTOR)
// ============================================================================

export function buildFinanceCSVString(params: {
  calc: PeriodCalculationResult;
  periodLabel: string;
  incomes: FinancialIncomeRecord[];
  expenses: BusinessExpenseRecord[];
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation?: AnnualReconciliationSummary;
  generatedAt?: string;
}): string {
  const {
    calc,
    periodLabel,
    incomes,
    expenses,
    deliveries,
    annualReconciliation,
    generatedAt = new Date().toISOString(),
  } = params;

  const lines: string[] = [];
  const row = (...cells: Array<string | number | boolean | undefined | null>) =>
    lines.push(cells.map(escapeCsvCell).join(','));

  row('SOULMAR - INFORME FINANCIERO Y MAASER KESAFIM');
  row('Periodo', periodLabel, 'Clave', calc.periodKey);
  row('Fecha de generacion', generatedAt);
  row('Estado del cierre', calc.periodStatus.toUpperCase());
  row('Politica financiera', calc.policyVersion);
  row('Zona horaria', 'America/Bogota');
  row('Nota regulatoria', 'Contabilidad de gestion interna y Maaser Kesafim. No sustituye declaracion tributaria.');
  lines.push('');

  row('RESUMEN FINANCIERO CONSOLIDADO (COP)', 'VALOR_COP', 'PORCENTAJE_REFERENCIA');
  row('Ingresos cobrados elegibles (I)', calc.I_collectedIncomeCOP, '100,00%');
  row(
    '  Ingresos nacionales COP',
    calc.nationalIncomeCOP,
    formatExportPercent(
      calc.I_collectedIncomeCOP > 0 ? (calc.nationalIncomeCOP / calc.I_collectedIncomeCOP) * 100 : 0
    )
  );
  row(
    '  Ingresos internacionales equiv. COP',
    calc.internationalIncomeCOP,
    formatExportPercent(
      calc.I_collectedIncomeCOP > 0
        ? (calc.internationalIncomeCOP / calc.I_collectedIncomeCOP) * 100
        : 0
    )
  );
  row('Devoluciones y contracargos (R)', calc.R_refundsAndChargebacksCOP, '');
  row('Gastos operativos elegibles (G)', calc.G_eligibleExpensesCOP, formatExportPercent(calc.expensesOverIncomePct));
  row('  Comisiones registradas (informativas/deducidas)', calc.commissionsIncludedCOP, '');
  row('Utilidad base del periodo (U = I - R - G)', calc.U_baseResultCOP, formatExportPercent(calc.operatingMarginPct));
  row('Base positiva del diezmo (B = MAX(0, U))', calc.B_maaserBaseCOP, '');
  row('Maaser Kesafim - Diezmo calculado 10% (D)', calc.D_maaserCalculatedCOP, formatExportPercent(calc.maaserOverBasePct));
  row('Diezmo reservado internamente', calc.maaser.reservedCOP, '');
  row('Diezmo separado en cuenta bancaria', calc.maaser.separatedInAccountCOP, '');
  row('Diezmo entregado neto', calc.maaser.deliveredCOP, '');
  row('Diezmo pendiente', calc.maaser.pendingCOP, '');
  row('Diezmo excedente entregado', calc.maaser.excessCOP, '');
  row('Saldo posterior al diezmo (A = U - D)', calc.A_postMaaserResultCOP, formatExportPercent(calc.postMaaserOverBasePct));
  row('Base disponible para vasijas (MAX(0, A))', calc.BASE_VASIJAS_COP, '');
  row('Total asignado a vasijas (V)', calc.V_vesselsTotalCOP, formatExportPercent(calc.totalVesselsPct));
  row('Saldo libre final disponible (L)', calc.L_freeAvailableCOP, '');
  row('Cuentas por cobrar (sesiones sin pago)', calc.accountsReceivableCOP, '');
  row('Anticipos pendientes de reconocimiento', calc.advancesPendingRecognitionCOP, '');
  row('Salidas no elegibles para base del diezmo (Cat I-M / personal)', calc.nonEligibleOutflowsCOP, '');
  row('Movimientos USD pendientes de tasa', calc.pendingFxMovementsCount, formatExportUSD(calc.pendingFxTotalUsdCents));
  lines.push('');

  row('VASIJAS DE DISTRIBUCION (BASE POST-DIEZMO)', 'PORCENTAJE_%', 'ASIGNADO_COP', 'ACTIVA');
  for (const v of calc.vessels) {
    row(v.name, v.percentage, v.allocatedCOP, v.isActive ? 'SI' : 'NO');
  }
  lines.push('');

  row(
    'INGRESOS DEL PERIODO',
    'REF_INTERNA',
    'ESTADO_AGENDA',
    'ESTADO_PAGO',
    'MONEDA',
    'IMPORTE_ORIGINAL',
    'TASA_CAMBIO',
    'FUENTE_TASA',
    'FECHA_CONVERSION',
    'LIQUIDACION_COP',
    'COMISIONES_COP',
    'DEVOLUCIONES_COP',
    'CONCILIACION'
  );
  for (const inc of incomes) {
    const origDisplay =
      inc.currency === 'USD'
        ? formatExportUSD(inc.grossAmountMinor)
        : formatExportCOP(inc.grossAmountMinor);
    const totalFees = inc.platformFeeCOP + inc.bankFeeCOP + inc.fxConversionFeeCOP;
    const totalRefunds = inc.refundAmountCOP + inc.chargebackAmountCOP;
    row(
      inc.paymentDate || inc.serviceDate,
      inc.internalRef,
      inc.agendaStatus,
      inc.paymentStatus,
      inc.currency,
      origDisplay,
      inc.fxRate || (inc.currency === 'COP' ? '1' : 'PENDIENTE'),
      inc.fxSource || '-',
      inc.fxConversionDate || '-',
      inc.bankSettlementCOP ?? (inc.currency === 'COP' ? inc.grossAmountMinor : ''),
      totalFees,
      totalRefunds,
      inc.reconciliationStatus
    );
  }
  lines.push('');

  row(
    'GASTOS DEL PERIODO',
    'FECHA',
    'CLASIFICACION',
    'NOMBRE',
    'MONEDA',
    'IMPORTE_ORIGINAL',
    'USO_EMPRESARIAL_%',
    'ESTADO_PAGO',
    'ELEGIBLE_DIEZMO'
  );
  for (const exp of expenses) {
    const origDisplay =
      exp.currency === 'USD'
        ? formatExportUSD(exp.amountMinor)
        : formatExportCOP(exp.amountMinor);
    row(
      exp.id,
      exp.date,
      `${exp.classification} - ${EXPORT_CLASSIFICATION_LABELS[exp.classification] || exp.classification}`,
      exp.title,
      exp.currency,
      origDisplay,
      exp.businessUsePct,
      exp.paymentStatus,
      exp.maaserEligible ? 'SI' : 'NO'
    );
  }
  lines.push('');

  row(
    'ENTREGAS DE MAASER KESAFIM',
    'FECHA',
    'TIPO',
    'IMPORTE_COP',
    'DESTINATARIO',
    'MEDIO',
    'REFERENCIA',
    'ES_REVERSION'
  );
  for (const d of deliveries) {
    row(
      d.id,
      d.deliveryDate,
      d.isAdditionalOffering ? 'Ofrenda adicional' : 'Diezmo',
      d.isReversal ? -Math.abs(d.amountCOP) : d.amountCOP,
      d.recipientName || '-',
      d.deliveryMethod,
      d.reference || '-',
      d.isReversal ? 'SI' : 'NO'
    );
  }

  if (annualReconciliation) {
    lines.push('');
    row('CONCILIACION ANUAL INFORMATIVA', annualReconciliation.year);
    row('Resultado anual consolidado (COP)', annualReconciliation.annualConsolidatedResultCOP);
    row('Suma diezmos mensuales (COP)', annualReconciliation.sumMonthlyMaaserCalculatedCOP);
    row('10% sobre resultado anual consolidado (COP)', annualReconciliation.tenPercentOfAnnualConsolidatedCOP);
    row('Diferencia informativa (COP)', annualReconciliation.informativeDifferenceCOP);
    row('Total entregado en el ano (COP)', annualReconciliation.sumMonthlyMaaserDeliveredCOP);
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function buildMaaserCSVString(params: {
  calc: PeriodCalculationResult;
  periodLabel: string;
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation?: AnnualReconciliationSummary;
  generatedAt?: string;
}): string {
  const {
    calc,
    periodLabel,
    deliveries,
    annualReconciliation,
    generatedAt = new Date().toISOString(),
  } = params;

  const lines: string[] = [];
  const row = (...cells: Array<string | number | boolean | undefined | null>) =>
    lines.push(cells.map(escapeCsvCell).join(','));

  row('SOULMAR - INFORME EXCLUSIVO MAASER KESAFIM (10%)');
  row('Periodo', periodLabel, 'Clave', calc.periodKey);
  row('Estado del periodo', calc.periodStatus.toUpperCase());
  row('Politica aplicada', calc.policyVersion);
  row('Generado el', generatedAt);
  lines.push('');

  row('CONCEPTO', 'IMPORTE_COP');
  row('Ingresos cobrados elegibles (I)', calc.I_collectedIncomeCOP);
  row('Devoluciones y contracargos (R)', calc.R_refundsAndChargebacksCOP);
  row('Gastos empresariales elegibles (G)', calc.G_eligibleExpensesCOP);
  row('Utilidad base del periodo (U = I - R - G)', calc.U_baseResultCOP);
  row('Base positiva del diezmo (B = MAX(0, U))', calc.B_maaserBaseCOP);
  row('Porcentaje fijo protegido', '10%');
  row('Diezmo calculado del periodo (D)', calc.D_maaserCalculatedCOP);
  row('Importe reservado internamente', calc.maaser.reservedCOP);
  row('Importe separado en cuenta', calc.maaser.separatedInAccountCOP);
  row('Importe entregado neto', calc.maaser.deliveredCOP);
  row('Importe pendiente', calc.maaser.pendingCOP);
  row('Excedente entregado', calc.maaser.excessCOP);
  row('Estado Maaser', calc.maaser.status);
  lines.push('');

  row(
    'ID_MOVIMIENTO',
    'FECHA',
    'CONCEPTO',
    'IMPORTE_COP',
    'DESTINATARIO',
    'TIPO_DESTINATARIO',
    'MEDIO',
    'REFERENCIA',
    'OBSERVACIONES'
  );
  for (const d of deliveries) {
    row(
      d.id,
      d.deliveryDate,
      d.isReversal
        ? 'Reversion de entrega'
        : d.isAdditionalOffering
        ? 'Ofrenda voluntaria adicional'
        : 'Entrega Maaser Kesafim',
      d.isReversal ? -Math.abs(d.amountCOP) : d.amountCOP,
      d.recipientName || '-',
      d.recipientType || '-',
      d.deliveryMethod,
      d.reference || '-',
      d.notes || ''
    );
  }

  if (annualReconciliation) {
    const annualPending = Math.max(
      0,
      annualReconciliation.sumMonthlyMaaserCalculatedCOP -
        annualReconciliation.sumMonthlyMaaserDeliveredCOP
    );
    lines.push('');
    row('ACUMULADO ANUAL INFORMATIVO', annualReconciliation.year);
    row('Suma diezmos mensuales', annualReconciliation.sumMonthlyMaaserCalculatedCOP);
    row('10% utilidad anual consolidada', annualReconciliation.tenPercentOfAnnualConsolidatedCOP);
    row('Entregado acumulado anual', annualReconciliation.sumMonthlyMaaserDeliveredCOP);
    row('Pendiente acumulado anual', annualPending);
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function exportFinanceCSV(params: {
  calc: PeriodCalculationResult;
  periodLabel: string;
  incomes: FinancialIncomeRecord[];
  expenses: BusinessExpenseRecord[];
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation?: AnnualReconciliationSummary;
}): void {
  const csv = buildFinanceCSVString(params);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `Soulmar_Informe_Financiero_${params.calc.periodKey}.csv`);
}

export function exportMaaserCSV(params: {
  calc: PeriodCalculationResult;
  periodLabel: string;
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation?: AnnualReconciliationSummary;
}): void {
  const csv = buildMaaserCSVString(params);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `Soulmar_Maaser_Kesafim_${params.calc.periodKey}.csv`);
}

// ============================================================================
// GENERACIÓN DE PDF PREMIUM EDITORIAL APPLE-SOULMAR (jsPDF)
// ============================================================================

export async function generateFinanceReportPDF(params: {
  calc: PeriodCalculationResult;
  periodLabel: string;
  incomes: FinancialIncomeRecord[];
  expenses: BusinessExpenseRecord[];
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation?: AnnualReconciliationSummary;
}): Promise<void> {
  const { calc, periodLabel, incomes, expenses, deliveries, annualReconciliation } = params;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const W = 210;
  const H = 297;
  const M = 16;
  const CW = W - M * 2;
  const generatedStr = new Date().toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const C_INK: [number, number, number] = [19, 19, 20];
  const C_MUTED: [number, number, number] = [110, 110, 118];
  const C_BLUE: [number, number, number] = [141, 169, 196];
  const C_GOLD: [number, number, number] = [212, 168, 83];
  const C_BORDER: [number, number, number] = [228, 229, 234];
  const C_SURFACE: [number, number, number] = [247, 248, 250];
  const C_GREEN: [number, number, number] = [22, 138, 76];
  const C_RED: [number, number, number] = [210, 52, 52];

  const drawFooter = (pageNum: number) => {
    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.25);
    doc.line(M, H - 14, W - M, H - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C_MUTED);
    doc.text(
      sanitizeFinanceText(`Soulmar · Politica ${calc.policyVersion} · Gestion interna (no sustituye contabilidad fiscal)`),
      M,
      H - 9
    );
    doc.text(`Pag. ${pageNum}`, W - M, H - 9, { align: 'right' });
  };

  let page = 1;
  let y = M;

  const ensureSpace = (needed: number) => {
    if (y + needed > H - 20) {
      drawFooter(page);
      doc.addPage();
      page += 1;
      y = M;
    }
  };

  doc.setFillColor(...C_INK);
  doc.roundedRect(M, y, CW, 30, 4, 4, 'F');
  doc.setFillColor(...C_BLUE);
  doc.rect(M, y + 27, CW, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('SOULMAR · INFORME FINANCIERO', M + 7, y + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(210, 220, 232);
  doc.text(
    sanitizeFinanceText(`Periodo: ${periodLabel} (${calc.periodKey})  |  Estado: ${calc.periodStatus.toUpperCase()}`),
    M + 7,
    y + 20
  );

  doc.setFontSize(8);
  doc.setTextColor(180, 192, 208);
  doc.text(sanitizeFinanceText(`Generado: ${generatedStr}`), W - M - 7, y + 12, { align: 'right' });
  doc.text(sanitizeFinanceText(`Politica: ${calc.policyVersion}`), W - M - 7, y + 20, { align: 'right' });

  y += 37;

  const kpiW = (CW - 9) / 4;
  const kpis = [
    {
      label: 'INGRESOS COBRADOS (I)',
      value: formatExportCOP(calc.I_collectedIncomeCOP),
      sub: `${calc.paidSessionsCount} sesiones pagadas`,
      color: C_INK,
    },
    {
      label: 'GASTOS ELEGIBLES (G)',
      value: formatExportCOP(calc.G_eligibleExpensesCOP),
      sub: `${formatExportPercent(calc.expensesOverIncomePct)} de ingresos`,
      color: C_INK,
    },
    {
      label: 'UTILIDAD BASE (U)',
      value: formatExportCOP(calc.U_baseResultCOP),
      sub: `Margen ${formatExportPercent(calc.operatingMarginPct)}`,
      color: calc.U_baseResultCOP < 0 ? C_RED : C_GREEN,
    },
    {
      label: 'POST-DIEZMO (A)',
      value: formatExportCOP(calc.A_postMaaserResultCOP),
      sub: `Libre: ${formatExportCOP(calc.L_freeAvailableCOP)}`,
      color: calc.A_postMaaserResultCOP < 0 ? C_RED : C_INK,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = M + idx * (kpiW + 3);
    doc.setFillColor(...C_SURFACE);
    doc.setDrawColor(...C_BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, kpiW, 24, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...C_MUTED);
    doc.text(k.label, x + 3.5, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...k.color);
    doc.text(k.value, x + 3.5, y + 14.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...C_MUTED);
    doc.text(sanitizeFinanceText(k.sub), x + 3.5, y + 20.5);
  });

  y += 30;

  doc.setFillColor(24, 24, 27);
  doc.roundedRect(M, y, CW, 34, 4, 4, 'F');
  doc.setDrawColor(...C_GOLD);
  doc.setLineWidth(0.45);
  doc.roundedRect(M, y, CW, 34, 4, 4, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...C_GOLD);
  doc.text('MAASER KESAFIM · DIEZMO FIJO PROTEGIDO (10% DE UTILIDAD BASE)', M + 6, y + 8.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(formatExportCOP(calc.D_maaserCalculatedCOP), M + 6, y + 18.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(200, 202, 210);
  doc.text(
    sanitizeFinanceText(
      `Base (B): ${formatExportCOP(calc.B_maaserBaseCOP)}  |  Reservado: ${formatExportCOP(calc.maaser.reservedCOP)}  |  Separado en cuenta: ${formatExportCOP(calc.maaser.separatedInAccountCOP)}`
    ),
    M + 6,
    y + 25.5
  );
  doc.text(
    sanitizeFinanceText(
      `Entregado: ${formatExportCOP(calc.maaser.deliveredCOP)}  |  Pendiente: ${formatExportCOP(calc.maaser.pendingCOP)}  |  Excedente: ${formatExportCOP(calc.maaser.excessCOP)}  |  Estado: ${calc.maaser.status.toUpperCase()}`
    ),
    M + 6,
    y + 30.5
  );

  y += 41;

  ensureSpace(64);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text('1. Recorrido Contable Exacto (Opcion B)', M, y);
  y += 5;

  const waterfallRows: Array<[string, string, string]> = [
    ['(+) Ingresos cobrados elegibles (I)', formatExportCOP(calc.I_collectedIncomeCOP), `Nac: ${formatExportCOP(calc.nationalIncomeCOP)} | Int: ${formatExportCOP(calc.internationalIncomeCOP)}`],
    ['(-) Devoluciones y contracargos (R)', formatExportCOP(-calc.R_refundsAndChargebacksCOP), 'Deducidos antes de utilidad'],
    ['(-) Gastos empresariales y comisiones deducibles (G)', formatExportCOP(-calc.G_eligibleExpensesCOP), `${formatExportPercent(calc.expensesOverIncomePct)} de ingresos`],
    ['(=) Utilidad base del periodo (U = I - R - G)', formatExportCOP(calc.U_baseResultCOP), `Base positiva B = ${formatExportCOP(calc.B_maaserBaseCOP)}`],
    ['(-) Maaser Kesafim - Diezmo 10% (D)', formatExportCOP(-calc.D_maaserCalculatedCOP), `${formatExportPercent(calc.maaserOverBasePct)} sobre utilidad base`],
    ['(=) Saldo posterior al diezmo (A = U - D)', formatExportCOP(calc.A_postMaaserResultCOP), `Base vasijas = ${formatExportCOP(calc.BASE_VASIJAS_COP)}`],
    ['(-) Vasijas voluntarias asignadas (V)', formatExportCOP(-calc.V_vesselsTotalCOP), `${formatExportPercent(calc.totalVesselsPct)} de base post-diezmo`],
    ['(=) Disponible final libre (L)', formatExportCOP(calc.L_freeAvailableCOP), calc.maaser.excessCOP > 0 ? 'Excedente de diezmo en revision' : 'Reconciliado al peso exacto'],
  ];

  waterfallRows.forEach((r, idx) => {
    const isHighlight = idx === 3 || idx === 5 || idx === 7;
    if (isHighlight) {
      doc.setFillColor(...C_SURFACE);
      doc.rect(M, y - 3.5, CW, 6.5, 'F');
    }
    doc.setFont('helvetica', isHighlight ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_INK);
    doc.text(sanitizeFinanceText(r[0]), M + 2, y + 1);
    doc.text(sanitizeFinanceText(r[1]), M + 115, y + 1, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C_MUTED);
    doc.text(sanitizeFinanceText(r[2]), W - M - 2, y + 1, { align: 'right' });
    y += 6.5;
  });

  y += 5;

  const activeVessels = calc.vessels.filter((v) => v.isActive);
  ensureSpace(25 + activeVessels.length * 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text('2. Vasijas Personalizadas (sobre Base Post-Diezmo)', M, y);
  y += 5;

  if (activeVessels.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_MUTED);
    doc.text('No hay vasijas activas asignadas en este periodo. El 100% del saldo post-diezmo queda libre.', M + 2, y + 1);
    y += 8;
  } else {
    for (const v of activeVessels) {
      ensureSpace(7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...C_INK);
      doc.text(sanitizeFinanceText(`${v.name} (${v.percentage}% de base post-diezmo)`), M + 2, y + 1);
      doc.setFont('helvetica', 'bold');
      doc.text(formatExportCOP(v.allocatedCOP), W - M - 2, y + 1, { align: 'right' });
      y += 6;
    }
    y += 3;
  }

  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text(`3. Ingresos, Monedas y Tasas de Cambio (${incomes.length})`, M, y);
  y += 5;

  if (incomes.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_MUTED);
    doc.text('Sin movimientos de ingreso registrados en este periodo.', M + 2, y + 1);
    y += 7;
  } else {
    for (const inc of incomes) {
      ensureSpace(7);
      const orig = inc.currency === 'USD' ? formatExportUSD(inc.grossAmountMinor) : formatExportCOP(inc.grossAmountMinor);
      const fxText = inc.currency === 'USD' ? (inc.fxRate ? `Tasa ${inc.fxRate} (${inc.fxSource || 'reg.'})` : 'TASA PENDIENTE') : 'COP';
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...C_INK);
      doc.text(
        sanitizeFinanceText(`${inc.paymentDate || inc.serviceDate} · ${inc.internalRef} · ${inc.paymentStatus} · ${fxText}`),
        M + 2,
        y + 1
      );
      doc.setFont('helvetica', 'bold');
      doc.text(sanitizeFinanceText(orig), W - M - 2, y + 1, { align: 'right' });
      y += 5.8;
    }
    y += 4;
  }

  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text(`4. Gastos Operativos y Clasificacion (${expenses.length})`, M, y);
  y += 5;

  if (expenses.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_MUTED);
    doc.text('Sin gastos registrados en este periodo.', M + 2, y + 1);
    y += 7;
  } else {
    for (const exp of expenses) {
      ensureSpace(7);
      const orig = exp.currency === 'USD' ? formatExportUSD(exp.amountMinor) : formatExportCOP(exp.amountMinor);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...C_INK);
      doc.text(
        sanitizeFinanceText(`${exp.date} · [${exp.classification}] ${exp.title} · Uso ${exp.businessUsePct}% · ${exp.maaserEligible ? 'Elegible' : 'No deducible'}`),
        M + 2,
        y + 1
      );
      doc.setFont('helvetica', 'bold');
      doc.text(sanitizeFinanceText(`-${orig}`), W - M - 2, y + 1, { align: 'right' });
      y += 5.8;
    }
    y += 4;
  }

  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text(`5. Historial de Entregas de Diezmo (${deliveries.length})`, M, y);
  y += 5;

  if (deliveries.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_MUTED);
    doc.text('Aun no se han registrado entregas en este periodo.', M + 2, y + 1);
    y += 7;
  } else {
    for (const d of deliveries) {
      ensureSpace(7);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...C_INK);
      doc.text(
        sanitizeFinanceText(`${d.deliveryDate} · ${d.isReversal ? '[REVERSION]' : d.isAdditionalOffering ? '[OFRENDA]' : '[DIEZMO]'} ${d.recipientName || 'Sin destinatario'} · ${d.deliveryMethod}`),
        M + 2,
        y + 1
      );
      doc.setFont('helvetica', 'bold');
      doc.text(formatExportCOP(d.isReversal ? -Math.abs(d.amountCOP) : d.amountCOP), W - M - 2, y + 1, { align: 'right' });
      y += 5.8;
    }
  }

  if (annualReconciliation) {
    const annualPending = Math.max(
      0,
      annualReconciliation.sumMonthlyMaaserCalculatedCOP -
        annualReconciliation.sumMonthlyMaaserDeliveredCOP
    );
    y += 4;
    ensureSpace(24);
    doc.setFillColor(...C_SURFACE);
    doc.setDrawColor(...C_BORDER);
    doc.roundedRect(M, y, CW, 20, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_INK);
    doc.text(`Resumen Anual Informativo (${annualReconciliation.year}) — No modifica cierres mensuales`, M + 4, y + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...C_MUTED);
    doc.text(
      sanitizeFinanceText(
        `Suma diezmos mensuales: ${formatExportCOP(annualReconciliation.sumMonthlyMaaserCalculatedCOP)}  |  10% resultado anual consolidado: ${formatExportCOP(annualReconciliation.tenPercentOfAnnualConsolidatedCOP)}  |  Diferencia: ${formatExportCOP(annualReconciliation.informativeDifferenceCOP)}`
      ),
      M + 4,
      y + 13
    );
    doc.text(
      sanitizeFinanceText(
        `Entregado en el ano: ${formatExportCOP(annualReconciliation.sumMonthlyMaaserDeliveredCOP)}  |  Pendiente anual: ${formatExportCOP(annualPending)}`
      ),
      M + 4,
      y + 17.5
    );
  }

  drawFooter(page);
  doc.save(`Soulmar_Informe_Financiero_${calc.periodKey}.pdf`);
}

export async function generateMaaserReportPDF(params: {
  calc: PeriodCalculationResult;
  periodLabel: string;
  deliveries: MaaserDeliveryRecord[];
  annualReconciliation?: AnnualReconciliationSummary;
}): Promise<void> {
  const { calc, periodLabel, deliveries, annualReconciliation } = params;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const W = 210;
  const H = 297;
  const M = 18;
  const CW = W - M * 2;
  const generatedStr = new Date().toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const C_OBSIDIAN: [number, number, number] = [20, 20, 23];
  const C_GOLD: [number, number, number] = [206, 161, 76];
  const C_INK: [number, number, number] = [24, 24, 27];
  const C_MUTED: [number, number, number] = [110, 112, 120];
  const C_BORDER: [number, number, number] = [228, 229, 234];
  const C_SURFACE: [number, number, number] = [248, 248, 249];

  doc.setFillColor(...C_OBSIDIAN);
  doc.roundedRect(M, M, CW, 42, 5, 5, 'F');
  doc.setDrawColor(...C_GOLD);
  doc.setLineWidth(0.5);
  doc.roundedRect(M, M, CW, 42, 5, 5, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...C_GOLD);
  doc.text('SOULMAR · COMPROMISO DE ADMINISTRACION TRANSPARENTE', M + 8, M + 10);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('Maaser Kesafim', M + 8, M + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(212, 214, 222);
  doc.text(sanitizeFinanceText(`Diezmo · 10% de la utilidad base · ${periodLabel} (${calc.periodKey})`), M + 8, M + 29);

  doc.setFontSize(8);
  doc.setTextColor(...C_GOLD);
  doc.text('"Honra a Hashem con tus bienes." — Proverbios 3:9', M + 8, M + 36.5);

  doc.setTextColor(175, 178, 188);
  doc.text(sanitizeFinanceText(`Estado: ${calc.periodStatus.toUpperCase()}`), W - M - 8, M + 10, { align: 'right' });
  doc.text(sanitizeFinanceText(`Generado: ${generatedStr}`), W - M - 8, M + 36.5, { align: 'right' });

  let y = M + 52;

  doc.setFillColor(...C_SURFACE);
  doc.setDrawColor(...C_BORDER);
  doc.roundedRect(M, y, CW, 28, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...C_MUTED);
  doc.text('DIEZMO CALCULADO DEL PERIODO (10% DE BASE POSITIVA)', M + 7, y + 8);
  doc.setFontSize(20);
  doc.setTextColor(...C_INK);
  doc.text(formatExportCOP(calc.D_maaserCalculatedCOP), M + 7, y + 19);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...C_MUTED);
  doc.text(
    sanitizeFinanceText(`Estado de cumplimiento: ${calc.maaser.status.toUpperCase()}  |  Politica: ${calc.policyVersion}`),
    W - M - 7,
    y + 19,
    { align: 'right' }
  );

  y += 36;

  const states: Array<[string, string, string]> = [
    ['Ingresos cobrados elegibles (I)', formatExportCOP(calc.I_collectedIncomeCOP), 'Solo cobros efectivos'],
    ['Devoluciones y contracargos (R)', formatExportCOP(-calc.R_refundsAndChargebacksCOP), 'Descontados de I'],
    ['Gastos empresariales elegibles (G)', formatExportCOP(-calc.G_eligibleExpensesCOP), 'Incluye comisiones no descontadas'],
    ['Utilidad base del periodo (U = I - R - G)', formatExportCOP(calc.U_baseResultCOP), 'Anterior a vasijas voluntarias'],
    ['Base positiva del diezmo (B = MAX(0, U))', formatExportCOP(calc.B_maaserBaseCOP), 'Protegida frente a vasijas'],
    ['CALCULADO (D = ROUND_HALF_UP(B x 10%))', formatExportCOP(calc.D_maaserCalculatedCOP), 'Importe que corresponde'],
    ['RESERVADO INTERNAMENTE', formatExportCOP(calc.maaser.reservedCOP), 'Excluido del saldo libre'],
    ['SEPARADO EN CUENTA', formatExportCOP(calc.maaser.separatedInAccountCOP), 'Confirmado por el usuario'],
    ['ENTREGADO NETO', formatExportCOP(calc.maaser.deliveredCOP), 'Entregas menos reversiones'],
    ['PENDIENTE POR ENTREGAR', formatExportCOP(calc.maaser.pendingCOP), 'MAX(0, Calculado - Entregado)'],
    ['EXCEDENTE ENTREGADO', formatExportCOP(calc.maaser.excessCOP), 'MAX(0, Entregado - Calculado)'],
  ];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text('Desglose Verificable del Calculo y Estados del Diezmo', M, y);
  y += 6;

  states.forEach((s, i) => {
    if (i === 5 || i === 9) {
      doc.setFillColor(...C_SURFACE);
      doc.rect(M, y - 3.5, CW, 6.5, 'F');
    }
    doc.setFont('helvetica', i >= 5 ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_INK);
    doc.text(sanitizeFinanceText(s[0]), M + 2, y + 1);
    doc.text(sanitizeFinanceText(s[1]), M + 122, y + 1, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...C_MUTED);
    doc.text(sanitizeFinanceText(s[2]), W - M - 2, y + 1, { align: 'right' });
    y += 6.5;
  });

  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...C_INK);
  doc.text(`Registro Trazable de Entregas y Reversiones (${deliveries.length})`, M, y);
  y += 6;

  if (deliveries.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_MUTED);
    doc.text('No existen entregas registradas en este periodo.', M + 2, y);
    y += 8;
  } else {
    for (const d of deliveries) {
      if (y > H - 28) {
        doc.addPage();
        y = M;
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...C_INK);
      const tag = d.isReversal ? '[REVERSION]' : d.isAdditionalOffering ? '[OFRENDA]' : '[ENTREGA]';
      doc.text(
        sanitizeFinanceText(`${d.deliveryDate}  ${tag}  ${d.recipientName || 'Destinatario reservado'}  (${d.deliveryMethod})  Ref: ${d.reference || '-'}`),
        M + 2,
        y
      );
      doc.setFont('helvetica', 'bold');
      doc.text(formatExportCOP(d.isReversal ? -Math.abs(d.amountCOP) : d.amountCOP), W - M - 2, y, { align: 'right' });
      y += 6;
    }
  }

  if (annualReconciliation) {
    const annualPending = Math.max(
      0,
      annualReconciliation.sumMonthlyMaaserCalculatedCOP -
        annualReconciliation.sumMonthlyMaaserDeliveredCOP
    );
    y += 6;
    if (y > H - 35) {
      doc.addPage();
      y = M;
    }
    doc.setFillColor(...C_SURFACE);
    doc.setDrawColor(...C_BORDER);
    doc.roundedRect(M, y, CW, 20, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...C_INK);
    doc.text(`Conciliacion Anual Informativa · ${annualReconciliation.year}`, M + 5, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...C_MUTED);
    doc.text(
      sanitizeFinanceText(
        `Diezmos mensuales acumulados: ${formatExportCOP(annualReconciliation.sumMonthlyMaaserCalculatedCOP)}  |  10% utilidad anual: ${formatExportCOP(annualReconciliation.tenPercentOfAnnualConsolidatedCOP)}`
      ),
      M + 5,
      y + 13.5
    );
    doc.text(
      sanitizeFinanceText(
        `Entregado anual: ${formatExportCOP(annualReconciliation.sumMonthlyMaaserDeliveredCOP)}  |  Pendiente anual: ${formatExportCOP(annualPending)}`
      ),
      M + 5,
      y + 17.5
    );
  }

  doc.setDrawColor(...C_BORDER);
  doc.line(M, H - 14, W - M, H - 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...C_MUTED);
  doc.text('Soulmar · Maaser Kesafim · Reservado, separado y entregado son estados del mismo dinero.', M, H - 9);
  doc.text('Pag. 1', W - M, H - 9, { align: 'right' });

  doc.save(`Soulmar_Maaser_Kesafim_${calc.periodKey}.pdf`);
}
