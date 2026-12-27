import React, { useState } from 'react';
import { DateFilterPreset, DepartmentArea, Project, TimeEntry, User } from '../../types';
import {
  exportEntriesToCSV,
  exportEntriesToExcel,
} from '../../utils/exportUtils';
import {
  formatDateSpanish,
  formatDurationHuman,
  formatSecondsToHuman,
  getPresetDateRange,
  minutesToDecimalHours,
} from '../../utils/timeUtils';
import { DEPARTMENT_AREAS, getAreaStyle, getInitials } from '../../utils/areaStyles';
import { PrintReportModal } from './PrintReportModal';
import {
  BarChart3,
  PieChart,
  FileSpreadsheet,
  FileText,
  Download,
  Search,
  Clock,
  Briefcase,
  Users,
  Activity,
  Target,
  X,
  RotateCcw,
} from 'lucide-react';

interface ReportsViewProps {
  entries: TimeEntry[];
  projects: Project[];
  currentUser: User;
  allUsers: User[];
}

function getEntrySeconds(entry: TimeEntry): number {
  if (entry.durationSeconds !== undefined && entry.durationSeconds > 0) {
    return entry.durationSeconds;
  }
  return Math.round(entry.durationMinutes * 60);
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  entries,
  projects,
  currentUser,
  allUsers,
}) => {
  // Preset filter
  const [preset, setPreset] = useState<DateFilterPreset>('this_week');
  const [customStart, setCustomStart] = useState(() => {
    const range = getPresetDateRange('this_week');
    return range.start;
  });
  const [customEnd, setCustomEnd] = useState(() => {
    const range = getPresetDateRange('this_week');
    return range.end;
  });

  // Secondary filters
  const [filterProjectId, setFilterProjectId] = useState<string>('all');
  const [filterArea, setFilterArea] = useState<string>('all');
  const [filterUserId, setFilterUserId] = useState<string>('all');
  const [tableSearch, setTableSearch] = useState('');

  // Print modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Active hover tooltip for charts
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  // Selected target collaborator (null when viewing team / multiple users)
  const selectedUser = React.useMemo(
    () => (filterUserId !== 'all' ? allUsers.find((u) => u.id === filterUserId) || null : null),
    [filterUserId, allUsers]
  );

  const subjectLabel = selectedUser
    ? selectedUser.name
    : filterArea !== 'all'
    ? `Área ${filterArea}`
    : undefined;

  const resetAllFilters = () => {
    setPreset('all');
    setFilterArea('all');
    setFilterUserId('all');
    setFilterProjectId('all');
    setTableSearch('');
  };

  // Active date range
  const activeDateRange = React.useMemo(() => {
    if (preset === 'custom') {
      return { start: customStart, end: customEnd };
    }
    return getPresetDateRange(preset);
  }, [preset, customStart, customEnd]);

  // Filter entries
  const filteredEntries = React.useMemo(() => {
    const selectedProj =
      filterProjectId !== 'all' ? projects.find((p) => p.id === filterProjectId) : undefined;

    return entries.filter((e) => {
      // Date filter
      if (preset !== 'all') {
        if (e.date < activeDateRange.start || e.date > activeDateRange.end) return false;
      }
      // Project (match by id or project name)
      if (filterProjectId !== 'all') {
        const matchesId = e.projectId === filterProjectId;
        const matchesName =
          selectedProj &&
          e.projectName &&
          e.projectName.toLowerCase().trim() === selectedProj.name.toLowerCase().trim();
        if (!matchesId && !matchesName) return false;
      }
      // Area
      if (filterArea !== 'all' && e.userArea !== filterArea) return false;
      // User (match by id or normalized name)
      if (filterUserId !== 'all') {
        const targetUser = allUsers.find((u) => u.id === filterUserId);
        const matchesId = e.userId === filterUserId;
        const matchesName =
          targetUser &&
          e.userName &&
          e.userName.toLowerCase().trim() === targetUser.name.toLowerCase().trim();
        if (!matchesId && !matchesName) return false;
      }

      // Table search
      if (tableSearch) {
        const query = tableSearch.toLowerCase();
        const matchesDesc = e.description.toLowerCase().includes(query);
        const matchesUser = e.userName.toLowerCase().includes(query);
        const matchesProj = (e.projectName || '').toLowerCase().includes(query);
        if (!matchesDesc && !matchesUser && !matchesProj) return false;
      }

      return true;
    });
  }, [
    entries,
    projects,
    allUsers,
    preset,
    activeDateRange,
    filterProjectId,
    filterArea,
    filterUserId,
    tableSearch,
  ]);

  // Sort table entries newest first
  const sortedEntries = React.useMemo(() => {
    return [...filteredEntries].sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (b.startTime || '').localeCompare(a.startTime || '');
    });
  }, [filteredEntries]);

  // Aggregate Metrics using exact seconds
  const totalSeconds = React.useMemo(
    () => filteredEntries.reduce((acc, e) => acc + getEntrySeconds(e), 0),
    [filteredEntries]
  );
  const totalHours = minutesToDecimalHours(totalSeconds / 60);

  // Group by Day for Bar Chart & compliance
  const dailyStats = React.useMemo(() => {
    const datesMap: Record<string, { dateStr: string; seconds: number; hours: number; count: number }> = {};

    filteredEntries.forEach((entry) => {
      if (!datesMap[entry.date]) {
        datesMap[entry.date] = { dateStr: entry.date, seconds: 0, hours: 0, count: 0 };
      }
      datesMap[entry.date].seconds += getEntrySeconds(entry);
      datesMap[entry.date].hours = minutesToDecimalHours(datesMap[entry.date].seconds / 60);
      datesMap[entry.date].count += 1;
    });

    return Object.values(datesMap).sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [filteredEntries]);

  const uniqueDatesCount = dailyStats.length;
  const averageHoursPerDay = uniqueDatesCount > 0 ? (totalHours / uniqueDatesCount).toFixed(1) : '0';
  const daysMeetingDailyGoal = dailyStats.filter((d) => d.seconds >= 2 * 3600).length;

  // Active members count (normalized by userName/userId)
  const activeMembersCount = React.useMemo(() => {
    const uniqueKeys = new Set(
      filteredEntries.map((e) => e.userId || e.userName.toLowerCase().trim())
    );
    return uniqueKeys.size;
  }, [filteredEntries]);

  // Group by project for donut & breakdown (includes dynamic fallback buckets)
  const projectStats = React.useMemo(() => {
    const projectById = new Map(projects.map((p) => [p.id, p]));
    const projectByName = new Map(projects.map((p) => [p.name.toLowerCase().trim(), p]));
    const buckets = new Map<
      string,
      { project: Project; seconds: number; count: number }
    >();

    filteredEntries.forEach((e) => {
      const matched =
        projectById.get(e.projectId) ||
        projectByName.get((e.projectName || '').toLowerCase().trim());
      const key = matched ? matched.id : `custom-${(e.projectName || 'General').toLowerCase().trim()}`;
      const sec = getEntrySeconds(e);
      const existing = buckets.get(key);

      if (existing) {
        existing.seconds += sec;
        existing.count += 1;
      } else {
        const fallbackProject: Project = matched || {
          id: key,
          name: e.projectName || 'General',
          area: e.userArea,
          color: '#003F9B',
          budgetHours: 0,
          status: 'active',
        };
        buckets.set(key, {
          project: fallbackProject,
          seconds: sec,
          count: 1,
        });
      }
    });

    return Array.from(buckets.values())
      .map((item) => {
        const hours = minutesToDecimalHours(item.seconds / 60);
        const percentage = totalSeconds > 0 ? Math.round((item.seconds / totalSeconds) * 100) : 0;
        return {
          project: item.project,
          seconds: item.seconds,
          hours,
          percentage,
          count: item.count,
        };
      })
      .filter((item) => item.seconds > 0)
      .sort((a, b) => b.seconds - a.seconds);
  }, [projects, filteredEntries, totalSeconds]);

  // Group by Area
  const areaStats = React.useMemo(() => {
    return DEPARTMENT_AREAS
      .map((areaName) => {
        const areaEntries = filteredEntries.filter((e) => e.userArea === areaName);
        const sec = areaEntries.reduce((acc, e) => acc + getEntrySeconds(e), 0);
        const hrs = minutesToDecimalHours(sec / 60);
        const pct = totalSeconds > 0 ? Math.round((sec / totalSeconds) * 100) : 0;
        return {
          area: areaName,
          seconds: sec,
          hours: hrs,
          percentage: pct,
          count: areaEntries.length,
        };
      })
      .filter((a) => a.seconds > 0);
  }, [filteredEntries, totalSeconds]);

  // Max daily hours for bar chart scaling (proportional around 2h daily goal)
  const maxDayHours = Math.max(4, ...dailyStats.map((d) => d.hours));

  // Date range label for exports and prints
  const dateRangeLabel =
    preset === 'this_week'
      ? 'Esta semana'
      : preset === 'last_week'
      ? 'Semana pasada'
      : preset === 'this_month'
      ? 'Este mes'
      : preset === 'last_month'
      ? 'Último mes'
      : preset === 'all'
      ? 'Historial Completo'
      : `${customStart} a ${customEnd}`;

  const dateRangeDates =
    preset === 'all' ? undefined : `${activeDateRange.start} al ${activeDateRange.end}`;

  // Donut SVG parameters
  const donutRadius = 70;
  const donutStrokeWidth = 20;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let accumulatedAngle = 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Header & Export Toolbar — Wohrx V6 editorial header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#8F9193]/25 dark:border-[#8F9193]/22">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="wohrx-heading-mark" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-[#003F9B] dark:text-[#FFFAF8]">
              Informes de productividad y horas
            </h1>
          </div>
          <p className="text-sm text-[#5C5E60] dark:text-[#A9ABAE] mt-1 pl-4">
            Análisis de la distribución horaria por áreas, proyectos y colaboradores.
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportEntriesToCSV(sortedEntries, projects, undefined, subjectLabel)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/25 rounded-lg hover:bg-[#F5F7FB] dark:hover:bg-[#222128] hover:border-[#003F9B]/35 dark:hover:border-[#5E47DF]/55 transition-colors cursor-pointer"
            title="Descargar archivo CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#5C5E60] dark:text-[#A9ABAE]" />
            <span>Exportar CSV</span>
          </button>

          <button
            onClick={() =>
              exportEntriesToExcel(
                sortedEntries,
                projects,
                subjectLabel
                  ? `Reporte ${subjectLabel} (${dateRangeLabel})`
                  : `Reporte Productividad (${dateRangeLabel})`,
                subjectLabel
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/25 rounded-lg hover:bg-[#F5F7FB] dark:hover:bg-[#222128] hover:border-[#003F9B]/35 dark:hover:border-[#5E47DF]/55 transition-colors cursor-pointer"
            title="Descargar archivo Excel .xls"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#003F9B] dark:text-[#A8C7FA]" />
            <span>Exportar Excel (.xls)</span>
          </button>

          <button
            onClick={() => setIsPrintModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#FFFAF8] bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E47DF]/45 rounded-lg shadow-sm transition-colors cursor-pointer"
            title="Generar reporte imprimible o guardar como PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {selectedUser
                ? `PDF Individual: ${selectedUser.name.split(' ')[0]}`
                : 'Generar PDF / Imprimir'}
            </span>
          </button>
        </div>
      </div>

      {/* Filter Controls Panel */}
      <div className="bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/22 rounded-xl p-4 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] space-y-3">
        {/* Date presets row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#5C5E60] dark:text-[#A9ABAE] mr-2">
              Período:
            </span>
            {(
              [
                ['this_week', 'Esta semana'],
                ['last_week', 'Semana pasada'],
                ['this_month', 'Este mes'],
                ['last_month', 'Último mes'],
                ['all', 'Todo el tiempo'],
                ['custom', 'Personalizado'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  setPreset(key);
                  if (key !== 'custom' && key !== 'all') {
                    const r = getPresetDateRange(key);
                    setCustomStart(r.start);
                    setCustomEnd(r.end);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  preset === key
                    ? 'bg-[#003F9B]/12 dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] border border-[#003F9B]/30 dark:border-[#003F9B]/70 font-semibold'
                    : 'bg-[#F5F7FB] dark:bg-[#141313]/75 text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] border border-transparent dark:hover:border-[#8F9193]/25'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono tabular-nums text-[#5C5E60] dark:text-[#D1D3D5] bg-[#F5F7FB] dark:bg-[#141313]/80 px-2.5 py-1 rounded-md border border-[#8F9193]/20 dark:border-[#8F9193]/22">
            {preset === 'all'
              ? 'Historial Completo'
              : `Fechas: ${activeDateRange.start} al ${activeDateRange.end}`}
          </div>
        </div>

        {/* Custom date range inputs */}
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
            <span className="text-slate-500 dark:text-[#A9ABAE] font-medium">Desde:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/85 text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
            />
            <span className="text-slate-500 dark:text-[#A9ABAE] font-medium">Hasta:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/85 text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
            />
          </div>
        )}

        {/* Secondary filters dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E3E8F2] dark:border-[#8F9193]/20 text-xs">
          <div>
            <label className="block text-slate-500 dark:text-[#A9ABAE] mb-1 font-medium">
              Filtrar por Área
            </label>
            <select
              value={filterArea}
              onChange={(e) => setFilterArea(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/85 text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
            >
              <option value="all">Todas las áreas</option>
              {DEPARTMENT_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 dark:text-[#A9ABAE] mb-1 font-medium">
              Colaborador ({allUsers.length})
            </label>
            <select
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/85 text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
            >
              <option value="all">Todo el equipo</option>
              {allUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.area})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 dark:text-[#A9ABAE] mb-1 font-medium">
              Proyecto
            </label>
            <select
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/85 text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
            >
              <option value="all">Todos los proyectos</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.area})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Individual Report Context Banner */}
      {selectedUser && (
        <div className="bg-[#003F9B]/6 dark:bg-[#003F9B]/24 border border-[#003F9B]/25 dark:border-[#003F9B]/55 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full border font-bold text-sm flex items-center justify-center shrink-0 ${
                getAreaStyle(selectedUser.area).avatarClass
              }`}
            >
              {selectedUser.avatar || getInitials(selectedUser.name)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#003F9B] text-white">
                  Reporte Individual
                </span>
                <h2 className="text-sm sm:text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
                  {selectedUser.name}
                </h2>
                <span className={`text-xs font-semibold ${getAreaStyle(selectedUser.area).labelClass}`}>
                  ({selectedUser.area})
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#D1D3D5] mt-0.5">
                Acumulado:{' '}
                <strong className="font-mono tabular-nums">{formatSecondsToHuman(totalSeconds)}</strong> · Meta
                diaria (≥ 2h):{' '}
                <strong className="font-mono tabular-nums">
                  {daysMeetingDailyGoal} / {uniqueDatesCount}
                </strong>{' '}
                días · {filteredEntries.length} bloques en {dateRangeLabel.toLowerCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setFilterUserId('all')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-lg hover:bg-[#F8FAFD] dark:hover:bg-[#222128] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Ver equipo
            </button>
            <button
              onClick={() => setIsPrintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Descargar PDF de {selectedUser.name.split(' ')[0]}
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards Grid (Zero billing, pure time & productivity) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#A9ABAE] mb-2">
            <span className="text-xs font-semibold">Horas totales</span>
            <div className="w-8 h-8 rounded-lg bg-[#003F9B]/10 dark:bg-[#003F9B]/30 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-[#003F9B] dark:text-[#A8C7FA]" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[#141313] dark:text-[#FFFAF8]">
            {formatSecondsToHuman(totalSeconds)}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1 font-mono tabular-nums">
            {totalHours} h decimales · {filteredEntries.length} bloques de trabajo
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#A9ABAE] mb-2">
            <span className="text-xs font-semibold">Promedio diario</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-[#5E47DF]/26 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-emerald-500 dark:text-[#B8A9FF]" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[#003F9B] dark:text-[#A8C7FA]">
            {averageHoursPerDay} h
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1">
            Calculado sobre {uniqueDatesCount} días con registros
          </p>
        </div>

        {selectedUser ? (
          <div className="p-5 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]">
            <div className="flex items-center justify-between text-slate-500 dark:text-[#A9ABAE] mb-2">
              <span className="text-xs font-semibold">Meta diaria (≥ 2 h)</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-[#5E47DF]/26 flex items-center justify-center shrink-0">
                <Target className="w-4 h-4 text-emerald-600 dark:text-[#B8A9FF]" />
              </div>
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums tracking-tight text-emerald-600 dark:text-[#B8A9FF]">
              {daysMeetingDailyGoal} / {uniqueDatesCount}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1">
              Días de {selectedUser.name.split(' ')[0]} con meta de 2 h cumplida
            </p>
          </div>
        ) : (
          <div className="p-5 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]">
            <div className="flex items-center justify-between text-slate-500 dark:text-[#A9ABAE] mb-2">
              <span className="text-xs font-semibold">Colaboradores activos</span>
              <div className="w-8 h-8 rounded-lg bg-[#FF3282]/10 dark:bg-[#FF3282]/22 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-[#FF3282]" />
              </div>
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[#141313] dark:text-[#FFFAF8]">
              {activeMembersCount} / {allUsers.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1">
              Integrantes de todos los departamentos
            </p>
          </div>
        )}

        <div className="p-5 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#A9ABAE] mb-2">
            <span className="text-xs font-semibold">Proyectos con avance</span>
            <div className="w-8 h-8 rounded-lg bg-[#5E47DF]/10 dark:bg-[#5E47DF]/26 flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4 text-[#5E47DF] dark:text-[#B8A9FF]" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums tracking-tight text-[#141313] dark:text-[#FFFAF8]">
            {projectStats.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1">
            De {projects.length} iniciativas activas
          </p>
        </div>
      </div>

      {/* Area Distribution Overview Cards */}
      {!selectedUser && areaStats.length > 0 && (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            areaStats.length > 4 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          } gap-4`}
        >
          {areaStats.map((item) => {
            const areaStyle = getAreaStyle(item.area);
            return (
              <div
                key={item.area}
                className="relative overflow-hidden p-4 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]"
              >
                <div className={`absolute top-0 left-0 right-0 h-1 ${areaStyle.barClass}`} />
                <div className="flex items-center justify-between mb-1 pt-0.5">
                  <span className={`text-xs font-bold uppercase tracking-wide ${areaStyle.labelClass}`}>
                    {item.area}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#A9ABAE]">
                    {item.percentage}%
                  </span>
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
                  {formatSecondsToHuman(item.seconds)}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-[#A9ABAE] mt-0.5 font-mono tabular-nums">
                  {item.hours}h · {item.count} tareas registradas
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Visual Charts: Bar Chart & Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Distribution Bar Chart (2 columns) */}
        <div className="lg:col-span-2 min-w-0 overflow-hidden bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl p-5 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#003F9B] dark:text-[#A8C7FA] shrink-0" />
                <span className="truncate">
                  {selectedUser
                    ? `Evolución diaria — ${selectedUser.name}`
                    : 'Evolución de horas trabajadas por día'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-0.5">
                {selectedUser
                  ? 'Comparativa diaria frente a la meta de 2 h por jornada'
                  : 'Carga horaria total registrada en el período'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hoveredBarIndex !== null && dailyStats[hoveredBarIndex] ? (
                <div className="text-right text-[11px] leading-tight px-2.5 py-1 rounded-lg bg-[#141313] text-[#FFFAF8] border border-[#FF3282]/45 shadow-sm tabular-nums">
                  <span className="font-semibold mr-2">
                    {formatDateSpanish(dailyStats[hoveredBarIndex].dateStr)}
                  </span>
                  <span className="font-mono font-bold text-[#FF3282]">
                    {formatSecondsToHuman(dailyStats[hoveredBarIndex].seconds)} ({dailyStats[hoveredBarIndex].hours} h)
                  </span>
                  <span className="text-[#D1D3D5] ml-2 hidden sm:inline">
                    {dailyStats[hoveredBarIndex].count}{' '}
                    {dailyStats[hoveredBarIndex].count === 1 ? 'tarea' : 'tareas'}
                    {selectedUser
                      ? dailyStats[hoveredBarIndex].seconds >= 2 * 3600
                        ? ' · Meta cumplida'
                        : ' · Bajo meta'
                      : ''}
                  </span>
                </div>
              ) : (
                selectedUser && (
                  <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-[#5E47DF]/24 text-emerald-700 dark:text-[#B8A9FF] border border-emerald-200/70 dark:border-[#5E47DF]/50 tabular-nums whitespace-nowrap">
                    Meta diaria: 2 h
                  </span>
                )
              )}
            </div>
          </div>

          {dailyStats.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center px-4">
              <div className="w-10 h-10 rounded-full bg-[#F8FAFD] dark:bg-[#141313]/80 flex items-center justify-center mb-2">
                <BarChart3 className="w-5 h-5 text-slate-400 dark:text-[#A9ABAE]" />
              </div>
              <p className="text-xs font-medium text-slate-600 dark:text-[#D1D3D5]">
                No hay registros diarios para graficar en este rango.
              </p>
              {(filterArea !== 'all' || filterUserId !== 'all' || filterProjectId !== 'all' || preset !== 'all') && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#003F9B] dark:text-[#A8C7FA] hover:text-[#FF3282] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Ver historial completo
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col flex-1 min-w-0">
              <div className="flex items-stretch gap-2 min-w-0">
                {/* Fixed Y-axis scale (does not scroll horizontally) */}
                <div className="flex flex-col justify-between h-52 pb-0 pt-0.5 pr-1 text-right text-[11px] font-mono tabular-nums text-[#8F9193] shrink-0 select-none w-10">
                  <span>{Math.ceil(maxDayHours)} h</span>
                  <span>{(Math.ceil(maxDayHours) / 2).toFixed(Math.ceil(maxDayHours) % 2 === 0 ? 0 : 1)} h</span>
                  <span>0 h</span>
                </div>

                {/* Horizontally scrollable chart area strictly contained within card */}
                <div className="flex-1 min-w-0 overflow-x-auto pb-2 [scrollbar-width:thin] [scrollbar-color:rgba(143,145,147,0.45)_transparent]">
                  <div className="flex flex-col min-w-full w-max">
                    {/* Bar plot area */}
                    <div className="relative h-52 flex items-end gap-2 sm:gap-2.5 px-2 border-b border-[#E3E8F2] dark:border-[#8F9193]/25">
                      {/* Horizontal dashed gridlines spanning full scrollable width */}
                      <div className="absolute inset-x-0 inset-y-0 flex flex-col justify-between pointer-events-none z-0">
                        <div className="border-t border-dashed border-[#E3E8F2] dark:border-[#8F9193]/20 w-full" />
                        <div className="border-t border-dashed border-[#E3E8F2] dark:border-[#8F9193]/20 w-full" />
                        <div className="w-full" />
                      </div>

                      {/* 2h Daily Goal Reference Line for Individual Reports */}
                      {selectedUser && (
                        <div
                          className="absolute inset-x-0 border-t border-dashed border-emerald-500/70 dark:border-[#FF3282]/75 pointer-events-none z-10"
                          style={{
                            bottom: `${Math.min(100, (2 / Math.ceil(maxDayHours)) * 100)}%`,
                          }}
                        />
                      )}

                      {dailyStats.map((stat, idx) => {
                        const axisMax = Math.ceil(maxDayHours);
                        const dayHeight = Math.min(100, Math.max(4, (stat.hours / axisMax) * 100));
                        const meetsGoal = stat.seconds >= 2 * 3600;
                        const isHovered = hoveredBarIndex === idx;

                        return (
                          <div
                            key={stat.dateStr}
                            className="flex-1 min-w-[44px] sm:min-w-[52px] h-full flex flex-col items-center justify-end group relative cursor-pointer z-20"
                            onMouseEnter={() => setHoveredBarIndex(idx)}
                            onMouseLeave={() => setHoveredBarIndex(null)}
                            onFocus={() => setHoveredBarIndex(idx)}
                            onBlur={() => setHoveredBarIndex(null)}
                            tabIndex={0}
                            aria-label={`${formatDateSpanish(stat.dateStr)}: ${formatSecondsToHuman(stat.seconds)}`}
                          >
                            {/* Subtle value readout right above bar */}
                            <span
                              className={`text-[10px] font-mono tabular-nums mb-1 leading-none transition-colors whitespace-nowrap ${
                                isHovered
                                  ? 'text-[#FF3282] font-bold'
                                  : 'text-[#8F9193] opacity-0 group-hover:opacity-100 sm:opacity-80'
                              }`}
                            >
                              {stat.hours} h
                            </span>

                            {/* Bar container anchored to bottom */}
                            <div className="w-full max-w-[38px] flex-1 flex items-end justify-center min-h-0">
                              <div
                                className={`w-full rounded-t-sm transition-all duration-150 ${
                                  isHovered
                                    ? 'bg-[#FF3282] shadow-sm shadow-[#FF3282]/30'
                                    : selectedUser && meetsGoal
                                    ? 'bg-emerald-600 dark:bg-[#5E47DF]'
                                    : 'bg-gradient-to-t from-[#003F9B] to-[#5E47DF]'
                                }`}
                                style={{ height: `${dayHeight}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* X-axis labels row kept aligned with bars */}
                    <div className="flex items-start gap-2 sm:gap-2.5 px-2 pt-2">
                      {dailyStats.map((stat, idx) => (
                        <span
                          key={`lbl-${stat.dateStr}`}
                          className={`flex-1 min-w-[44px] sm:min-w-[52px] text-[11px] font-mono tabular-nums text-center whitespace-nowrap transition-colors ${
                            hoveredBarIndex === idx
                              ? 'text-[#003F9B] dark:text-[#FFFAF8] font-bold'
                              : 'text-slate-500 dark:text-[#A9ABAE]'
                          }`}
                        >
                          {formatDateSpanish(stat.dateStr).slice(0, 3)} {stat.dateStr.slice(8, 10)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {dailyStats.length > 10 && (
                <p className="text-[11px] text-[#8F9193] text-right mt-2">
                  Deslizá horizontalmente para recorrer los {dailyStats.length} días registrados.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Donut Chart: Hours by Project (1 column) */}
        <div className="min-w-0 bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl p-5 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2 mb-1">
              <PieChart className="w-4 h-4 text-[#5E47DF] dark:text-[#B8A9FF] shrink-0" />
              <span>Distribución por proyecto</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mb-4">
              Porcentaje de dedicación horaria en el período
            </p>

            {projectStats.length === 0 ? (
              <div className="h-44 flex flex-col items-center justify-center text-slate-400 dark:text-[#A9ABAE] text-xs">
                Sin datos de proyecto.
              </div>
            ) : (
              <div className="space-y-4">
                {/* Donut visual with uncluttered center */}
                <div className="relative mx-auto w-[176px] h-[176px] flex justify-center items-center">
                  <svg width="176" height="176" viewBox="0 0 180 180" className="transform -rotate-90">
                    {/* Background track circle */}
                    <circle
                      cx="90"
                      cy="90"
                      r={donutRadius}
                      fill="transparent"
                      stroke="currentColor"
                      strokeWidth={donutStrokeWidth}
                      className="text-[#E3E8F2]/60 dark:text-[#8F9193]/20"
                    />
                    {/* Slices */}
                    {projectStats.map((item) => {
                      const ratio = item.seconds / (totalSeconds || 1);
                      const strokeDasharray = `${ratio * donutCircumference} ${donutCircumference}`;
                      const strokeDashoffset = -accumulatedAngle;
                      accumulatedAngle += ratio * donutCircumference;

                      return (
                        <circle
                          key={item.project.id}
                          cx="90"
                          cy="90"
                          r={donutRadius}
                          fill="transparent"
                          stroke={item.project.color}
                          strokeWidth={donutStrokeWidth}
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          className="transition-all duration-300"
                        >
                          <title>
                            {`${item.project.name}: ${formatSecondsToHuman(item.seconds)} (${item.percentage}%)`}
                          </title>
                        </circle>
                      );
                    })}
                  </svg>

                  {/* Compact center label (always fits cleanly inside ring) */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                    <span className="text-2xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8] leading-none">
                      {projectStats.length}
                    </span>
                    <span className="text-[11px] text-[#5C5E60] dark:text-[#A9ABAE] mt-1 font-medium leading-tight">
                      {projectStats.length === 1 ? 'proyecto' : 'proyectos'}
                    </span>
                  </div>
                </div>

                {/* Dedicated total loaded hours readout below donut (zero overlap) */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#F5F7FB] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/22">
                  <span className="text-xs font-medium text-[#5C5E60] dark:text-[#A9ABAE] shrink-0">
                    Horas cargadas
                  </span>
                  <div className="text-right min-w-0">
                    <span className="block text-sm font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#A8C7FA] leading-tight">
                      {formatSecondsToHuman(totalSeconds)}
                    </span>
                    <span className="block text-[11px] font-mono tabular-nums text-[#5C5E60] dark:text-[#A9ABAE] leading-tight mt-0.5">
                      {totalHours} h decimales
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Project legend items */}
          <div className="space-y-2 pt-4 mt-4 border-t border-[#E3E8F2] dark:border-[#8F9193]/20 text-xs">
            {projectStats.slice(0, 5).map((item) => (
              <div key={item.project.id} className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.project.color }}
                  />
                  <span className="text-slate-700 dark:text-[#D1D3D5] truncate">
                    {item.project.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                  <span className="font-semibold text-[#141313] dark:text-[#FFFAF8]">
                    {formatSecondsToHuman(item.seconds)}
                  </span>
                  <span className="text-slate-500 dark:text-[#A9ABAE] text-[11px]">
                    ({item.percentage}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Itemized Audit Log Table */}
      <div className="bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] overflow-hidden">
        <div className="p-4 bg-[#F8FAFD] dark:bg-[#141313]/75 border-b border-[#E3E8F2] dark:border-[#8F9193]/22 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8]">
              Registro Detallado de Horas ({sortedEntries.length} entradas)
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#A9ABAE]">
              {selectedUser
                ? `Bloques de tiempo registrados por ${selectedUser.name}`
                : 'Desglose de cada bloque de tiempo registrado para el filtro seleccionado'}
            </p>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#A9ABAE] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar tarea, colaborador o proyecto..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-lg text-[#141313] dark:text-[#FFFAF8] placeholder:text-slate-400 dark:placeholder:text-[#8F9193] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 dark:focus:border-[#5E47DF]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-[#F8FAFD]/70 dark:bg-[#141313]/65 text-slate-500 dark:text-[#A9ABAE] border-b border-[#E3E8F2] dark:border-[#8F9193]/22">
                <th className="py-2.5 px-4 font-semibold">Fecha</th>
                <th className="py-2.5 px-4 font-semibold">Colaborador</th>
                <th className="py-2.5 px-4 font-semibold">Área</th>
                <th className="py-2.5 px-4 font-semibold">Proyecto</th>
                <th className="py-2.5 px-4 font-semibold">Descripción de la tarea</th>
                <th className="py-2.5 px-4 font-semibold text-center">Horario</th>
                <th className="py-2.5 px-4 font-semibold text-right">Tiempo dedicado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8F2]/70 dark:divide-[#8F9193]/15">
              {sortedEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-[#A9ABAE]">
                    <p className="font-medium mb-2">
                      No se encontraron registros de tiempo con los filtros aplicados.
                    </p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#003F9B] dark:text-[#A8C7FA] hover:text-[#FF3282] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restablecer filtros
                    </button>
                  </td>
                </tr>
              ) : (
                sortedEntries.map((entry) => {
                  const proj =
                    projects.find((p) => p.id === entry.projectId) ||
                    projects.find(
                      (p) =>
                        p.name.toLowerCase().trim() ===
                        (entry.projectName || '').toLowerCase().trim()
                    );
                  const sec = getEntrySeconds(entry);
                  const hours = minutesToDecimalHours(entry.durationMinutes);
                  const areaStyle = getAreaStyle(entry.userArea);

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-[#F8FAFD] dark:hover:bg-[#5E47DF]/8 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 dark:text-[#A9ABAE] whitespace-nowrap">
                        {formatDateSpanish(entry.date)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#141313] dark:text-[#FFFAF8] whitespace-nowrap">
                        {entry.userName}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className={`text-[11px] font-semibold ${areaStyle.labelClass}`}>
                          {entry.userArea}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: proj?.color || '#003F9B' }}
                          />
                          <span className="font-semibold text-[#141313] dark:text-[#FFFAF8] truncate max-w-[160px]">
                            {proj?.name || entry.projectName || 'General'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-[#D1D3D5] max-w-sm truncate">
                        {entry.description || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono tabular-nums text-slate-500 dark:text-[#A9ABAE] whitespace-nowrap">
                        {entry.startTime && entry.endTime ? `${entry.startTime} - ${entry.endTime}` : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-[#141313] dark:text-[#FFFAF8]">
                            {formatDurationHuman(entry.durationMinutes, {
                              seconds: sec,
                              showSeconds: sec % 60 > 0,
                            })}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-[#A9ABAE] font-mono tabular-nums">
                            ({hours}h)
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#F8FAFD] dark:bg-[#141313]/80 border-t-2 border-[#E3E8F2] dark:border-[#8F9193]/25 font-bold">
                <td colSpan={6} className="py-3 px-4 text-right text-slate-600 dark:text-[#A9ABAE]">
                  Total de tiempo acumulado:
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#003F9B] dark:text-[#A8C7FA] text-sm">
                  <div className="flex flex-col items-end">
                    <span className="font-bold text-sm">
                      {formatSecondsToHuman(totalSeconds)}
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-[#A9ABAE] font-normal">
                      ({totalHours}h)
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Printable Report Modal */}
      <PrintReportModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        entries={sortedEntries}
        projects={projects}
        currentUser={currentUser}
        targetUser={selectedUser}
        filterArea={filterArea}
        dateRangeLabel={dateRangeLabel}
        dateRangeDates={dateRangeDates}
      />
    </div>
  );
};
