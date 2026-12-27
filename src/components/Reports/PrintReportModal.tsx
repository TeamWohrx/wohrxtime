import React from 'react';
import { Project, TimeEntry, User } from '../../types';
import {
  formatDateSpanish,
  formatDurationHuman,
  formatSecondsToHuman,
  minutesToDecimalHours,
} from '../../utils/timeUtils';
import { Printer, X, FileText, CheckCircle2, Target } from 'lucide-react';
import { WohrxLogo } from '../WohrxBrandLogo';
import { DEPARTMENT_AREAS } from '../../utils/areaStyles';

interface PrintReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: TimeEntry[];
  projects: Project[];
  currentUser: User;
  targetUser?: User | null;
  filterArea?: string;
  dateRangeLabel: string;
  dateRangeDates?: string;
}

function getEntrySeconds(e: TimeEntry): number {
  if (e.durationSeconds !== undefined && e.durationSeconds > 0) {
    return e.durationSeconds;
  }
  return Math.round(e.durationMinutes * 60);
}

export const PrintReportModal: React.FC<PrintReportModalProps> = ({
  isOpen,
  onClose,
  entries,
  projects,
  currentUser,
  targetUser = null,
  filterArea = 'all',
  dateRangeLabel,
  dateRangeDates,
}) => {
  if (!isOpen) return null;

  const projectById = new Map(projects.map((p) => [p.id, p]));
  const projectByName = new Map(projects.map((p) => [p.name.toLowerCase(), p]));

  const isIndividualReport = Boolean(targetUser);
  const subjectUser = targetUser || currentUser;

  // Exact Totals
  const totalSeconds = entries.reduce((acc, e) => acc + getEntrySeconds(e), 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const totalHours = minutesToDecimalHours(totalSeconds / 60);

  // Daily breakdown for compliance (Meta 2h / día)
  const dailyMap = new Map<string, number>();
  entries.forEach((e) => {
    dailyMap.set(e.date, (dailyMap.get(e.date) || 0) + getEntrySeconds(e));
  });
  const activeDaysCount = dailyMap.size;
  const daysMeetingDailyGoal = Array.from(dailyMap.values()).filter(
    (sec) => sec >= 2 * 3600
  ).length;

  // Group by project (matching ID, Name, or dynamic project bucket)
  const projectGroupMap = new Map<
    string,
    { id: string; name: string; area: string; color: string; entriesCount: number; seconds: number }
  >();

  entries.forEach((e) => {
    const matched =
      projectById.get(e.projectId) ||
      projectByName.get((e.projectName || '').toLowerCase());
    const key = matched ? matched.id : (e.projectName || 'General').toLowerCase();
    const existing = projectGroupMap.get(key);
    const sec = getEntrySeconds(e);

    if (existing) {
      existing.entriesCount += 1;
      existing.seconds += sec;
    } else {
      projectGroupMap.set(key, {
        id: matched?.id || key,
        name: matched?.name || e.projectName || 'General',
        area: matched?.area || e.userArea,
        color: matched?.color || '#003F9B',
        entriesCount: 1,
        seconds: sec,
      });
    }
  });

  const projectBreakdown = Array.from(projectGroupMap.values())
    .map((item) => ({
      ...item,
      hours: minutesToDecimalHours(item.seconds / 60),
    }))
    .sort((a, b) => b.seconds - a.seconds);

  // Group by Area
  const areaBreakdown = DEPARTMENT_AREAS
    .map((areaName) => {
      const areaEntries = entries.filter((e) => e.userArea === areaName);
      const sec = areaEntries.reduce((acc, e) => acc + getEntrySeconds(e), 0);
      return {
        area: areaName,
        seconds: sec,
        hours: minutesToDecimalHours(sec / 60),
        count: areaEntries.length,
      };
    })
    .filter((a) => a.seconds > 0);

  // Collaborator breakdown (used in team/area reports)
  const collaboratorMap = new Map<
    string,
    { name: string; area: string; seconds: number; count: number; days: Set<string> }
  >();
  entries.forEach((e) => {
    const key = e.userName.toLowerCase().trim();
    const existing = collaboratorMap.get(key);
    const sec = getEntrySeconds(e);
    if (existing) {
      existing.seconds += sec;
      existing.count += 1;
      existing.days.add(e.date);
    } else {
      collaboratorMap.set(key, {
        name: e.userName,
        area: e.userArea,
        seconds: sec,
        count: 1,
        days: new Set([e.date]),
      });
    }
  });
  const collaboratorSummary = Array.from(collaboratorMap.values()).sort(
    (a, b) => b.seconds - a.seconds
  );

  // Sort itemized entries chronologically ascending (or by date then startTime)
  const sortedEntries = [...entries].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return (a.startTime || '').localeCompare(b.startTime || '');
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 print:p-0 print:bg-white print:static">
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto print:max-h-none print:shadow-none print:border-none print:w-full print:rounded-none">
        {/* Modal Controls Bar (hidden during printing) */}
        <div className="no-print flex items-center justify-between p-4 border-b border-slate-200 dark:border-[#8F9193]/25 bg-slate-50 dark:bg-[#1B1A20] sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#003F9B] dark:text-[#A8C7FA]" />
            <div>
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-[#FFFAF8]">
                {isIndividualReport
                  ? `Reporte Individual: ${subjectUser.name}`
                  : filterArea !== 'all'
                  ? `Reporte de Área: ${filterArea}`
                  : 'Vista Previa de Informe de Horas y Productividad'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#A9ABAE]">
                Período: {dateRangeLabel} {dateRangeDates ? `(${dateRangeDates})` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg transition-all cursor-pointer shadow-sm active:scale-[0.98]"
            >
              <Printer className="w-4 h-4" />
              Imprimir o Guardar como PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-700 dark:text-[#A9ABAE] dark:hover:text-[#FFFAF8] rounded-lg hover:bg-slate-100 dark:hover:bg-[#222128] transition-colors cursor-pointer"
              aria-label="Cerrar modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Paper Canvas (warm white Wohrx stationery with #141313 text) */}
        <div className="bg-[#FFFAF8] p-8 sm:p-12 text-[#141313] print:bg-white print:text-[#141313] print:p-0">
          {/* Brand Gradient Accent Strip */}
          <div className="h-1 w-full bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282] rounded-full mb-6" />

          {/* Header */}
          <div className="flex justify-between items-start border-b border-[#8F9193]/40 pb-6 mb-6">
            <div>
              <div className="mb-2.5">
                <WohrxLogo size="lg" variant="blue" showSubtitle />
              </div>
              <p className="text-xs text-[#5C5E60] font-medium">
                Wohrx Group | Buenos Aires, Argentina · Documento Oficial 2026
              </p>
              <p className="text-xs text-[#8F9193] mt-0.5 tabular-nums">
                Reporte de Horas y Control de Gestión Interna · ID: WX-HORAS-{Date.now().toString().slice(-6)}
              </p>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-2 mb-1.5">
                <span className="w-1.5 h-3.5 rounded-[2px] bg-[#FF3282]" aria-hidden="true" />
                <span className="text-xs font-bold text-[#003F9B] uppercase tracking-[0.12em]">
                  {isIndividualReport
                    ? 'Reporte Individual'
                    : filterArea !== 'all'
                    ? `Área ${filterArea}`
                    : 'Reporte de Equipo'}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#141313]">
                Período: {dateRangeLabel}
              </p>
              {dateRangeDates && (
                <p className="text-xs font-mono tabular-nums text-[#5C5E60]">{dateRangeDates}</p>
              )}
              <p className="text-xs text-[#8F9193] mt-0.5">
                Emisión: {new Date().toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>

          {/* User / Subject Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-5 bg-[#F5F7FB] border border-[#8F9193]/25 rounded-lg mb-8">
            <div>
              <span className="text-[11px] font-semibold text-[#8F9193] uppercase tracking-[0.1em] block mb-1">
                {isIndividualReport ? 'Colaborador Evaluado' : 'Alcance del Reporte'}
              </span>
              {isIndividualReport ? (
                <>
                  <p className="text-lg font-bold text-[#141313]">{subjectUser.name}</p>
                  <p className="text-xs text-[#003F9B] font-semibold mt-0.5">
                    Área: {subjectUser.area}
                  </p>
                  <p className="text-[11px] text-[#5C5E60] font-mono mt-0.5">
                    {subjectUser.email}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-bold text-[#141313]">
                    {filterArea !== 'all' ? `Área ${filterArea}` : 'Todo el Equipo Wohrx'}
                  </p>
                  <p className="text-xs text-[#003F9B] font-semibold mt-0.5">
                    {collaboratorSummary.length}{' '}
                    {collaboratorSummary.length === 1
                      ? 'colaborador con actividad'
                      : 'colaboradores con actividad'}
                  </p>
                </>
              )}
            </div>
            <div className="sm:text-right">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Estado del Control
              </span>
              <div className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Registros de Tiempo Auditados
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Supervisión: Mario Tabares (Administrador)
              </p>
              {isIndividualReport && currentUser.id !== subjectUser.id && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Emitido desde sesión de: {currentUser.name}
                </p>
              )}
            </div>
          </div>

          {/* KPI Summary Boxes */}
          <div className={`grid grid-cols-2 ${isIndividualReport ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-4 mb-8`}>
            <div className="p-4 border border-slate-200 rounded-lg bg-white">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Total Tiempo Dedicado
              </p>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                {formatSecondsToHuman(totalSeconds)}
              </p>
              <p className="text-[11px] text-slate-500 font-mono">
                ({totalHours}h decimales)
              </p>
            </div>

            {isIndividualReport && (
              <div className="p-4 border border-slate-200 rounded-lg bg-white">
                <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                  <Target className="w-3.5 h-3.5 text-[#003F9B]" />
                  Meta diaria (≥ 2 h)
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 mt-1">
                  {daysMeetingDailyGoal} / {activeDaysCount}
                </p>
                <p className="text-[11px] text-slate-500">
                  {daysMeetingDailyGoal === 1 ? 'día con meta cumplida' : 'días con meta cumplida'}
                </p>
              </div>
            )}

            <div className="p-4 border border-slate-200 rounded-lg bg-white">
              <p className="text-[11px] font-semibold text-slate-500">
                Bloques de trabajo
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#003F9B] mt-1">
                {entries.length}
              </p>
              <p className="text-[11px] text-slate-500">
                en {activeDaysCount} {activeDaysCount === 1 ? 'día' : 'días'}
              </p>
            </div>

            <div className="p-4 border border-slate-200 rounded-lg bg-white">
              <p className="text-[11px] font-semibold text-slate-500">
                Proyectos activos
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#5E47DF] mt-1">
                {projectBreakdown.length}
              </p>
              <p className="text-[11px] text-slate-500">
                con registros en el período
              </p>
            </div>
          </div>

          {/* Collaborator Summary Table (only when viewing team/multiple users) */}
          {!isIndividualReport && collaboratorSummary.length > 0 && (
            <div className="mb-8">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-3 border-b border-slate-200 pb-2">
                Resumen por Colaborador
              </h4>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                    <th className="py-2 px-3 font-semibold">Colaborador</th>
                    <th className="py-2 px-3 font-semibold">Área</th>
                    <th className="py-2 px-3 font-semibold text-center">Días</th>
                    <th className="py-2 px-3 font-semibold text-center">Tareas</th>
                    <th className="py-2 px-3 font-semibold text-right">Tiempo Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {collaboratorSummary.map((col) => {
                    const colHours = minutesToDecimalHours(col.seconds / 60);
                    return (
                      <tr key={col.name}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{col.name}</td>
                        <td className="py-2 px-3 text-slate-600">{col.area}</td>
                        <td className="py-2 px-3 text-center font-mono">{col.days.size}</td>
                        <td className="py-2 px-3 text-center font-mono">{col.count}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#003F9B]">
                          {formatSecondsToHuman(col.seconds)}{' '}
                          <span className="text-slate-400 font-normal text-[11px]">
                            ({colHours}h)
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Area Summary Breakdown (shown for multi-area reports) */}
          {!isIndividualReport && areaBreakdown.length > 0 && (
            <div className="mb-6">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-3 border-b border-slate-200 pb-2">
                Horas Acumuladas por Área
              </h4>
              <div
                className={`grid grid-cols-2 ${
                  areaBreakdown.length > 4 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'
                } gap-3`}
              >
                {areaBreakdown.map((item) => (
                  <div key={item.area} className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                    <p className="text-xs text-slate-500 uppercase font-semibold">{item.area}</p>
                    <p className="text-lg font-bold font-mono text-slate-900 mt-1">
                      {formatSecondsToHuman(item.seconds)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.hours}h · {item.count} tareas
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Project Summary Breakdown */}
          {projectBreakdown.length > 0 && (
            <div className="mb-8">
              <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-3 border-b border-slate-200 pb-2">
                Horas por Proyecto / Iniciativa
              </h4>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                    <th className="py-2 px-3 font-semibold">Proyecto</th>
                    <th className="py-2 px-3 font-semibold">Área</th>
                    <th className="py-2 px-3 font-semibold text-center">Registros</th>
                    <th className="py-2 px-3 font-semibold text-right">Tiempo Dedicado</th>
                    <th className="py-2 px-3 font-semibold text-right">% del Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {projectBreakdown.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-900 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{item.area}</td>
                      <td className="py-2.5 px-3 text-center font-mono">{item.entriesCount}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium">
                        {formatSecondsToHuman(item.seconds)}{' '}
                        <span className="text-slate-400 font-normal text-[11px]">({item.hours}h)</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                        {totalSeconds > 0 ? Math.round((item.seconds / totalSeconds) * 100) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Itemized Entries Log */}
          <div className="mb-10">
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-3 border-b border-slate-200 pb-2">
              Registro Detallado de Actividades
            </h4>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                  <th className="py-2 px-3 font-semibold">Fecha</th>
                  <th className="py-2 px-3 font-semibold">Colaborador</th>
                  <th className="py-2 px-3 font-semibold">Área</th>
                  <th className="py-2 px-3 font-semibold">Proyecto</th>
                  <th className="py-2 px-3 font-semibold">Descripción del Trabajo</th>
                  <th className="py-2 px-3 font-semibold text-right">Tiempo Dedicado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No se encontraron actividades registradas en este período.
                    </td>
                  </tr>
                ) : (
                  sortedEntries.map((entry) => {
                    const proj =
                      projectById.get(entry.projectId) ||
                      projectByName.get((entry.projectName || '').toLowerCase());
                    const sec = getEntrySeconds(entry);
                    const hours = minutesToDecimalHours(entry.durationMinutes);
                    return (
                      <tr key={entry.id} className="print-break-inside-avoid">
                        <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {formatDateSpanish(entry.date)}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                          {entry.userName}
                        </td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {entry.userArea}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                          {proj ? proj.name : entry.projectName || 'General'}
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-xs">
                          {entry.description || '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-medium">
                          <div>
                            {formatDurationHuman(entry.durationMinutes, {
                              seconds: sec,
                              showSeconds: sec % 60 > 0,
                            })}
                          </div>
                          <div className="text-[10px] text-slate-400 font-normal">({hours}h)</div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 font-bold bg-slate-50">
                  <td colSpan={5} className="py-3 px-3 text-right">
                    Total de tiempo acumulado:
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-sm text-[#003F9B] font-bold">
                    <div>{formatSecondsToHuman(totalSeconds)}</div>
                    <div className="text-xs text-slate-500 font-normal">
                      ({totalHours} h · {totalMinutes} min)
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Signatures & Approvals Section */}
          <div className="pt-8 border-t border-slate-200 grid grid-cols-2 gap-12 print-break-inside-avoid">
            <div>
              <div className="h-14 border-b border-dashed border-slate-300 flex items-end pb-1">
                <span className="text-xs font-mono text-slate-400 italic">
                  {isIndividualReport
                    ? 'Firma del Colaborador'
                    : 'Responsable de Emisión'}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900 mt-2">{subjectUser.name}</p>
              <p className="text-[11px] text-slate-500">
                Área: {subjectUser.area} · Fecha: {new Date().toLocaleDateString('es-AR')}
              </p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-300 flex items-end pb-1">
                <span className="text-xs font-mono text-slate-400 italic">
                  Mario Tabares — Administrador general
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900 mt-2">
                Firma de conformidad y aprobación
              </p>
              <p className="text-[11px] text-slate-500">
                Planilla auditada y registrada en el sistema.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
