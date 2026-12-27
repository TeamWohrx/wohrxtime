import React, { useState } from 'react';
import { DepartmentArea, Project, TimeEntry, Timesheet, TimesheetStatus, User } from '../../types';
import {
  formatDateSpanish,
  formatDurationHuman,
  formatMinutesToHours,
  formatSecondsToHuman,
  formatWeekRange,
  getMondayOfWeek,
  getWeekDays,
  minutesToDecimalHours,
  toISODateString,
} from '../../utils/timeUtils';
import { DEPARTMENT_AREAS, getAreaStyle, getInitials } from '../../utils/areaStyles';
import {
  ChevronLeft,
  ChevronRight,
  Send,
  CheckCircle,
  XCircle,
  Clock,
  Plus,
  MessageSquare,
  ShieldAlert,
  Users,
  FolderKanban,
  Eye,
  X,
} from 'lucide-react';

interface TimesheetViewProps {
  entries: TimeEntry[];
  projects: Project[];
  timesheets: Timesheet[];
  currentUser: User;
  allUsers: User[];
  onSaveCellHours: (
    userId: string,
    projectName: string,
    dateStr: string,
    hours: number
  ) => void;
  onSubmitTimesheet: (timesheetId: string) => void;
  onApproveTimesheet: (timesheetId: string, reviewerName: string) => void;
  onRejectTimesheet: (timesheetId: string, feedbackNote: string) => void;
  onRevertToDraft: (timesheetId: string) => void;
}

const COMMON_AREAS: DepartmentArea[] = DEPARTMENT_AREAS;

export const TimesheetView: React.FC<TimesheetViewProps> = ({
  entries,
  projects,
  timesheets,
  currentUser,
  allUsers,
  onSaveCellHours,
  onSubmitTimesheet,
  onApproveTimesheet,
  onRejectTimesheet,
  onRevertToDraft,
}) => {
  // Mode: 'by_person' (Team Matrix with Daily Total per Person) vs 'by_project' (Individual Detailed Project Matrix)
  const [viewMode, setViewMode] = useState<'by_person' | 'by_project'>('by_person');

  // Active week reference (Monday)
  const [selectedMonday, setSelectedMonday] = useState<Date>(() =>
    getMondayOfWeek(new Date())
  );

  // Active member when in by_project mode
  const [selectedUserId, setSelectedUserId] = useState<string>(currentUser.id);

  // Filter area for 'by_person' view
  const [filterTeamArea, setFilterTeamArea] = useState<string>('all');

  // Modal for rejection note
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectFeedback, setRejectFeedback] = useState('');

  // Add project/area row state in by_project view
  const [showAddProjectRow, setShowAddProjectRow] = useState(false);
  const [newRowProjectInput, setNewRowProjectInput] = useState('');

  // Helper to extract exact duration in seconds from an entry
  const getEntrySec = (e: TimeEntry): number => {
    if (e.durationSeconds !== undefined && e.durationSeconds > 0) {
      return e.durationSeconds;
    }
    return Math.round(e.durationMinutes * 60);
  };

  // Day detail modal (when clicking on a daily total in by_person view)
  const [inspectedDay, setInspectedDay] = useState<{
    user: User;
    dateStr: string;
    dayLabel: string;
    totalSeconds: number;
    entries: TimeEntry[];
  } | null>(null);

  const viewingUser = allUsers.find((u) => u.id === selectedUserId) || currentUser;
  const isAdmin = currentUser.role === 'admin';

  // Week days
  const weekDays = getWeekDays(selectedMonday);
  const mondayStr = toISODateString(selectedMonday);
  const sundayStr = weekDays[6].dateStr;

  // Filter entries for this entire week across all users
  const allWeekEntries = entries.filter((e) => {
    return e.date >= mondayStr && e.date <= sundayStr;
  });

  // Navigation handlers
  const handlePrevWeek = () => {
    const prev = new Date(selectedMonday);
    prev.setDate(prev.getDate() - 7);
    setSelectedMonday(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(selectedMonday);
    next.setDate(next.getDate() + 7);
    setSelectedMonday(next);
  };

  const handleThisWeek = () => {
    setSelectedMonday(getMondayOfWeek(new Date()));
  };

  // --- DATA COMPUTATION FOR "BY PERSON" MATRIX (IN EXACT SECONDS) ---
  // Filtered users for the team table
  const displayedUsers = allUsers.filter((u) => {
    if (filterTeamArea !== 'all' && u.area !== filterTeamArea) return false;
    return true;
  });

  // Robust matcher for user entries by id or by name
  const isEntryForUser = (entry: TimeEntry, user: User): boolean => {
    if (entry.userId && user.id && entry.userId === user.id) return true;
    const entryName = (entry.userName || '').toLowerCase().trim();
    const targetName = (user.name || '').toLowerCase().trim();
    if (entryName && targetName) {
      if (entryName === targetName) return true;
      if (entryName.includes(targetName) || targetName.includes(entryName)) return true;
    }
    return false;
  };

  // Calculate daily totals for each person in exact seconds
  const userDaySeconds: Record<string, number> = {};
  const userWeekSeconds: Record<string, number> = {};

  allUsers.forEach((u) => {
    let weekSec = 0;
    weekDays.forEach((day) => {
      const userDayEntries = allWeekEntries.filter(
        (e) => isEntryForUser(e, u) && e.date === day.dateStr
      );
      const daySec = userDayEntries.reduce((acc, e) => acc + getEntrySec(e), 0);
      userDaySeconds[`${u.id}_${day.dateStr}`] = daySec;
      weekSec += daySec;
    });
    userWeekSeconds[u.id] = weekSec;
  });

  // Team daily totals in exact seconds (sum of all displayed members per day)
  const teamDailySeconds: Record<string, number> = {};
  weekDays.forEach((day) => {
    let daySecSum = 0;
    displayedUsers.forEach((u) => {
      daySecSum += userDaySeconds[`${u.id}_${day.dateStr}`] || 0;
    });
    teamDailySeconds[day.dateStr] = daySecSum;
  });

  const teamTotalWeekSeconds = displayedUsers.reduce(
    (acc, u) => acc + (userWeekSeconds[u.id] || 0),
    0
  );

  // --- DATA COMPUTATION FOR "BY PROJECT" INDIVIDUAL MATRIX ---
  const individualWeekEntries = allWeekEntries.filter((e) => isEntryForUser(e, viewingUser));

  const activeProjectNames = Array.from(
    new Set(individualWeekEntries.map((e) => e.projectName))
  );
  const [extraProjectNames, setExtraProjectNames] = useState<string[]>([]);

  const combinedProjectNames = Array.from(
    new Set([
      ...activeProjectNames,
      ...extraProjectNames,
      ...(activeProjectNames.length === 0 ? [viewingUser.area] : []),
    ])
  );

  const projectDaySeconds: Record<string, number> = {};
  individualWeekEntries.forEach((entry) => {
    const key = `${entry.projectName}_${entry.date}`;
    const sec = getEntrySec(entry);
    projectDaySeconds[key] = (projectDaySeconds[key] || 0) + sec;
  });

  const individualDailySeconds: Record<string, number> = {};
  weekDays.forEach((day) => {
    const daySec = individualWeekEntries
      .filter((e) => e.date === day.dateStr)
      .reduce((acc, e) => acc + getEntrySec(e), 0);
    individualDailySeconds[day.dateStr] = daySec;
  });

  const individualTotalWeekSeconds = userWeekSeconds[selectedUserId] || 0;

  // Timesheet status for the individual selected user
  const timesheetId = `ts-${selectedUserId}-${mondayStr}`;
  const existingTimesheet = timesheets.find(
    (t) => t.userId === selectedUserId && t.weekStartDate === mondayStr
  );
  const timesheetStatus: TimesheetStatus = existingTimesheet ? existingTimesheet.status : 'draft';

  const isLocked = timesheetStatus === 'submitted' || timesheetStatus === 'approved';
  const canEditIndividual = !isLocked || isAdmin;

  const handleCellBlur = (projName: string, dateStr: string, rawVal: string) => {
    const hours = parseFloat(rawVal) || 0;
    if (hours < 0) return;
    onSaveCellHours(selectedUserId, projName, dateStr, hours);
  };

  const handleAddProjectRow = () => {
    const nameToAdd = newRowProjectInput.trim();
    if (!nameToAdd) return;
    if (!combinedProjectNames.includes(nameToAdd)) {
      setExtraProjectNames([...extraProjectNames, nameToAdd]);
    }
    setNewRowProjectInput('');
    setShowAddProjectRow(false);
  };

  const handleOpenDayDetail = (user: User, dateStr: string, dayLabel: string, totalSeconds: number) => {
    const dayEntries = allWeekEntries.filter(
      (e) => isEntryForUser(e, user) && e.date === dateStr
    );
    setInspectedDay({
      user,
      dateStr,
      dayLabel,
      totalSeconds,
      entries: dayEntries,
    });
  };

  // Switch to individual project breakdown for a user
  const handleDrilldownUser = (user: User) => {
    setSelectedUserId(user.id);
    setViewMode('by_project');
  };

  // Metas laborales: 2 horas por día y 10 horas semanales
  const targetDailyHours = 2;
  const targetWeeklyHours = 10;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Top Header: Title & View Mode Selector — Wohrx V6 editorial header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#8F9193]/25 dark:border-[#8F9193]/22">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="wohrx-heading-mark" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-[#003F9B] dark:text-[#FFFAF8]">
              Planillas de horarios semanales
            </h1>
          </div>
          <p className="text-sm text-[#5C5E60] dark:text-[#A9ABAE] mt-1 pl-4">
            Medí el total diario y semanal por colaborador, o consultá el desglose por proyectos.
          </p>
        </div>

        {/* Segmented Control: Por Persona vs Por Proyecto */}
        <div className="flex items-center gap-1 p-1 bg-[#8F9193]/12 dark:bg-[#1B1A20] border border-[#8F9193]/20 dark:border-[#8F9193]/22 rounded-lg self-start md:self-auto">
          <button
            onClick={() => setViewMode('by_person')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'by_person'
                ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
                : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Por Colaborador</span>
          </button>

          <button
            onClick={() => setViewMode('by_project')}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'by_project'
                ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
                : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Detalle por proyectos</span>
          </button>
        </div>
      </div>

      {/* Week Navigator Bar */}
      <div className="bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl p-4 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevWeek}
            className="p-2 text-slate-600 dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 hover:bg-[#F8FAFD] dark:hover:bg-[#222128] dark:hover:border-[#5E47DF]/50 transition-colors cursor-pointer"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={handleThisWeek}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#D1D3D5] rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 hover:bg-[#F8FAFD] dark:hover:bg-[#222128] dark:hover:text-[#FFFAF8] dark:hover:border-[#5E47DF]/50 transition-colors cursor-pointer"
          >
            Esta semana
          </button>

          <button
            onClick={handleNextWeek}
            className="p-2 text-slate-600 dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 hover:bg-[#F8FAFD] dark:hover:bg-[#222128] dark:hover:border-[#5E47DF]/50 transition-colors cursor-pointer"
            aria-label="Semana siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="ml-2">
            <span className="text-sm font-bold text-[#141313] dark:text-[#FFFAF8] block">
              {formatWeekRange(selectedMonday)}
            </span>
          </div>
        </div>

        {/* Secondary filters depending on view mode */}
        {viewMode === 'by_person' ? (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500 dark:text-[#A9ABAE]">
              Filtrar por Área:
            </label>
            <select
              value={filterTeamArea}
              onChange={(e) => setFilterTeamArea(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 dark:focus:border-[#5E47DF]"
            >
              <option value="all">Todas las áreas ({allUsers.length} personas)</option>
              {DEPARTMENT_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-500 dark:text-[#A9ABAE]">
              Colaborador:
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 dark:focus:border-[#5E47DF]"
            >
              {allUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.area})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* VISTA 1: PLANILLA POR PERSONA (TOTAL DIARIO DE CADA COLABORADOR)         */}
      {/* ========================================================================= */}
      {viewMode === 'by_person' && (
        <div className="space-y-4">
          {/* Summary Banner */}
          <div className="bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/22 rounded-xl p-4 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#141313] dark:text-[#FFFAF8]">
                Planilla general de horas diarias
              </span>
              <span className="text-[#8F9193]/50">·</span>
              <span className="text-[#5C5E60] dark:text-[#A9ABAE]">
                Mostrando {displayedUsers.length} colaboradores
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[#5C5E60] dark:text-[#A9ABAE]">Total general de la semana:</span>
              <span className="text-base font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#A8C7FA]">
                {teamTotalWeekSeconds > 0 ? formatSecondsToHuman(teamTotalWeekSeconds) : '0 h 00 min'}
              </span>
            </div>
          </div>

          {/* Team Daily Matrix Table */}
          <div className="bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-[#F5F7FB] dark:bg-[#141313]/80 border-b border-[#8F9193]/25 dark:border-[#8F9193]/22 text-[#5C5E60] dark:text-[#A9ABAE]">
                    <th className="py-3 px-4 font-semibold w-56">Colaborador / Área</th>
                    {weekDays.map((day) => (
                      <th
                        key={day.dateStr}
                        className={`py-3 px-2 font-semibold text-center w-24 ${
                          day.isToday
                            ? 'bg-[#003F9B]/[0.08] dark:bg-[#5E47DF]/22 text-[#003F9B] dark:text-[#B8A9FF]'
                            : ''
                        }`}
                      >
                        <div>{day.dayNameShort}</div>
                        <div className="text-[11px] text-slate-400 dark:text-[#8F9193] font-normal font-mono tabular-nums">
                          {day.dayNumber}
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-4 font-semibold text-right w-28 bg-[#EEF2F9]/60 dark:bg-[#222128]/70 text-[#141313] dark:text-[#FFFAF8]">
                      Total Semanal
                    </th>
                    <th className="py-3 px-3 text-center w-20">Detalle</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E3E8F2]/70 dark:divide-[#8F9193]/15">
                  {displayedUsers.map((user) => {
                    const userTotalWeekSec = userWeekSeconds[user.id] || 0;
                    const weekProgress = Math.min(
                      100,
                      Math.round((userTotalWeekSec / (targetWeeklyHours * 3600)) * 100)
                    );
                    const areaStyle = getAreaStyle(user.area);

                    return (
                      <tr
                        key={user.id}
                        className="hover:bg-[#F8FAFD] dark:hover:bg-[#5E47DF]/8 transition-colors"
                      >
                        {/* Person Name & Area */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-7 h-7 rounded-full border text-[10px] font-bold flex items-center justify-center shrink-0 ${areaStyle.avatarClass}`}
                            >
                              {getInitials(user.name)}
                            </div>
                            <div className="truncate">
                              <span className="font-semibold text-[#141313] dark:text-[#FFFAF8] block truncate">
                                {user.name}
                              </span>
                              <span className={`inline-block text-[10px] font-semibold ${areaStyle.labelClass}`}>
                                {user.area}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Daily Total per Person (Lun to Dom) */}
                        {weekDays.map((day) => {
                          const daySec = userDaySeconds[`${user.id}_${day.dateStr}`] || 0;
                          const isNormalShift = daySec >= targetDailyHours * 3600;

                          return (
                            <td
                              key={day.dateStr}
                              className={`p-1.5 text-center ${
                                day.isToday ? 'bg-[#003F9B]/[0.035] dark:bg-[#5E47DF]/[0.08]' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenDayDetail(
                                    user,
                                    day.dateStr,
                                    `${day.dayNameShort} ${day.dayNumber}`,
                                    daySec
                                  )
                                }
                                className={`w-full py-1.5 px-1 text-center font-mono tabular-nums text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                                  daySec === 0
                                    ? 'text-[#8F9193]/60 hover:bg-[#F5F7FB] dark:hover:bg-[#222128]'
                                    : isNormalShift
                                    ? 'bg-[#003F9B]/14 dark:bg-[#5E47DF]/30 text-[#003F9B] dark:text-[#FFFAF8] hover:bg-[#003F9B]/22 dark:hover:bg-[#5E47DF]/42 border border-[#003F9B]/25 dark:border-[#5E47DF]/55'
                                    : 'bg-[#5E47DF]/10 dark:bg-[#003F9B]/26 text-[#5E47DF] dark:text-[#A8C7FA] hover:bg-[#5E47DF]/18 dark:hover:bg-[#003F9B]/36'
                                }`}
                                title={`Ver tareas de ${user.name} el ${day.dayNameShort}: ${formatSecondsToHuman(daySec)} (Meta diaria: ${targetDailyHours}h)`}
                              >
                                {daySec > 0 ? formatSecondsToHuman(daySec) : '-'}
                              </button>
                            </td>
                          );
                        })}

                        {/* Person Weekly Total */}
                        <td className="py-3 px-4 text-right bg-[#F5F7FB]/70 dark:bg-[#141313]/35">
                          <span
                            className={`font-mono tabular-nums font-bold text-xs ${
                              userTotalWeekSec >= targetWeeklyHours * 3600
                                ? 'text-[#003F9B] dark:text-[#A8C7FA]'
                                : userTotalWeekSec > 0
                                ? 'text-[#141313] dark:text-[#FFFAF8]'
                                : 'text-[#8F9193]'
                            }`}
                          >
                            {userTotalWeekSec > 0
                              ? formatSecondsToHuman(userTotalWeekSec)
                              : '0 h 00 min'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-[#A9ABAE] block font-mono tabular-nums">
                            {weekProgress}% de {targetWeeklyHours} h
                          </span>
                        </td>

                        {/* Action: Drilldown to individual project view */}
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => handleDrilldownUser(user)}
                            className="p-1.5 text-slate-400 dark:text-[#A9ABAE] hover:text-[#003F9B] dark:hover:text-[#FF3282] rounded-md hover:bg-[#EEF2F9] dark:hover:bg-[#222128] transition-colors cursor-pointer"
                            title={`Ver detalle por proyectos de ${user.name}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Footer with Total Diario del Equipo */}
                <tfoot>
                  <tr className="bg-[#F8FAFD] dark:bg-[#141313]/80 border-t-2 border-[#E3E8F2] dark:border-[#8F9193]/25 font-bold">
                    <td className="py-3 px-4 text-[#141313] dark:text-[#FFFAF8]">
                      Total Diario del Equipo:
                    </td>
                    {weekDays.map((day) => {
                      const dailySec = teamDailySeconds[day.dateStr] || 0;
                      return (
                        <td
                          key={day.dateStr}
                          className="py-3 px-2 text-center font-mono tabular-nums text-[11px] text-[#141313] dark:text-[#FFFAF8]"
                        >
                          {dailySec > 0 ? formatSecondsToHuman(dailySec) : '-'}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#003F9B] dark:text-[#A8C7FA] bg-[#EEF2F9]/60 dark:bg-[#222128]/70 font-bold">
                      {teamTotalWeekSeconds > 0
                        ? formatSecondsToHuman(teamTotalWeekSeconds)
                        : '0 h 00 min'}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="p-3 bg-[#F8FAFD] dark:bg-[#141313]/70 border-t border-[#E3E8F2] dark:border-[#8F9193]/22 text-xs text-slate-500 dark:text-[#A9ABAE] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>
                Hacé clic en cualquier celda de horas para inspeccionar el detalle diario de tareas de cada colaborador.
              </span>
              <span className="flex items-center gap-3 shrink-0">
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-[#B8A9FF] font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-[#5E47DF]" />
                  Meta diaria cumplida (≥ 2h)
                </span>
                <span className="flex items-center gap-1.5 text-[#003F9B] dark:text-[#A8C7FA] font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#003F9B]" />
                  Jornada parcial (&lt; 2h)
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VISTA 2: DETALLE INDIVIDUAL POR PROYECTOS / ÁREAS                          */}
      {/* ========================================================================= */}
      {viewMode === 'by_project' && (
        <div className="space-y-6">
          {/* Status & Approval Bar for Selected Member */}
          <div className="bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl p-4 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-[#A9ABAE]">
                Planilla de <strong className="text-[#141313] dark:text-[#FFFAF8]">{viewingUser.name}</strong>:
              </span>
              {timesheetStatus === 'approved' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-50 dark:bg-[#003F9B]/32 text-emerald-700 dark:text-[#A8C7FA] border border-emerald-200 dark:border-[#003F9B]/60">
                  <CheckCircle className="w-3.5 h-3.5" />
                  Aprobada
                </span>
              )}
              {timesheetStatus === 'submitted' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/60">
                  <Clock className="w-3.5 h-3.5" />
                  Pendiente de Aprobación
                </span>
              )}
              {timesheetStatus === 'rejected' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-rose-50 dark:bg-[#FF3282]/18 text-rose-700 dark:text-[#FFFAF8] border border-rose-200 dark:border-[#FF3282]/50">
                  <XCircle className="w-3.5 h-3.5 dark:text-[#FF3282]" />
                  Requiere Ajustes
                </span>
              )}
              {timesheetStatus === 'draft' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#F8FAFD] dark:bg-[#222128] text-slate-700 dark:text-[#D1D3D5] border border-[#E3E8F2] dark:border-[#8F9193]/25">
                  Borrador
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {timesheetStatus === 'draft' && (
                <button
                  onClick={() => onSubmitTimesheet(timesheetId)}
                  disabled={individualTotalWeekSeconds === 0}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg text-white shadow-xs transition-colors cursor-pointer ${
                    individualTotalWeekSeconds === 0
                      ? 'bg-slate-300 dark:bg-[#8F9193]/20 dark:text-[#A9ABAE] cursor-not-allowed'
                      : 'bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar para Aprobación</span>
                </button>
              )}

              {isAdmin && timesheetStatus === 'submitted' && (
                <>
                  <button
                    onClick={() => onApproveTimesheet(timesheetId, currentUser.name)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 dark:bg-[#003F9B] dark:hover:bg-[#5E47DF] transition-colors cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Aprobar Planilla</span>
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 dark:text-[#FFFAF8] bg-rose-50 dark:bg-[#FF3282]/18 border border-rose-200 dark:border-[#FF3282]/50 hover:bg-rose-100 dark:hover:bg-[#FF3282]/28 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5 dark:text-[#FF3282]" />
                    <span>Rechazar</span>
                  </button>
                </>
              )}

              {isAdmin && timesheetStatus === 'approved' && (
                <button
                  onClick={() => onRevertToDraft(timesheetId)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-[#A9ABAE] dark:hover:text-[#FFFAF8] hover:bg-[#F8FAFD] dark:hover:bg-[#222128] rounded-lg transition-colors cursor-pointer"
                >
                  Revertir a Borrador
                </button>
              )}

              <button
                onClick={() => setViewMode('by_person')}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#222128] dark:hover:text-[#FFFAF8] rounded-lg transition-colors cursor-pointer border border-[#E3E8F2] dark:border-[#8F9193]/25"
              >
                Volver a Vista General
              </button>
            </div>
          </div>

          {/* Review Feedback Alert */}
          {existingTimesheet?.feedbackNote && (
            <div
              className={`p-4 rounded-xl border text-xs flex items-start gap-3 ${
                timesheetStatus === 'approved'
                  ? 'bg-emerald-50/70 dark:bg-[#003F9B]/22 border-emerald-200 dark:border-[#003F9B]/55 text-emerald-900 dark:text-[#FFFAF8]'
                  : 'bg-rose-50/70 dark:bg-[#FF3282]/16 border-rose-200 dark:border-[#FF3282]/48 text-rose-900 dark:text-[#FFFAF8]'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block mb-0.5">
                  Observaciones de {existingTimesheet.reviewedBy || 'Administración'}:
                </span>
                <p>{existingTimesheet.feedbackNote}</p>
              </div>
            </div>
          )}

          {/* Weekly Progress Bar */}
          <div className="bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl p-4 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700 dark:text-[#D1D3D5]">
                Horas Semanales de {viewingUser.name}:{' '}
                <span className="font-mono tabular-nums font-bold text-[#141313] dark:text-[#FFFAF8]">
                  {formatSecondsToHuman(individualTotalWeekSeconds)}
                </span>{' '}
                <span className="text-slate-500 dark:text-[#A9ABAE] font-normal">
                  (Meta semanal: 10 h 00 min)
                </span>
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-[#A9ABAE] font-semibold">
                {Math.min(100, Math.round((individualTotalWeekSeconds / (targetWeeklyHours * 3600)) * 100))}% cumplido
              </span>
            </div>
            <div className="w-full h-2 bg-[#EEF2F9] dark:bg-[#8F9193]/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282] rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((individualTotalWeekSeconds / (targetWeeklyHours * 3600)) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* Matrix by Projects for Selected User */}
          <div className="bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#F8FAFD] dark:bg-[#141313]/80 border-b border-[#E3E8F2] dark:border-[#8F9193]/22 text-slate-600 dark:text-[#A9ABAE]">
                    <th className="py-3 px-4 font-semibold w-64">Proyecto o Área</th>
                    {weekDays.map((day) => (
                      <th
                        key={day.dateStr}
                        className={`py-3 px-2 font-semibold text-center w-24 ${
                          day.isToday
                            ? 'bg-[#003F9B]/[0.08] dark:bg-[#5E47DF]/22 text-[#003F9B] dark:text-[#B8A9FF]'
                            : ''
                        }`}
                      >
                        <div>{day.dayNameShort}</div>
                        <div className="text-[11px] text-slate-400 dark:text-[#8F9193] font-normal font-mono tabular-nums">
                          {day.dayNumber}
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-4 font-semibold text-right w-28 bg-[#EEF2F9]/60 dark:bg-[#222128]/70 text-[#141313] dark:text-[#FFFAF8]">
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E3E8F2]/70 dark:divide-[#8F9193]/15">
                  {combinedProjectNames.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-[#A9ABAE]">
                        <p className="font-medium">No hay filas agregadas para esta semana.</p>
                      </td>
                    </tr>
                  ) : (
                    combinedProjectNames.map((projName) => {
                      let rowTotalSeconds = 0;
                      const isArea = COMMON_AREAS.includes(projName as any);

                      return (
                        <tr
                          key={projName}
                          className="hover:bg-[#F8FAFD] dark:hover:bg-[#5E47DF]/8 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  isArea ? 'bg-[#003F9B]' : 'bg-[#5E47DF]'
                                }`}
                              />
                              <div className="truncate">
                                <span className="font-semibold text-[#141313] dark:text-[#FFFAF8] block truncate">
                                  {projName}
                                </span>
                                <span className="text-[10px] text-slate-500 dark:text-[#A9ABAE]">
                                  {isArea ? 'Área institucional' : 'Proyecto'}
                                </span>
                              </div>
                            </div>
                          </td>

                          {weekDays.map((day) => {
                            const key = `${projName}_${day.dateStr}`;
                            const currentSec = projectDaySeconds[key] || 0;
                            rowTotalSeconds += currentSec;
                            const currentVal = currentSec > 0 ? Number((currentSec / 3600).toFixed(2)) : '';

                            return (
                              <td
                                key={day.dateStr}
                                className={`p-1.5 text-center ${
                                  day.isToday ? 'bg-[#003F9B]/[0.035] dark:bg-[#5E47DF]/[0.08]' : ''
                                }`}
                              >
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  max="24"
                                  defaultValue={currentVal !== '' ? currentVal : ''}
                                  key={`${key}-${currentSec}`}
                                  onBlur={(e) =>
                                    handleCellBlur(projName, day.dateStr, e.target.value)
                                  }
                                  disabled={!canEditIndividual}
                                  placeholder="0"
                                  className={`w-full py-1.5 text-center font-mono tabular-nums text-xs rounded-md border transition-colors ${
                                    currentSec > 0
                                      ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/32 border-[#003F9B]/30 dark:border-[#003F9B]/65 font-bold text-[#141313] dark:text-[#FFFAF8]'
                                      : 'bg-transparent border-transparent hover:border-[#E3E8F2] dark:hover:border-[#8F9193]/30 text-slate-400 dark:text-[#8F9193]'
                                  } focus:bg-white dark:focus:bg-[#141313] focus:border-[#003F9B] dark:focus:border-[#5E47DF] focus:outline-none`}
                                />
                              </td>
                            );
                          })}

                          <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#141313] dark:text-[#FFFAF8] bg-[#F8FAFD]/60 dark:bg-[#141313]/35">
                            {rowTotalSeconds > 0 ? formatSecondsToHuman(rowTotalSeconds) : '0 h 00 min'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>

                <tfoot>
                  <tr className="bg-[#F8FAFD] dark:bg-[#141313]/80 border-t-2 border-[#E3E8F2] dark:border-[#8F9193]/25 font-bold">
                    <td className="py-3 px-4 text-[#141313] dark:text-[#FFFAF8]">Total Diario:</td>
                    {weekDays.map((day) => {
                      const dailySec = individualDailySeconds[day.dateStr] || 0;
                      return (
                        <td
                          key={day.dateStr}
                          className="py-3 px-2 text-center font-mono tabular-nums text-xs text-[#141313] dark:text-[#FFFAF8]"
                        >
                          {dailySec > 0 ? formatSecondsToHuman(dailySec) : '-'}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#003F9B] dark:text-[#A8C7FA] bg-[#EEF2F9]/60 dark:bg-[#222128]/70 font-bold">
                      {individualTotalWeekSeconds > 0
                        ? formatSecondsToHuman(individualTotalWeekSeconds)
                        : '0 h 00 min'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {canEditIndividual && (
              <div className="p-3 bg-[#F8FAFD] dark:bg-[#141313]/70 border-t border-[#E3E8F2] dark:border-[#8F9193]/22 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                {showAddProjectRow ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Nombre del proyecto o área..."
                      value={newRowProjectInput}
                      onChange={(e) => setNewRowProjectInput(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] focus:outline-none min-w-[240px]"
                    />
                    {COMMON_AREAS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setNewRowProjectInput(a)}
                        className="px-2 py-1 text-[11px] rounded bg-[#E3E8F2]/70 dark:bg-[#222128] dark:text-[#D1D3D5] hover:bg-[#003F9B]/10 dark:hover:bg-[#5E47DF]/25 hover:text-[#003F9B] dark:hover:text-[#FFFAF8] cursor-pointer"
                      >
                        {a}
                      </button>
                    ))}
                    <button
                      onClick={handleAddProjectRow}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg cursor-pointer"
                    >
                      Agregar fila
                    </button>
                    <button
                      onClick={() => setShowAddProjectRow(false)}
                      className="px-2 py-1.5 text-xs text-slate-500 dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowAddProjectRow(true)}
                    className="flex items-center gap-1.5 font-semibold text-[#003F9B] dark:text-[#A8C7FA] hover:text-[#FF3282] dark:hover:text-[#FF3282] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Agregar proyecto o área a esta planilla</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Day Details Inspection Modal */}
      {inspectedDay && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-lg w-full shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] space-y-4">
            <div className="flex items-start justify-between border-b border-[#E3E8F2] dark:border-[#8F9193]/22 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2">
                  <span>{inspectedDay.user.name}</span>
                  <span className={`text-xs font-semibold ${getAreaStyle(inspectedDay.user.area).labelClass}`}>
                    {inspectedDay.user.area}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-0.5">
                  Total del día ({formatDateSpanish(inspectedDay.dateStr)}):{' '}
                  <span className="font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#A8C7FA]">
                    {formatSecondsToHuman(inspectedDay.totalSeconds)}
                  </span>
                </p>
              </div>

              <button
                onClick={() => setInspectedDay(null)}
                className="text-slate-400 dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] p-1 rounded-md cursor-pointer"
                aria-label="Cerrar detalle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* List of Tasks Done that Day */}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {inspectedDay.entries.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-[#A9ABAE] py-4 text-center">
                  No hay tareas registradas en este día.
                </p>
              ) : (
                inspectedDay.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 bg-[#F8FAFD] dark:bg-[#141313]/70 border border-[#E3E8F2]/60 dark:border-[#8F9193]/20 rounded-lg text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold text-[#141313] dark:text-[#FFFAF8]">
                      <span>{entry.projectName}</span>
                      <div className="text-right">
                        <span className="font-mono tabular-nums text-[#003F9B] dark:text-[#A8C7FA] font-bold block">
                          {formatSecondsToHuman(getEntrySec(entry))}
                        </span>
                      </div>
                    </div>
                    <p className="text-slate-600 dark:text-[#D1D3D5]">{entry.description}</p>
                    {entry.startTime && entry.endTime && (
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-[#A9ABAE]">
                        {entry.startTime} - {entry.endTime}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-[#E3E8F2] dark:border-[#8F9193]/22 text-xs">
              <button
                type="button"
                onClick={() => {
                  const target = inspectedDay.user;
                  setInspectedDay(null);
                  handleDrilldownUser(target);
                }}
                className="text-[#003F9B] dark:text-[#A8C7FA] font-semibold hover:text-[#FF3282] dark:hover:text-[#FF3282] hover:underline cursor-pointer"
              >
                Abrir planilla completa de {inspectedDay.user.name} →
              </button>

              <button
                type="button"
                onClick={() => setInspectedDay(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#FFFAF8] bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-[#8F9193]/25 hover:bg-[#EEF2F9] dark:hover:bg-[#5E47DF]/20 rounded-lg cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-md w-full shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] space-y-4">
            <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-[#FF3282]" />
              Solicitar corrección de horas
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#A9ABAE] leading-relaxed">
              Indicá al colaborador qué observaciones deben corregirse antes de aprobar la planilla.
            </p>

            <textarea
              rows={3}
              placeholder="Ej. Revisar horas imputadas el miércoles..."
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              className="w-full p-3 text-xs bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:focus:ring-[#FF3282]/35 dark:focus:border-[#FF3282]"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E3E8F2] dark:border-[#8F9193]/22">
              <button
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#222128] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  onRejectTimesheet(timesheetId, rejectFeedback.trim() || 'Ajustes solicitados por administración.');
                  setShowRejectModal(false);
                  setRejectFeedback('');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 dark:bg-[#FF3282] dark:hover:brightness-95 rounded-lg cursor-pointer"
              >
                Confirmar y Rechazar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
