import jsPDF from 'jspdf';
import { formatWeekRange, formatShortDate, formatLongDate, getWeekSunday } from './date-utils';
import { UserProfile, CompanyIntervention, WeeklyTask, EditorialFicha } from '@/types/soulmar';

export interface WeeklyReportData {
  mondayStr: string;
  sundayStr: string;
  generatedAt: string;
  uniquePiecesCount: number;
  totalPublicationsCount: number;
  completedTasksCount: number;
  interventionsCount: number;
  publications: Array<{
    title: string;
    channelId: string;
    publishedDate: string;
    assigneeName: string;
    url?: string;
  }>;
  completedWork: Array<{
    title: string;
    type: 'tarea' | 'hito';
    date: string;
    assigneeName: string;
    fichaTitle?: string;
  }>;
  interventions: Array<{
    title: string;
    category: string;
    date: string;
    assigneeName: string;
    summary: string;
    evidenceUrl?: string;
  }>;
  activeFilterSummary?: string;
}

export function generateWeeklyReportPDF(data: WeeklyReportData): void {
  // A4 dimensions: 210 x 297 mm
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  let currentY = margin;

  // Header: Brand & Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(0, 0, 0);
  doc.text('SOULMAR', margin, currentY);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('CENTRO OPERATIVO · SUITE SOULMAR', margin, currentY + 5);

  // Week badge on top right
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  const weekLabel = `Semana: ${formatWeekRange(data.mondayStr)}`;
  doc.text(weekLabel, pageWidth - margin, currentY, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  doc.text(`Zona horaria: America/Bogota`, pageWidth - margin, currentY + 5, { align: 'right' });

  currentY += 15;

  // Thin separator rule
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.4);
  doc.line(margin, currentY, pageWidth - margin, currentY);

  currentY += 8;

  // Active filters notice if any
  if (data.activeFilterSummary) {
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(`Filtros aplicados en la exportación: ${data.activeFilterSummary}`, margin, currentY);
    currentY += 6;
  }

  // Section 1: Resumen Ejecutivo (Executive Metric Boxes)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('1. Resumen Ejecutivo del Periodo', margin, currentY);
  currentY += 5;

  const boxWidth = (contentWidth - 9) / 4;
  const boxHeight = 16;
  const metrics = [
    { label: 'Piezas únicas', value: data.uniquePiecesCount.toString() },
    { label: 'Publicaciones (canales)', value: data.totalPublicationsCount.toString() },
    { label: 'Tareas completadas', value: data.completedTasksCount.toString() },
    { label: 'Intervenciones empresa', value: data.interventionsCount.toString() },
  ];

  metrics.forEach((m, idx) => {
    const x = margin + idx * (boxWidth + 3);
    // Box background
    doc.setFillColor(246, 245, 242); // #F6F5F2
    doc.roundedRect(x, currentY, boxWidth, boxHeight, 2, 2, 'F');

    // Number
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.text(m.value, x + 4, currentY + 7);

    // Label
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 100, 100);
    doc.text(m.label, x + 4, currentY + 12);
  });

  currentY += boxHeight + 10;

  // Section 2: Publicaciones Efectivas por Canal
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('2. Publicaciones Efectivas por Canal', margin, currentY);
  currentY += 5;

  if (data.publications.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(130, 130, 130);
    doc.text('Sin registros de publicaciones efectivas en este periodo.', margin, currentY);
    currentY += 8;
  } else {
    // Table Header
    doc.setFillColor(240, 240, 240);
    doc.rect(margin, currentY, contentWidth, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    doc.text('Título de la pieza', margin + 3, currentY + 4);
    doc.text('Canal', margin + 70, currentY + 4);
    doc.text('Fecha real', margin + 100, currentY + 4);
    doc.text('Responsable', margin + 125, currentY + 4);
    doc.text('Enlace / URL', margin + 150, currentY + 4);
    currentY += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);

    data.publications.forEach((pub) => {
      // Check page break
      if (currentY > pageHeight - 25) {
        doc.addPage();
        currentY = margin;
      }
      doc.text(pub.title.substring(0, 36), margin + 3, currentY + 4);
      doc.text(pub.channelId.toUpperCase(), margin + 70, currentY + 4);
      doc.text(formatShortDate(pub.publishedDate), margin + 100, currentY + 4);
      doc.text(pub.assigneeName.substring(0, 14), margin + 125, currentY + 4);
      doc.text(pub.url ? 'Ver enlace' : '—', margin + 150, currentY + 4);

      doc.setDrawColor(240, 240, 240);
      doc.line(margin, currentY + 6, margin + contentWidth, currentY + 6);
      currentY += 6.5;
    });

    currentY += 6;
  }

  // Section 3: Trabajo Realizado (Tareas e Hitos)
  if (currentY > pageHeight - 35) {
    doc.addPage();
    currentY = margin;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('3. Trabajo Realizado y Tareas Completadas', margin, currentY);
  currentY += 5;

  if (data.completedWork.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(130, 130, 130);
    doc.text('Sin tareas completadas durante esta semana.', margin, currentY);
    currentY += 8;
  } else {
    data.completedWork.forEach((w) => {
      if (currentY > pageHeight - 20) {
        doc.addPage();
        currentY = margin;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      doc.text(`• ${w.title}`, margin + 2, currentY + 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(120, 120, 120);
      const sub = `Responsable: ${w.assigneeName} | Fecha: ${formatShortDate(w.date)} ${w.fichaTitle ? `| Ficha: ${w.fichaTitle}` : ''}`;
      doc.text(sub, margin + 6, currentY + 8);

      currentY += 10;
    });
    currentY += 4;
  }

  // Section 4: Intervenciones de Empresa
  if (currentY > pageHeight - 35) {
    doc.addPage();
    currentY = margin;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  doc.text('4. Intervenciones de Empresa y Acciones Institucionales', margin, currentY);
  currentY += 5;

  if (data.interventions.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(130, 130, 130);
    doc.text('No se registraron intervenciones corporativas en este periodo.', margin, currentY);
    currentY += 8;
  } else {
    data.interventions.forEach((item) => {
      if (currentY > pageHeight - 25) {
        doc.addPage();
        currentY = margin;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      doc.text(`[${item.category}] ${item.title}`, margin + 2, currentY + 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);
      // Split summary into wrapped lines
      const lines = doc.splitTextToSize(item.summary, contentWidth - 8);
      doc.text(lines, margin + 4, currentY + 8);

      const offset = lines.length * 4;
      doc.setFontSize(7.5);
      doc.setTextColor(130, 130, 130);
      doc.text(`Ejecutado por: ${item.assigneeName} el ${item.date}`, margin + 4, currentY + 8 + offset);

      currentY += 12 + offset;
    });
  }

  // Add Page Numbers and Generation Timestamp to all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(140, 140, 140);
    doc.text(
      `Generado el ${data.generatedAt} · Suite Soulmar`,
      margin,
      pageHeight - 10
    );
    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 10,
      { align: 'right' }
    );
  }

  // Save with filename Soulmar_Informe_Semanal_YYYY-MM-DD.pdf
  const filename = `Soulmar_Informe_Semanal_${data.mondayStr}.pdf`;
  doc.save(filename);
}
