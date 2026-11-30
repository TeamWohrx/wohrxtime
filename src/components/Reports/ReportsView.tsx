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
  const donutStrokeWidth = 26;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let accumulatedAngle = 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Header & Export Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141313] dark:text-[#FFFAF8]">
            Informes de Productividad y Horas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Análisis de distribución horaria por áreas, proyectos y colaboradores
          </p>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportEntriesToCSV(sortedEntries, projects, undefined, subjectLabel)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-lg hover:bg-[#F8FAFD] dark:hover:bg-[#222128] transition-colors shadow-2xs cursor-pointer"
            title="Descargar archivo CSV"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-lg hover:bg-[#F8FAFD] dark:hover:bg-[#222128] transition-colors shadow-2xs cursor-pointer"
            title="Descargar archivo Excel .xls"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Exportar Excel (.xls)</span>
          </button>

          <button
            onClick={() => setIsPrintModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#003F9B] hover:bg-[#00327D] rounded-lg shadow-sm transition-colors cursor-pointer"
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
      <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl p-4 shadow-xs space-y-3">
        {/* Date presets row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-2">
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
                    ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/30 text-[#003F9B] dark:text-blue-300 border border-[#003F9B]/30 font-semibold'
                    : 'bg-[#F8FAFD] dark:bg-[#222128] text-slate-600 dark:text-slate-400 hover:text-[#141313] dark:hover:text-[#FFFAF8] border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 bg-[#F8FAFD] dark:bg-[#222128] px-2.5 py-1 rounded-md border border-[#E3E8F2] dark:border-white/10">
            {preset === 'all'
              ? 'Historial Completo'
              : `Fechas: ${activeDateRange.start} al ${activeDateRange.end}`}
          </div>
        </div>

        {/* Custom date range inputs */}
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
            <span className="text-slate-500 font-medium">Desde:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#222128] text-[#141313] dark:text-[#FFFAF8]"
            />
            <span className="text-slate-500 font-medium">Hasta:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#222128] text-[#141313] dark:text-[#FFFAF8]"
            />
          </div>
        )}

        {/* Secondary filters dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E3E8F2] dark:border-white/10 text-xs">
          <div>
            <label className="block text-slate-500 dark:text-slate-400 mb-1 font-medium">
              Filtrar por Área
            </label>
            <select
              value={filterArea}
              onChange={(e) => setFilterArea(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#222128] text-[#141313] dark:text-[#FFFAF8]"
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
            <label className="block text-slate-500 dark:text-slate-400 mb-1 font-medium">
              Colaborador ({allUsers.length})
            </label>
            <select
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#222128] text-[#141313] dark:text-[#FFFAF8]"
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
            <label className="block text-slate-500 dark:text-slate-400 mb-1 font-medium">
              Proyecto
            </label>
            <select
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E3E8F2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#222128] text-[#141313] dark:text-[#FFFAF8]"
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
        <div className="bg-[#003F9B]/6 dark:bg-[#003F9B]/20 border border-[#003F9B]/25 dark:border-[#003F9B]/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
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
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-lg hover:bg-[#F8FAFD] dark:hover:bg-[#222128] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Ver equipo
            </button>
            <button
              onClick={() => setIsPrintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#003F9B] hover:bg-[#00327D] rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Descargar PDF de {selectedUser.name.split(' ')[0]}
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards Grid (Zero billing, pure time & productivity) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Horas Totales</span>
            <div className="w-8 h-8 rounded-lg bg-[#003F9B]/10 dark:bg-[#003F9B]/25 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-[#003F9B] dark:text-[#60A5FA]" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
            {formatSecondsToHuman(totalSeconds)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {totalHours}h decimales en {filteredEntries.length} bloques de trabajo
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Promedio Diario</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-emerald-500" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums text-[#003F9B] dark:text-blue-400">
            {averageHoursPerDay}h
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Calculado en {uniqueDatesCount} días con registros
          </p>
        </div>

        {selectedUser ? (
          <div className="p-5 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Meta Diaria (≥ 2h)</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                <Target className="w-4 h-4 text-emerald-600" />
              </div>
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {daysMeetingDailyGoal} / {uniqueDatesCount}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Días de {selectedUser.name.split(' ')[0]} cumpliendo 2h
            </p>
          </div>
        ) : (
          <div className="p-5 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Colaboradores Activos</span>
              <div className="w-8 h-8 rounded-lg bg-[#FF3282]/10 dark:bg-[#FF3282]/20 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-[#FF3282]" />
              </div>
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
              {activeMembersCount} / {allUsers.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Integrantes de todos los departamentos
            </p>
          </div>
        )}

        <div className="p-5 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Proyectos con Avance</span>
            <div className="w-8 h-8 rounded-lg bg-[#5E47DF]/10 dark:bg-[#5E47DF]/25 flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4 text-[#5E47DF] dark:text-[#A78BFA]" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
            {projectStats.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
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
                className="relative overflow-hidden p-4 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs"
              >
                <div className={`absolute top-0 left-0 right-0 h-1 ${areaStyle.barClass}`} />
                <div className="flex items-center justify-between mb-1 pt-0.5">
                  <span className={`text-xs font-bold uppercase tracking-wide ${areaStyle.labelClass}`}>
                    {item.area}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {item.percentage}%
                  </span>
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
                  {formatSecondsToHuman(item.seconds)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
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
        <div className="lg:col-span-2 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#003F9B]" />
                {selectedUser
                  ? `Evolución Diaria — ${selectedUser.name}`
                  : 'Evolución de Horas Trabajadas por Día'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedUser
                  ? 'Comparativa diaria frente a la meta de 2h por jornada'
                  : 'Carga horaria total registrada en el período'}
              </p>
            </div>
            {selectedUser && (
              <span className="text-[11px] font-medium px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50">
                Meta diaria: 2h
              </span>
            )}
          </div>

          {dailyStats.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center px-4">
              <div className="w-10 h-10 rounded-full bg-[#F8FAFD] dark:bg-[#222128] flex items-center justify-center mb-2">
                <BarChart3 className="w-5 h-5 text-slate-400" />
              </div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                No hay registros diarios para graficar en este rango
              </p>
              {(filterArea !== 'all' || filterUserId !== 'all' || filterProjectId !== 'all' || preset !== 'all') && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#003F9B] dark:text-blue-400 hover:text-[#FF3282] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Ver historial completo
                </button>
              )}
            </div>
          ) : (
            <div className="h-64 flex flex-col justify-end pt-4 relative">
              {/* Subtle horizontal dashed gridlines */}
              <div className="absolute inset-x-2 top-8 bottom-8 flex flex-col justify-between pointer-events-none">
                <div className="border-b border-dashed border-[#E3E8F2] dark:border-white/10 w-full" />
                <div className="border-b border-dashed border-[#E3E8F2] dark:border-white/10 w-full" />
                <div className="border-b border-dashed border-[#E3E8F2] dark:border-white/10 w-full" />
              </div>

              <div className="relative flex-1 flex items-end gap-2 sm:gap-3 px-2 border-b border-[#E3E8F2] dark:border-white/10 z-10">
                {/* 2h Daily Goal Reference Line for Individual Reports */}
                {selectedUser && (
                  <div
                    className="absolute left-0 right-0 border-t border-dashed border-emerald-500/60 pointer-events-none z-0"
                    style={{ bottom: `calc(${(2 / maxDayHours) * 176}px + 24px)` }}
                  />
                )}

                {dailyStats.map((stat, idx) => {
                  const dayHeight = Math.min(100, Math.max(4, (stat.hours / maxDayHours) * 100));
                  const meetsGoal = stat.seconds >= 2 * 3600;

                  return (
                    <div
                      key={stat.dateStr}
                      className="flex-1 flex flex-col items-center group relative cursor-pointer z-10"
                      onMouseEnter={() => setHoveredBarIndex(idx)}
                      onMouseLeave={() => setHoveredBarIndex(null)}
                    >
                      {/* Tooltip on hover */}
                      {hoveredBarIndex === idx && (
                        <div className="absolute -top-16 z-20 bg-[#141313] text-white text-[11px] py-1.5 px-2.5 rounded-lg shadow-lg whitespace-nowrap pointer-events-none border border-[#FF3282]/30">
                          <p className="font-semibold">{formatDateSpanish(stat.dateStr)}</p>
                          <p className="text-[#FF3282] font-mono tabular-nums font-bold">
                            {formatSecondsToHuman(stat.seconds)} ({stat.hours}h)
                          </p>
                          <p className="text-slate-300 text-[10px]">
                            {stat.count} {stat.count === 1 ? 'tarea' : 'tareas'}
                            {selectedUser ? (meetsGoal ? ' · ✓ Meta 2h' : ' · Bajo meta 2h') : ''}
                          </p>
                        </div>
                      )}

                      {/* Bar */}
                      <div className="w-full max-w-[36px] flex flex-col items-center justify-end h-44">
                        <div
                          className={`w-full rounded-t-sm transition-all duration-200 group-hover:from-[#FF3282] group-hover:to-[#FF3282] ${
                            selectedUser && meetsGoal
                              ? 'bg-emerald-600 group-hover:bg-[#FF3282]'
                              : 'bg-gradient-to-t from-[#003F9B] to-[#5E47DF]'
                          }`}
                          style={{ height: `${dayHeight}%` }}
                        />
                      </div>

                      {/* X-axis label */}
                      <span className="text-[10px] font-mono tabular-nums text-slate-500 mt-2 truncate w-full text-center">
                        {formatDateSpanish(stat.dateStr).slice(0, 3)} {stat.dateStr.slice(8, 10)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Donut Chart: Hours by Project (1 column) */}
        <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2 mb-1">
              <PieChart className="w-4 h-4 text-[#5E47DF] dark:text-[#A78BFA]" />
              Distribución por Proyecto
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Porcentaje de dedicación horaria en el período
            </p>

            {projectStats.length === 0 ? (
              <div className="h-44 flex flex-col items-center justify-center text-slate-400 text-xs">
                Sin datos de proyecto
              </div>
            ) : (
              <div className="relative flex justify-center items-center py-2">
                <svg width="180" height="180" viewBox="0 0 180 180" className="transform -rotate-90">
                  {/* Background track circle */}
                  <circle
                    cx="90"
                    cy="90"
                    r={donutRadius}
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth={donutStrokeWidth}
                    className="text-[#E3E8F2]/60 dark:text-white/10"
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
                      />
                    );
                  })}
                </svg>

                {/* Donut center label */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8] text-center px-1">
                    {formatSecondsToHuman(totalSeconds)}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium font-mono tabular-nums">
                    Total ({totalHours}h)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Project legend items */}
          <div className="space-y-2 pt-4 border-t border-[#E3E8F2] dark:border-white/10 text-xs">
            {projectStats.slice(0, 5).map((item) => (
              <div key={item.project.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2 truncate pr-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.project.color }}
                  />
                  <span className="text-slate-700 dark:text-slate-300 truncate">
                    {item.project.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                  <span className="font-semibold text-[#141313] dark:text-[#FFFAF8]">
                    {formatSecondsToHuman(item.seconds)}
                  </span>
                  <span className="text-slate-400 text-[11px]">({item.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Itemized Audit Log Table */}
      <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 bg-[#F8FAFD] dark:bg-[#222128] border-b border-[#E3E8F2] dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8]">
              Registro Detallado de Horas ({sortedEntries.length} entradas)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedUser
                ? `Bloques de tiempo registrados por ${selectedUser.name}`
                : 'Desglose de cada bloque de tiempo registrado para el filtro seleccionado'}
            </p>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar tarea, colaborador o proyecto..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-lg text-[#141313] dark:text-[#FFFAF8] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-[#F8FAFD]/70 dark:bg-[#222128]/60 text-slate-500 dark:text-slate-400 border-b border-[#E3E8F2] dark:border-white/10">
                <th className="py-2.5 px-4 font-semibold">Fecha</th>
                <th className="py-2.5 px-4 font-semibold">Colaborador</th>
                <th className="py-2.5 px-4 font-semibold">Área</th>
                <th className="py-2.5 px-4 font-semibold">Proyecto</th>
                <th className="py-2.5 px-4 font-semibold">Descripción de la Tarea</th>
                <th className="py-2.5 px-4 font-semibold text-center">Horario</th>
                <th className="py-2.5 px-4 font-semibold text-right">Tiempo Dedicado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8F2]/70 dark:divide-white/5">
              {sortedEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    <p className="font-medium mb-2">
                      No se encontraron registros de tiempo con los filtros aplicados.
                    </p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#003F9B] dark:text-blue-400 hover:text-[#FF3282] cursor-pointer"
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
                      className="hover:bg-[#F8FAFD] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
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
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 max-w-sm truncate">
                        {entry.description || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono tabular-nums text-slate-500 whitespace-nowrap">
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
                          <span className="text-[10px] text-slate-400 font-mono tabular-nums">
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
              <tr className="bg-[#F8FAFD] dark:bg-[#222128] border-t-2 border-[#E3E8F2] dark:border-white/10 font-bold">
                <td colSpan={6} className="py-3 px-4 text-right uppercase text-slate-600 dark:text-slate-400">
                  Total Tiempo Acumulado:
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#003F9B] dark:text-blue-400 text-sm">
                  <div className="flex flex-col items-end">
                    <span className="font-bold text-sm">
                      {formatSecondsToHuman(totalSeconds)}
                    </span>
                    <span className="text-[11px] text-slate-400 font-normal">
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
