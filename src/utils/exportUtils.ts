import { Project, TimeEntry } from '../types';
import { formatDurationHuman, formatSecondsToHuman, minutesToDecimalHours } from './timeUtils';

function sanitizeFilenamePart(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function getEntrySeconds(entry: TimeEntry): number {
  if (entry.durationSeconds !== undefined && entry.durationSeconds > 0) {
    return entry.durationSeconds;
  }
  return Math.round(entry.durationMinutes * 60);
}

export function exportEntriesToCSV(
  entries: TimeEntry[],
  projects: Project[],
  filename?: string,
  subjectLabel?: string
) {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const projectByName = new Map(projects.map((p) => [p.name.toLowerCase(), p]));

  const resolvedFilename =
    filename ||
    `wohrxtime_${subjectLabel ? sanitizeFilenamePart(subjectLabel) : 'equipo'}_${new Date().toISOString().slice(0, 10)}.csv`;

  // CSV Headers (Sin facturación, enfocado en productividad)
  const headers = [
    'ID',
    'Fecha',
    'Colaborador',
    'Área',
    'Proyecto',
    'Descripción de la tarea',
    'Hora de inicio',
    'Hora de fin',
    'Tiempo (h y min)',
    'Minutos totales',
    'Horas decimales',
  ];

  const escapeCell = (val: string | number | undefined | null): string => {
    if (val === undefined || val === null) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = entries.map((entry) => {
    const proj =
      projectMap.get(entry.projectId) ||
      projectByName.get((entry.projectName || '').toLowerCase());
    const sec = getEntrySeconds(entry);
    const hours = minutesToDecimalHours(entry.durationMinutes);
    const formattedDuration = formatDurationHuman(entry.durationMinutes, {
      seconds: sec,
      showSeconds: sec % 60 > 0,
    });

    return [
      escapeCell(entry.id),
      escapeCell(entry.date),
      escapeCell(entry.userName),
      escapeCell(entry.userArea),
      escapeCell(proj ? proj.name : entry.projectName || 'Sin proyecto'),
      escapeCell(entry.description || '-'),
      escapeCell(entry.startTime || '-'),
      escapeCell(entry.endTime || '-'),
      escapeCell(formattedDuration),
      escapeCell(entry.durationMinutes),
      escapeCell(hours),
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', resolvedFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportEntriesToExcel(
  entries: TimeEntry[],
  projects: Project[],
  reportTitle = 'Planilla de Control Horario y Productividad',
  subjectLabel?: string
) {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const projectByName = new Map(projects.map((p) => [p.name.toLowerCase(), p]));

  let totalSec = 0;

  const rowsHtml = entries
    .map((entry) => {
      const proj =
        projectMap.get(entry.projectId) ||
        projectByName.get((entry.projectName || '').toLowerCase());
      const sec = getEntrySeconds(entry);
      const hours = minutesToDecimalHours(entry.durationMinutes);
      totalSec += sec;

      const formattedDuration = formatDurationHuman(entry.durationMinutes, {
        seconds: sec,
        showSeconds: sec % 60 > 0,
      });

      return `
      <tr>
        <td style="padding: 6px; border: 1px solid #d1d5db;">${entry.date}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db; font-weight: bold;">${entry.userName}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db; text-align: center;">${entry.userArea}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db;">${proj ? proj.name : entry.projectName || 'General'}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db;">${entry.description || '-'}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db; text-align: center;">${entry.startTime || '-'}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db; text-align: center;">${entry.endTime || '-'}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db; text-align: right; font-weight: bold;">${formattedDuration}</td>
        <td style="padding: 6px; border: 1px solid #d1d5db; text-align: right; color: #475569;">${hours.toFixed(2)} h</td>
      </tr>`;
    })
    .join('');

  const totalHours = minutesToDecimalHours(totalSec / 60);
  const totalFormatted = formatSecondsToHuman(totalSec);
  const fileSuffix = subjectLabel ? sanitizeFilenamePart(subjectLabel) : 'productividad';

  const excelTemplate = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
      <title>${reportTitle}</title>
      <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; color: #141313; }
        table { border-collapse: collapse; width: 100%; }
        th { background-color: #003F9B; color: #ffffff; padding: 10px; font-weight: bold; border: 1px solid #002D70; }
        .summary-header { background-color: #f8fafc; font-weight: bold; }
        .total-row { background-color: #e2e8f0; font-weight: bold; }
      </style>
    </head>
    <body>
      <h2 style="color: #003F9B;">${reportTitle}</h2>
      ${subjectLabel ? `<p><strong>Colaborador / Alcance:</strong> ${subjectLabel}</p>` : ''}
      <p>Generado el: ${new Date().toLocaleString('es-AR')}</p>
      <table style="margin-bottom: 20px;">
        <tr class="summary-header">
          <td style="padding: 8px; border: 1px solid #cbd5e1;">Total de tiempo trabajado:</td>
          <td style="padding: 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #003F9B;">${totalFormatted} (${totalHours.toFixed(2)} h)</td>
          <td style="padding: 8px; border: 1px solid #cbd5e1;">Total de registros:</td>
          <td style="padding: 8px; border: 1px solid #cbd5e1;">${entries.length}</td>
        </tr>
      </table>
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Colaborador</th>
            <th>Área</th>
            <th>Proyecto</th>
            <th>Descripción de la tarea</th>
            <th>Inicio</th>
            <th>Fin</th>
            <th>Tiempo (h y min)</th>
            <th>Horas decimales</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="total-row">
            <td colspan="7" style="padding: 10px; text-align: right; border: 1px solid #94a3b8;">Total de tiempo acumulado:</td>
            <td style="padding: 10px; text-align: right; border: 1px solid #94a3b8; font-weight: bold; color: #003F9B;">${totalFormatted}</td>
            <td style="padding: 10px; text-align: right; border: 1px solid #94a3b8; color: #003F9B;">${totalHours.toFixed(2)} h</td>
          </tr>
        </tbody>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob([excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `wohrxtime_${fileSuffix}_${new Date().toISOString().slice(0, 10)}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
