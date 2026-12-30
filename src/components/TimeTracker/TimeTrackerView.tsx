import React, { useState } from 'react';
import { ActiveTimer, DepartmentArea, Project, TimeEntry, User } from '../../types';
import {
  formatDateSpanish,
  formatDurationHuman,
  formatMinutesToHours,
  formatSecondsToDigital,
  getMondayOfWeek,
  getWeekDays,
  minutesToDecimalHours,
  toISODateString,
} from '../../utils/timeUtils';
import {
  Play,
  Pause,
  Square,
  Plus,
  Clock,
  Trash2,
  Edit2,
  Search,
  Filter,
  Briefcase,
  Sparkles,
  Users,
  CheckCircle2,
  Target,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Check,
  X,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { AREA_COLORS, DEPARTMENT_AREAS, getAreaStyle, getInitials } from '../../utils/areaStyles';

interface TimeTrackerViewProps {
  timer: ActiveTimer;
  onStartTimer: (projectName: string, description: string) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onStopTimer: () => void;
  onDiscardTimer: () => void;
  entries: TimeEntry[];
  projects: Project[];
  currentUser: User;
  authenticatedUser?: User;
  allUsers?: User[];
  onSelectUser?: (user: User) => void;
  onAddManualEntry: (entry: Omit<TimeEntry, 'id' | 'createdAt'>) => void;
  onDeleteEntry: (id: string) => void;
  onUpdateEntry: (entry: TimeEntry) => void;
  onAddProject?: (project: Omit<Project, 'id'>) => void;
  onDeleteProject?: (id: string) => void;
}

const COMMON_AREAS: DepartmentArea[] = DEPARTMENT_AREAS;

export const TimeTrackerView: React.FC<TimeTrackerViewProps> = ({
  timer,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
  onDiscardTimer,
  entries,
  projects,
  currentUser,
  authenticatedUser,
  allUsers,
  onSelectUser,
  onAddManualEntry,
  onDeleteEntry,
  onUpdateEntry,
  onAddProject,
  onDeleteProject,
}) => {
  const [activeMode, setActiveMode] = useState<'timer' | 'manual'>('timer');

  // Timer local inputs (Project is freely editable text like the task)
  const [description, setDescription] = useState(timer.description || '');
  const [projectNameInput, setProjectNameInput] = useState<string>(
    timer.projectName || currentUser.area
  );

  // Manual entry local inputs
  const [manualUserId, setManualUserId] = useState<string>(currentUser.id);
  const [manualDate, setManualDate] = useState(toISODateString(new Date()));
  const [manualStartTime, setManualStartTime] = useState('09:00');
  const [manualEndTime, setManualEndTime] = useState('13:00');
  const [manualDurationHours, setManualDurationHours] = useState('4');
  const [manualUseTimeRange, setManualUseTimeRange] = useState(true);
  const [manualDescription, setManualDescription] = useState('');
  const [manualProjectInput, setManualProjectInput] = useState<string>(currentUser.area);

  // Sync manualUserId when currentUser changes
  React.useEffect(() => {
    setManualUserId(currentUser.id);
  }, [currentUser.id]);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProject, setFilterProject] = useState('all');
  const [filterUser, setFilterUser] = useState('my_entries');

  // Team profiles panel toggle, area filter, date selection & view mode
  const todayStr = toISODateString(new Date());
  const currentWeekMonday = getMondayOfWeek(todayStr);
  const currentWeekStartStr = toISODateString(currentWeekMonday);
  const currentWeekEndStr = getWeekDays(currentWeekMonday)[6].dateStr;
  const yesterdayStr = (() => {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    return toISODateString(y);
  })();

  // Bottom entries list period filter (defaults to current week; updates automatically week by week)
  const [entriesPeriodMode, setEntriesPeriodMode] = useState<'week' | 'day' | 'month' | 'range' | 'all'>('week');
  const [entriesWeekDate, setEntriesWeekDate] = useState<string>(todayStr);
  const [entriesDayDate, setEntriesDayDate] = useState<string>(todayStr);
  const [entriesMonth, setEntriesMonth] = useState<string>(todayStr.slice(0, 7));
  const [entriesRangeStart, setEntriesRangeStart] = useState<string>(currentWeekStartStr);
  const [entriesRangeEnd, setEntriesRangeEnd] = useState<string>(todayStr);

  const [selectedPanelAreas, setSelectedPanelAreas] = useState<DepartmentArea[]>([]);
  const [showAreaFilterDropdown, setShowAreaFilterDropdown] = useState(false);
  const areaFilterDropdownRef = React.useRef<HTMLDivElement>(null);
  const [panelSelectedDate, setPanelSelectedDate] = useState<string>(todayStr);
  const [panelViewMode, setPanelViewMode] = useState<'day' | 'week'>('day');

  const togglePanelArea = (area: DepartmentArea) => {
    setSelectedPanelAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  React.useEffect(() => {
    if (!showAreaFilterDropdown) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        areaFilterDropdownRef.current &&
        !areaFilterDropdownRef.current.contains(event.target as Node)
      ) {
        setShowAreaFilterDropdown(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAreaFilterDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAreaFilterDropdown]);

  // Edit entry modal state
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);

  // Quick-view tasks modal state (supports logged-in user or any teammate from ranking)
  const [tasksModalUser, setTasksModalUser] = useState<User | null>(null);
  const [tasksModalScope, setTasksModalScope] = useState<'day' | 'week'>('day');

  React.useEffect(() => {
    if (!tasksModalUser) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTasksModalUser(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [tasksModalUser]);

  // Available unique project names for autocomplete datalist
  const allProjectNames = Array.from(
    new Set([
      ...COMMON_AREAS,
      ...projects.map((p) => p.name),
      ...entries.map((e) => e.projectName),
    ])
  ).filter(Boolean);

  // Dropdown state for top "Proyecto o Área" searchable combobox
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [pendingDeleteProjectId, setPendingDeleteProjectId] = useState<string | null>(null);
  const projectDropdownRef = React.useRef<HTMLDivElement>(null);
  const projectSearchInputRef = React.useRef<HTMLInputElement>(null);

  const normalizeSearch = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const customProjects = projects.filter(
    (p) => !COMMON_AREAS.includes(p.name as DepartmentArea)
  );
  const isSelectedCommonArea = COMMON_AREAS.includes(projectNameInput as DepartmentArea);
  const matchedCustomProject = customProjects.find((p) => p.name === projectNameInput);

  const normalizedProjectQuery = normalizeSearch(projectSearchQuery);
  const filteredAreas = normalizedProjectQuery
    ? COMMON_AREAS.filter((areaName) =>
        normalizeSearch(areaName).includes(normalizedProjectQuery)
      )
    : COMMON_AREAS;
  const filteredCustomProjects = normalizedProjectQuery
    ? customProjects.filter((p) =>
        normalizeSearch(p.name).includes(normalizedProjectQuery)
      )
    : customProjects;

  const trimmedProjectQuery = projectSearchQuery.trim();
  const hasExactMatch =
    Boolean(normalizedProjectQuery) &&
    (COMMON_AREAS.some((areaName) => normalizeSearch(areaName) === normalizedProjectQuery) ||
      customProjects.some((p) => normalizeSearch(p.name) === normalizedProjectQuery));

  const handleSelectProjectOption = (name: string) => {
    setProjectNameInput(name);
    setProjectSearchQuery('');
    setPendingDeleteProjectId(null);
    setShowProjectDropdown(false);
  };

  const handleConfirmDeleteProject = (project: Project) => {
    onDeleteProject?.(project.id);
    if (projectNameInput === project.name) {
      setProjectNameInput(currentUser.area);
    }
    setPendingDeleteProjectId(null);
  };

  const handleCreateCustomProject = () => {
    if (!trimmedProjectQuery) return;
    const existingArea = COMMON_AREAS.find(
      (a) => normalizeSearch(a) === normalizedProjectQuery
    );
    if (existingArea) {
      handleSelectProjectOption(existingArea);
      return;
    }
    const existingProj = customProjects.find(
      (p) => normalizeSearch(p.name) === normalizedProjectQuery
    );
    if (existingProj) {
      handleSelectProjectOption(existingProj.name);
      return;
    }

    if (onAddProject) {
      onAddProject({
        name: trimmedProjectQuery,
        area: currentUser.area,
        color: AREA_COLORS[currentUser.area] || '#5E47DF',
        budgetHours: 0,
        status: 'active',
      });
    }
    handleSelectProjectOption(trimmedProjectQuery);
  };

  // Dropdown state for Manual Entry "Proyecto o área" searchable combobox
  const [showManualProjectDropdown, setShowManualProjectDropdown] = useState(false);
  const [manualProjectSearchQuery, setManualProjectSearchQuery] = useState('');
  const [manualPendingDeleteProjectId, setManualPendingDeleteProjectId] = useState<string | null>(null);
  const manualProjectDropdownRef = React.useRef<HTMLDivElement>(null);
  const manualProjectSearchInputRef = React.useRef<HTMLInputElement>(null);

  const isManualSelectedCommonArea = COMMON_AREAS.includes(manualProjectInput as DepartmentArea);
  const matchedManualCustomProject = customProjects.find((p) => p.name === manualProjectInput);

  const normalizedManualProjectQuery = normalizeSearch(manualProjectSearchQuery);
  const filteredManualAreas = normalizedManualProjectQuery
    ? COMMON_AREAS.filter((areaName) =>
        normalizeSearch(areaName).includes(normalizedManualProjectQuery)
      )
    : COMMON_AREAS;
  const filteredManualCustomProjects = normalizedManualProjectQuery
    ? customProjects.filter((p) =>
        normalizeSearch(p.name).includes(normalizedManualProjectQuery)
      )
    : customProjects;

  const trimmedManualProjectQuery = manualProjectSearchQuery.trim();
  const hasManualExactMatch =
    Boolean(normalizedManualProjectQuery) &&
    (COMMON_AREAS.some((areaName) => normalizeSearch(areaName) === normalizedManualProjectQuery) ||
      customProjects.some((p) => normalizeSearch(p.name) === normalizedManualProjectQuery));

  const handleSelectManualProjectOption = (name: string) => {
    setManualProjectInput(name);
    setManualProjectSearchQuery('');
    setManualPendingDeleteProjectId(null);
    setShowManualProjectDropdown(false);
  };

  const handleConfirmDeleteManualProject = (project: Project) => {
    onDeleteProject?.(project.id);
    if (manualProjectInput === project.name) {
      const selectedManualUser = (allUsers && allUsers.length > 0 ? allUsers : [currentUser]).find(
        (u) => u.id === manualUserId
      );
      setManualProjectInput(selectedManualUser?.area || currentUser.area);
    }
    setManualPendingDeleteProjectId(null);
  };

  const handleCreateManualCustomProject = () => {
    if (!trimmedManualProjectQuery) return;
    const existingArea = COMMON_AREAS.find(
      (a) => normalizeSearch(a) === normalizedManualProjectQuery
    );
    if (existingArea) {
      handleSelectManualProjectOption(existingArea);
      return;
    }
    const existingProj = customProjects.find(
      (p) => normalizeSearch(p.name) === normalizedManualProjectQuery
    );
    if (existingProj) {
      handleSelectManualProjectOption(existingProj.name);
      return;
    }

    if (onAddProject) {
      const selectedManualUser = (allUsers && allUsers.length > 0 ? allUsers : [currentUser]).find(
        (u) => u.id === manualUserId
      );
      const targetArea = selectedManualUser?.area || currentUser.area;
      onAddProject({
        name: trimmedManualProjectQuery,
        area: targetArea,
        color: AREA_COLORS[targetArea] || '#5E47DF',
        budgetHours: 0,
        status: 'active',
      });
    }
    handleSelectManualProjectOption(trimmedManualProjectQuery);
  };

  // Sync inputs with running timer if any
  React.useEffect(() => {
    if (timer.isRunning) {
      setDescription(timer.description);
      setProjectNameInput(timer.projectName);
      setShowProjectDropdown(false);
      setProjectSearchQuery('');
      setPendingDeleteProjectId(null);
    }
  }, [timer.isRunning, timer.description, timer.projectName]);

  // Focus search box when dropdown opens; close on outside click or Escape
  React.useEffect(() => {
    if (!showProjectDropdown) return;
    const focusTimer = window.setTimeout(() => {
      projectSearchInputRef.current?.focus();
    }, 0);
    const handleClickOutside = (event: MouseEvent) => {
      if (
        projectDropdownRef.current &&
        !projectDropdownRef.current.contains(event.target as Node)
      ) {
        setShowProjectDropdown(false);
        setProjectSearchQuery('');
        setPendingDeleteProjectId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowProjectDropdown(false);
        setProjectSearchQuery('');
        setPendingDeleteProjectId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showProjectDropdown]);

  // Focus manual search box when dropdown opens; close on outside click or Escape
  React.useEffect(() => {
    if (!showManualProjectDropdown) return;
    const focusTimer = window.setTimeout(() => {
      manualProjectSearchInputRef.current?.focus();
    }, 0);
    const handleClickOutside = (event: MouseEvent) => {
      if (
        manualProjectDropdownRef.current &&
        !manualProjectDropdownRef.current.contains(event.target as Node)
      ) {
        setShowManualProjectDropdown(false);
        setManualProjectSearchQuery('');
        setManualPendingDeleteProjectId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowManualProjectDropdown(false);
        setManualProjectSearchQuery('');
        setManualPendingDeleteProjectId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showManualProjectDropdown]);

  const handleStart = () => {
    const finalProject = projectNameInput.trim() || currentUser.area;
    onStartTimer(
      finalProject,
      description.trim() || 'Actividad asignada'
    );
  };

  // List of all active users in the system
  const effectiveUsers = allUsers && allUsers.length > 0 ? allUsers : [currentUser];

  // Robust matcher: matches an entry by user ID, or by full name, or by first name
  const isUserEntry = (entry: TimeEntry, user: User): boolean => {
    if (entry.userId && user.id && entry.userId === user.id) return true;
    const entryName = (entry.userName || '').toLowerCase().trim();
    const targetName = (user.name || '').toLowerCase().trim();
    if (entryName && targetName) {
      if (entryName === targetName) return true;
      if (entryName.includes(targetName) || targetName.includes(entryName)) return true;
    }
    return false;
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const finalProject = manualProjectInput.trim() || currentUser.area;

    let durationMinutes = 0;
    if (manualUseTimeRange && manualStartTime && manualEndTime) {
      const [sh, sm] = manualStartTime.split(':').map(Number);
      const [eh, em] = manualEndTime.split(':').map(Number);
      const startTotal = sh * 60 + sm;
      const endTotal = eh * 60 + em;
      durationMinutes = endTotal >= startTotal ? endTotal - startTotal : 24 * 60 - startTotal + endTotal;
    } else {
      const hoursNum = parseFloat(manualDurationHours) || 0;
      durationMinutes = Math.round(hoursNum * 60);
    }

    if (durationMinutes <= 0) {
      durationMinutes = 60; // 1h fallback
    }

    const matchedProject = projects.find(
      (p) => p.name.toLowerCase() === finalProject.toLowerCase()
    );

    const chosenUser = effectiveUsers.find((u) => u.id === manualUserId) || currentUser;

    onAddManualEntry({
      userId: chosenUser.id,
      userName: chosenUser.name,
      userArea: chosenUser.area,
      projectId: matchedProject?.id || `proj-${Date.now()}`,
      projectName: finalProject,
      description: manualDescription.trim() || 'Registro de actividad',
      date: manualDate,
      startTime: manualUseTimeRange ? manualStartTime : undefined,
      endTime: manualUseTimeRange ? manualEndTime : undefined,
      durationMinutes,
    });

    // Reset manual form
    setManualDescription('');
  };

  // Metrics calculation for Today (Current active user)
  const todayEntriesAll = entries.filter((e) => e.date === todayStr);
  const myTodayEntries = todayEntriesAll.filter((e) => isUserEntry(e, currentUser));
  const myTodayMinutes = myTodayEntries.reduce((acc, e) => acc + (e.durationMinutes || 0), 0);
  const myTodayHours = minutesToDecimalHours(myTodayMinutes);
  const dailyGoalHours = 2; // Meta de 2 horas x día (10h semanales)
  const myDailyProgress = Math.min(100, Math.round((myTodayHours / dailyGoalHours) * 100));
  const isMyGoalMet = myTodayHours >= dailyGoalHours;

  // Panel compliance calculation based on selected date & view mode (Day: 2h, Week: 10h)
  const panelMonday = getMondayOfWeek(panelSelectedDate);
  const panelWeekDays = getWeekDays(panelMonday);
  const panelMondayStr = toISODateString(panelMonday);
  const panelSundayStr = panelWeekDays[6].dateStr;
  const targetGoalHours = panelViewMode === 'day' ? 2 : 10;

  const filteredPanelEntries = entries.filter((e) => {
    if (panelViewMode === 'day') {
      return e.date === panelSelectedDate;
    }
    return e.date >= panelMondayStr && e.date <= panelSundayStr;
  });

  // Team profiles stats calculation
  const teamUsersTodayStats = effectiveUsers.map((u) => {
    const userEntries = filteredPanelEntries.filter((e) => isUserEntry(e, u));
    const userMinutes = userEntries.reduce((acc, e) => acc + (e.durationMinutes || 0), 0);
    const userHours = minutesToDecimalHours(userMinutes);
    const userProgress = Math.min(100, Math.round((userHours / targetGoalHours) * 100));
    const isGoalMet = userHours >= targetGoalHours;

    // Check if user currently has an unsaved running timer
    const isLiveActiveUser =
      timer.isRunning &&
      isUserEntry(
        { userId: currentUser.id, userName: currentUser.name } as TimeEntry,
        u
      );
    const runningLiveSeconds = isLiveActiveUser ? timer.elapsedSeconds : 0;

    return {
      user: u,
      entriesCount: userEntries.length,
      minutes: userMinutes,
      hours: userHours,
      progress: userProgress,
      isGoalMet,
      hasRunningTimer: isLiveActiveUser && runningLiveSeconds > 0,
      runningLiveSeconds,
    };
  });

  // Totales generales del equipo para la vista seleccionada
  const teamTotalTodayMinutes = filteredPanelEntries.reduce((acc, e) => acc + (e.durationMinutes || 0), 0);
  const teamTotalTodayHours = minutesToDecimalHours(teamTotalTodayMinutes);
  const usersCompletedGoalCount = teamUsersTodayStats.filter((s) => s.isGoalMet).length;

  // Logged-in user (who signed in with legajo & password)
  const loggedInUser = authenticatedUser || currentUser;

  // Overall ranking sorted descending: most loaded hours first, fewest last
  const rankedAllUsersStats = [...teamUsersTodayStats].sort((a, b) => {
    if (b.minutes !== a.minutes) return b.minutes - a.minutes;
    if (b.runningLiveSeconds !== a.runningLiveSeconds) {
      return b.runningLiveSeconds - a.runningLiveSeconds;
    }
    return a.user.name.localeCompare(b.user.name, 'es');
  });

  const loggedInUserStat =
    rankedAllUsersStats.find((item) => item.user.id === loggedInUser.id) || {
      user: loggedInUser,
      entriesCount: 0,
      minutes: 0,
      hours: 0,
      progress: 0,
      isGoalMet: false,
      hasRunningTimer: false,
      runningLiveSeconds: 0,
    };

  const loggedInUserRank =
    rankedAllUsersStats.findIndex((item) => item.user.id === loggedInUser.id) + 1;

  // Full team ranking shown on the right side (includes all users, filtered by selected areas, ordered descending)
  const rankingUsers = rankedAllUsersStats.filter((item) => {
    if (selectedPanelAreas.length > 0 && !selectedPanelAreas.includes(item.user.area)) {
      return false;
    }
    return true;
  });

  // Active period bounds for bottom entries list
  const entriesWeekMonday = getMondayOfWeek(entriesWeekDate || todayStr);
  const entriesWeekStartStr = toISODateString(entriesWeekMonday);
  const entriesWeekEndStr = getWeekDays(entriesWeekMonday)[6].dateStr;
  const isViewingCurrentWeek =
    entriesPeriodMode === 'week' && entriesWeekStartStr === currentWeekStartStr;

  const shiftEntriesWeek = (deltaWeeks: number) => {
    const d = new Date(entriesWeekMonday);
    d.setDate(d.getDate() + deltaWeeks * 7);
    setEntriesWeekDate(toISODateString(d));
  };

  const normalizedRangeStart =
    entriesRangeStart && entriesRangeEnd && entriesRangeStart > entriesRangeEnd
      ? entriesRangeEnd
      : entriesRangeStart;
  const normalizedRangeEnd =
    entriesRangeStart && entriesRangeEnd && entriesRangeStart > entriesRangeEnd
      ? entriesRangeStart
      : entriesRangeEnd;

  const formatMonthLabel = (monthStr: string) => {
    const [year, month] = monthStr.split('-').map(Number);
    if (!year || !month) return monthStr;
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  };

  const entriesPeriodLabel = (() => {
    switch (entriesPeriodMode) {
      case 'day':
        return `${entriesDayDate === todayStr ? 'Hoy · ' : entriesDayDate === yesterdayStr ? 'Ayer · ' : ''}${formatDateSpanish(entriesDayDate)}`;
      case 'week':
        return `${isViewingCurrentWeek ? 'Semana actual: ' : 'Semana: '}${formatDateSpanish(entriesWeekStartStr)} al ${formatDateSpanish(entriesWeekEndStr)}`;
      case 'month':
        return `Mes: ${formatMonthLabel(entriesMonth)}`;
      case 'range':
        return `Rango: ${normalizedRangeStart ? formatDateSpanish(normalizedRangeStart) : 'Inicio'} al ${normalizedRangeEnd ? formatDateSpanish(normalizedRangeEnd) : 'Hoy'}`;
      case 'all':
        return 'Histórico completo (todos los registros guardados)';
    }
  })();

  // Filtered entries list (weekly by default; older records stay saved and viewable via period filters)
  const filteredEntries = entries.filter((entry) => {
    let matchesPeriod = true;
    if (entriesPeriodMode === 'day') {
      matchesPeriod = entry.date === entriesDayDate;
    } else if (entriesPeriodMode === 'week') {
      matchesPeriod = entry.date >= entriesWeekStartStr && entry.date <= entriesWeekEndStr;
    } else if (entriesPeriodMode === 'month') {
      matchesPeriod = entry.date.startsWith(entriesMonth);
    } else if (entriesPeriodMode === 'range') {
      const afterStart = !normalizedRangeStart || entry.date >= normalizedRangeStart;
      const beforeEnd = !normalizedRangeEnd || entry.date <= normalizedRangeEnd;
      matchesPeriod = afterStart && beforeEnd;
    }

    const matchesSearch =
      entry.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.userArea.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesProject =
      filterProject === 'all' ||
      entry.projectName.toLowerCase() === filterProject.toLowerCase();
    const matchesUser =
      filterUser === 'all' ||
      (filterUser === 'my_entries' && isUserEntry(entry, currentUser)) ||
      (effectiveUsers.find((u) => u.id === filterUser)
        ? isUserEntry(entry, effectiveUsers.find((u) => u.id === filterUser)!)
        : entry.userId === filterUser);
    return matchesPeriod && matchesSearch && matchesProject && matchesUser;
  });

  const filteredEntriesTotalMinutes = filteredEntries.reduce(
    (acc, e) => acc + (e.durationMinutes || 0),
    0
  );

  // Group entries by date descending
  const groupedEntries = filteredEntries.reduce<Record<string, TimeEntry[]>>((acc, entry) => {
    if (!acc[entry.date]) {
      acc[entry.date] = [];
    }
    acc[entry.date].push(entry);
    return acc;
  }, {});

  const sortedDates = Object.keys(groupedEntries).sort((a, b) => b.localeCompare(a));
  const projectMap = new Map(projects.map((p) => [p.name.toLowerCase(), p]));

  const handleContinueEntry = (entry: TimeEntry) => {
    setDescription(entry.description);
    setProjectNameInput(entry.projectName);
    onStartTimer(entry.projectName, entry.description);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Top Banner / Mode Switch — Wohrx V6 editorial header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#8F9193]/25 dark:border-[#8F9193]/22">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="wohrx-heading-mark" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-[#003F9B] dark:text-[#FFFAF8]">
              Control de tiempo
            </h1>
          </div>
          <p className="text-sm text-[#5C5E60] dark:text-[#A9ABAE] mt-1 pl-4">
            Seleccioná, buscá o creá un proyecto o área para registrar tu jornada.
          </p>
        </div>

        {/* Mode switcher tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#8F9193]/12 dark:bg-[#1B1A20] border border-[#8F9193]/20 dark:border-[#8F9193]/22 rounded-lg self-start sm:self-auto">
          <button
            onClick={() => setActiveMode('timer')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'timer'
                ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
                : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
            }`}
          >
            Temporizador en vivo
          </button>
          <button
            onClick={() => setActiveMode('manual')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'manual'
                ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
                : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
            }`}
          >
            Entrada manual
          </button>
        </div>
      </div>

      {/* Main Tracker Card (Hero funcional) */}
      {activeMode === 'timer' ? (
        <div
          className={`relative z-20 rounded-xl transition-all ${
            timer.isRunning
              ? 'bg-[#D2DFEF] dark:bg-[#132D57] border border-[#003F9B]/55 dark:border-[#003F9B]/80 shadow-lg'
              : 'bg-[#DFE7F4] dark:bg-[#102445] border border-[#003F9B]/40 dark:border-[#003F9B]/65 shadow-md'
          }`}
        >
          {/* Official Wohrx Azul Top Strip */}
          <div className="h-1 w-full rounded-t-xl bg-[#003F9B]" />

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-4">
              {/* Task Description */}
              <div className="flex-1">
                <label className="block text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] mb-1.5">
                  ¿En qué tarea estás trabajando ahora?
                </label>
                <input
                  type="text"
                  placeholder="Ej. Rediseño del banner de campaña, revisión de servidores, selección inicial de candidatos..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={timer.isRunning}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#003F9B]/26 dark:border-[#003F9B]/40 rounded-lg text-[#141313] dark:text-[#FFFAF8] placeholder:text-[#8F9193] hover:border-[#003F9B]/50 focus:outline-none focus:ring-2 focus:ring-[#003F9B]/22 focus:border-[#003F9B] dark:focus:border-[#003F9B] disabled:opacity-75 transition-colors"
                />
              </div>

              {/* Project / Area searchable dropdown (Areas, Projects, and custom creation) */}
              <div className="w-full lg:w-72 relative" ref={projectDropdownRef}>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="project-area-dropdown"
                    className="text-xs font-semibold text-[#141313] dark:text-[#FFFAF8]"
                  >
                    Proyecto o área
                  </label>
                  <span className="text-[11px] text-[#5C5E60] dark:text-[#A9ABAE]">
                    Elegí, buscá o creá
                  </span>
                </div>
                <button
                  id="project-area-dropdown"
                  type="button"
                  disabled={timer.isRunning}
                  aria-haspopup="listbox"
                  aria-expanded={showProjectDropdown}
                  onClick={() => {
                    setShowProjectDropdown((prev) => {
                      if (prev) {
                        setProjectSearchQuery('');
                        setPendingDeleteProjectId(null);
                      }
                      return !prev;
                    });
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#003F9B]/26 dark:border-[#003F9B]/40 rounded-lg text-[#141313] dark:text-[#FFFAF8] hover:border-[#003F9B]/55 focus:outline-none focus:ring-2 focus:ring-[#003F9B]/22 focus:border-[#003F9B] dark:focus:border-[#003F9B] disabled:opacity-75 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {projectNameInput ? (
                      isSelectedCommonArea ? (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${getAreaStyle(projectNameInput).dotClass}`}
                        />
                      ) : matchedCustomProject ? (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: matchedCustomProject.color }}
                        />
                      ) : (
                        <span className="w-2 h-2 rounded-full shrink-0 bg-[#8F9193]" />
                      )
                    ) : null}
                    <span className="truncate font-medium">
                      {projectNameInput || 'Seleccioná un área o proyecto'}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5C5E60] dark:text-[#A9ABAE] shrink-0 transition-transform ${
                      showProjectDropdown ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showProjectDropdown && !timer.isRunning && (
                  <div
                    role="listbox"
                    aria-label="Proyecto o Área"
                    className="absolute left-0 right-0 mt-1.5 z-40 bg-[#FFFAF8] dark:bg-[#1B1A20] border border-[#003F9B]/28 dark:border-[#003F9B]/40 rounded-xl shadow-lg overflow-hidden"
                  >
                    {/* Manual search input */}
                    <div className="p-2 border-b border-[#8F9193]/20 dark:border-[#8F9193]/22 bg-[#FFFAF8] dark:bg-[#222128]/70">
                      <div className="relative flex items-center">
                        <Search className="w-3.5 h-3.5 text-[#8F9193] absolute left-2.5 pointer-events-none" />
                        <input
                          ref={projectSearchInputRef}
                          type="text"
                          value={projectSearchQuery}
                          onChange={(e) => setProjectSearchQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (filteredAreas.length === 1 && filteredCustomProjects.length === 0 && !trimmedProjectQuery) {
                                handleSelectProjectOption(filteredAreas[0]);
                              } else if (trimmedProjectQuery && !hasExactMatch) {
                                handleCreateCustomProject();
                              } else if (filteredAreas.length > 0 && filteredCustomProjects.length === 0) {
                                handleSelectProjectOption(filteredAreas[0]);
                              } else if (filteredCustomProjects.length > 0 && filteredAreas.length === 0) {
                                handleSelectProjectOption(filteredCustomProjects[0].name);
                              }
                            }
                          }}
                          placeholder="Buscar o crear nuevo..."
                          className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#FFFAF8] dark:bg-[#141313]/80 border border-[#003F9B]/26 dark:border-[#003F9B]/40 rounded-lg text-[#141313] dark:text-[#FFFAF8] placeholder:text-[#8F9193] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/22 focus:border-[#003F9B]"
                        />
                        {projectSearchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setProjectSearchQuery('');
                              projectSearchInputRef.current?.focus();
                            }}
                            aria-label="Limpiar búsqueda"
                            className="absolute right-2 text-[#8F9193] hover:text-[#141313] dark:hover:text-[#FFFAF8] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-64 overflow-y-auto py-1.5">
                      {filteredAreas.length > 0 && (
                        <>
                          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8F9193]">
                            Áreas
                          </div>
                          {filteredAreas.map((areaName) => {
                            const areaStyle = getAreaStyle(areaName);
                            const isSelected = projectNameInput === areaName;
                            return (
                              <button
                                key={areaName}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelectProjectOption(areaName)}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#003F9B]/12 dark:bg-[#003F9B]/30 text-[#141313] dark:text-[#FFFAF8] font-semibold'
                                    : 'text-[#141313] dark:text-[#FFFAF8]/90 hover:bg-[#003F9B]/[0.06] dark:hover:bg-[#003F9B]/20'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${areaStyle.dotClass}`}
                                  />
                                  <span className="truncate">{areaName}</span>
                                </span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-[#003F9B] dark:text-[#93C5FD] shrink-0" />}
                              </button>
                            );
                          })}
                        </>
                      )}

                      {filteredCustomProjects.length > 0 && (
                        <>
                          {filteredAreas.length > 0 && (
                            <div className="my-1 border-t border-[#8F9193]/20 dark:border-[#8F9193]/22" />
                          )}
                          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8F9193]">
                            Proyectos
                          </div>
                          {filteredCustomProjects.map((p) => {
                            const isSelected = projectNameInput === p.name;
                            const isPendingDelete = pendingDeleteProjectId === p.id;
                            return (
                              <div
                                key={p.id}
                                className={`group w-full flex items-center justify-between gap-1 px-3 py-1.5 text-xs transition-colors ${
                                  isPendingDelete
                                    ? 'bg-[#003F9B]/15 dark:bg-[#003F9B]/35'
                                    : isSelected
                                      ? 'bg-[#003F9B]/12 dark:bg-[#003F9B]/30 text-[#141313] dark:text-[#FFFAF8] font-semibold'
                                      : 'text-[#141313] dark:text-[#FFFAF8]/90 hover:bg-[#003F9B]/[0.06] dark:hover:bg-[#003F9B]/20'
                                }`}
                              >
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => handleSelectProjectOption(p.name)}
                                  className="flex-1 flex items-center gap-2 min-w-0 py-0.5 text-left cursor-pointer"
                                >
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: p.color }}
                                  />
                                  <span className="truncate">{p.name}</span>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  {isPendingDelete ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleConfirmDeleteProject(p);
                                        }}
                                        className="px-1.5 py-0.5 rounded bg-[#003F9B] hover:brightness-95 text-[#FFFAF8] text-[10px] font-semibold transition-all cursor-pointer"
                                      >
                                        Borrar
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Cancelar borrado"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPendingDeleteProjectId(null);
                                        }}
                                        className="p-0.5 rounded text-[#8F9193] hover:text-[#141313] dark:hover:text-[#FFFAF8] cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      {isSelected && <Check className="w-3.5 h-3.5 text-[#003F9B] dark:text-[#93C5FD] shrink-0" />}
                                      {onDeleteProject && (
                                        <button
                                          type="button"
                                          title={`Borrar proyecto "${p.name}"`}
                                          aria-label={`Borrar proyecto ${p.name}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setPendingDeleteProjectId(p.id);
                                          }}
                                          className="p-1 rounded text-[#8F9193] hover:text-[#003F9B] dark:hover:text-[#93C5FD] hover:bg-[#003F9B]/10 transition-colors cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </>
                      )}

                      {filteredAreas.length === 0 && filteredCustomProjects.length === 0 && (
                        <div className="px-3 py-2.5 text-xs text-[#8F9193] text-center">
                          No se encontraron áreas ni proyectos.
                        </div>
                      )}

                      {trimmedProjectQuery && !hasExactMatch && (
                        <>
                          <div className="my-1 border-t border-[#8F9193]/20 dark:border-[#8F9193]/22" />
                          <button
                            type="button"
                            onClick={handleCreateCustomProject}
                            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#003F9B] dark:text-[#93C5FD] hover:bg-[#003F9B]/10 dark:hover:bg-[#003F9B]/25 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              Crear &ldquo;{trimmedProjectQuery}&rdquo;
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Timer Display */}
              <div className="flex items-center justify-between lg:justify-end gap-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#003F9B]/22 dark:border-[#003F9B]/30">
                <div className="text-left lg:text-right">
                  <span
                    className={`block text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight ${
                      timer.isRunning
                        ? timer.isPaused
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#003F9B] dark:text-[#93C5FD]'
                        : 'text-[#141313] dark:text-[#FFFAF8]'
                    }`}
                  >
                    {formatSecondsToDigital(timer.elapsedSeconds)}
                  </span>
                  <span
                    className={`text-[11px] font-semibold block mt-0.5 ${
                      timer.isRunning
                        ? timer.isPaused
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#003F9B] dark:text-[#93C5FD]'
                        : 'text-[#5C5E60] dark:text-[#A9ABAE]'
                    }`}
                  >
                    {timer.isRunning
                      ? timer.isPaused
                        ? 'En pausa'
                        : 'Grabando tiempo'
                      : 'Listo para iniciar'}
                  </span>
                </div>

                {/* Action Controls */}
                <div className="flex items-center gap-2">
                  {!timer.isRunning ? (
                    <button
                      onClick={handleStart}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold text-[#FFFAF8] bg-[#003F9B] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#003F9B]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFAF8] dark:focus-visible:ring-offset-[#141313] shadow-md transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Iniciar</span>
                    </button>
                  ) : (
                    <>
                      {timer.isPaused ? (
                        <button
                          onClick={onResumeTimer}
                          className="p-2.5 rounded-lg text-[#FFFAF8] bg-[#003F9B] hover:brightness-95 shadow-sm transition-all cursor-pointer"
                          title="Reanudar temporizador"
                        >
                          <Play className="w-5 h-5 fill-current" />
                        </button>
                      ) : (
                        <button
                          onClick={onPauseTimer}
                          className="p-2.5 rounded-lg text-[#003F9B] dark:text-[#93C5FD] bg-[#FFFAF8]/85 dark:bg-[#141313]/65 border border-[#003F9B]/35 dark:border-[#003F9B]/50 hover:bg-[#FFFAF8] dark:hover:bg-[#141313]/85 transition-colors cursor-pointer"
                          title="Pausar temporizador"
                        >
                          <Pause className="w-5 h-5 fill-current" />
                        </button>
                      )}

                      <button
                        onClick={onStopTimer}
                        className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-bold text-[#FFFAF8] bg-[#003F9B] hover:brightness-95 shadow-md transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
                        title="Guardar registro en la planilla"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        <span>Guardar</span>
                      </button>

                      <button
                        onClick={onDiscardTimer}
                        className="p-2.5 rounded-lg text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#003F9B] dark:hover:text-[#93C5FD] hover:bg-[#003F9B]/10 transition-colors cursor-pointer"
                        title="Descartar tiempo sin guardar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Manual Entry Form — Wohrx V6 flat Magenta surface & airy 3-row hierarchy */
        <form
          onSubmit={handleSaveManual}
          className="relative z-20 bg-[#FFE4EF] dark:bg-[#4C1A2E] border border-[#FF3282]/40 dark:border-[#FF3282]/65 shadow-md rounded-xl"
        >
          <div className="h-1 w-full rounded-t-xl bg-[#FF3282]" />

          <div className="p-5 sm:p-6 space-y-5">
            {/* Row 1: Who & When */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Colaborador / Perfil */}
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] mb-1.5">
                  Colaborador / Perfil
                </label>
                <select
                  value={manualUserId}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setManualUserId(uid);
                    const found = effectiveUsers.find((u) => u.id === uid);
                    if (found) {
                      setManualProjectInput(found.area);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] hover:border-[#FF3282]/50 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors"
                >
                  {effectiveUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.area}) {u.id === currentUser.id ? '· (Vos)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fecha de Trabajo */}
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] mb-1.5">
                  Fecha de trabajo
                </label>
                <input
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] tabular-nums hover:border-[#FF3282]/50 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors"
                />
              </div>

              {/* Rango Horario / Duración */}
              <div className="md:col-span-4">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] whitespace-nowrap">
                    {manualUseTimeRange ? 'Rango horario' : 'Duración (horas)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualUseTimeRange(!manualUseTimeRange)}
                    className="text-[11px] font-semibold text-[#FF3282] dark:text-[#FF3282] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {manualUseTimeRange ? 'Usar duración' : 'Usar inicio/fin'}
                  </button>
                </div>

                {manualUseTimeRange ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={manualStartTime}
                      onChange={(e) => setManualStartTime(e.target.value)}
                      required
                      className="flex-1 min-w-0 px-2.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] font-mono tabular-nums hover:border-[#FF3282]/50 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors"
                    />
                    <span className="text-[#5C5E60] dark:text-[#A9ABAE] text-xs font-medium shrink-0">a</span>
                    <input
                      type="time"
                      value={manualEndTime}
                      onChange={(e) => setManualEndTime(e.target.value)}
                      required
                      className="flex-1 min-w-0 px-2.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] font-mono tabular-nums hover:border-[#FF3282]/50 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors"
                    />
                  </div>
                ) : (
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="24"
                    placeholder="Ej. 4"
                    value={manualDurationHours}
                    onChange={(e) => setManualDurationHours(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] font-mono tabular-nums hover:border-[#FF3282]/50 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors"
                  />
                )}
              </div>
            </div>

            {/* Row 2: Project / Area searchable dropdown (same behavior as Temporizador en Vivo) */}
            <div className="space-y-1.5 relative" ref={manualProjectDropdownRef}>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="manual-project-area-dropdown"
                  className="text-xs font-semibold text-[#141313] dark:text-[#FFFAF8]"
                >
                  Proyecto o área
                </label>
                <span className="text-[11px] text-[#5C5E60] dark:text-[#A9ABAE]">
                  Elegí, buscá o creá
                </span>
              </div>

              <button
                id="manual-project-area-dropdown"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={showManualProjectDropdown}
                onClick={() => {
                  setShowManualProjectDropdown((prev) => {
                    if (prev) {
                      setManualProjectSearchQuery('');
                      setManualPendingDeleteProjectId(null);
                    }
                    return !prev;
                  });
                }}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] hover:border-[#FF3282]/55 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  {manualProjectInput ? (
                    isManualSelectedCommonArea ? (
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${getAreaStyle(manualProjectInput).dotClass}`}
                      />
                    ) : matchedManualCustomProject ? (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: matchedManualCustomProject.color }}
                      />
                    ) : (
                      <span className="w-2 h-2 rounded-full shrink-0 bg-[#8F9193]" />
                    )
                  ) : null}
                  <span className={`truncate font-medium ${manualProjectInput ? '' : 'text-[#8F9193]'}`}>
                    {manualProjectInput || 'Seleccioná un área o proyecto'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#5C5E60] dark:text-[#A9ABAE] shrink-0 transition-transform ${
                    showManualProjectDropdown ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showManualProjectDropdown && (
                <div
                  role="listbox"
                  aria-label="Proyecto o área"
                  className="absolute left-0 right-0 mt-1.5 z-40 bg-[#FFFAF8] dark:bg-[#1B1A20] border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-xl shadow-lg overflow-hidden"
                >
                  {/* Manual search input */}
                  <div className="p-2 border-b border-[#8F9193]/20 dark:border-[#8F9193]/22 bg-[#FFFAF8] dark:bg-[#222128]/70">
                    <div className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-[#8F9193] absolute left-2.5 pointer-events-none" />
                      <input
                        ref={manualProjectSearchInputRef}
                        type="text"
                        value={manualProjectSearchQuery}
                        onChange={(e) => setManualProjectSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (
                              filteredManualAreas.length === 1 &&
                              filteredManualCustomProjects.length === 0 &&
                              !trimmedManualProjectQuery
                            ) {
                              handleSelectManualProjectOption(filteredManualAreas[0]);
                            } else if (trimmedManualProjectQuery && !hasManualExactMatch) {
                              handleCreateManualCustomProject();
                            } else if (
                              filteredManualAreas.length > 0 &&
                              filteredManualCustomProjects.length === 0
                            ) {
                              handleSelectManualProjectOption(filteredManualAreas[0]);
                            } else if (
                              filteredManualCustomProjects.length > 0 &&
                              filteredManualAreas.length === 0
                            ) {
                              handleSelectManualProjectOption(filteredManualCustomProjects[0].name);
                            }
                          }
                        }}
                        placeholder="Buscar o crear nuevo..."
                        className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#FFFAF8] dark:bg-[#141313]/80 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] placeholder:text-[#8F9193] focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282]"
                      />
                      {manualProjectSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualProjectSearchQuery('');
                            manualProjectSearchInputRef.current?.focus();
                          }}
                          aria-label="Limpiar búsqueda"
                          className="absolute right-2 text-[#8F9193] hover:text-[#141313] dark:hover:text-[#FFFAF8] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto py-1.5">
                    {filteredManualAreas.length > 0 && (
                      <>
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8F9193]">
                          Áreas
                        </div>
                        {filteredManualAreas.map((areaName) => {
                          const areaStyle = getAreaStyle(areaName);
                          const isSelected = manualProjectInput === areaName;
                          return (
                            <button
                              key={areaName}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => handleSelectManualProjectOption(areaName)}
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#FF3282]/12 dark:bg-[#FF3282]/22 text-[#141313] dark:text-[#FFFAF8] font-semibold'
                                  : 'text-[#141313] dark:text-[#FFFAF8]/90 hover:bg-[#FF3282]/[0.06] dark:hover:bg-[#FF3282]/12'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${areaStyle.dotClass}`}
                                />
                                <span className="truncate">{areaName}</span>
                              </span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#FF3282] shrink-0" />}
                            </button>
                          );
                        })}
                      </>
                    )}

                    {filteredManualCustomProjects.length > 0 && (
                      <>
                        {filteredManualAreas.length > 0 && (
                          <div className="my-1 border-t border-[#8F9193]/20 dark:border-[#8F9193]/22" />
                        )}
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8F9193]">
                          Proyectos
                        </div>
                        {filteredManualCustomProjects.map((p) => {
                          const isSelected = manualProjectInput === p.name;
                          const isPendingDelete = manualPendingDeleteProjectId === p.id;
                          return (
                            <div
                              key={p.id}
                              className={`group w-full flex items-center justify-between gap-1 px-3 py-1.5 text-xs transition-colors ${
                                isPendingDelete
                                  ? 'bg-[#FF3282]/15 dark:bg-[#FF3282]/28'
                                  : isSelected
                                    ? 'bg-[#FF3282]/12 dark:bg-[#FF3282]/22 text-[#141313] dark:text-[#FFFAF8] font-semibold'
                                    : 'text-[#141313] dark:text-[#FFFAF8]/90 hover:bg-[#FF3282]/[0.06] dark:hover:bg-[#FF3282]/12'
                              }`}
                            >
                              <button
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelectManualProjectOption(p.name)}
                                className="flex-1 flex items-center gap-2 min-w-0 py-0.5 text-left cursor-pointer"
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: p.color }}
                                />
                                <span className="truncate">{p.name}</span>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                {isPendingDelete ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleConfirmDeleteManualProject(p);
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-[#FF3282] hover:brightness-95 text-[#FFFAF8] text-[10px] font-semibold transition-all cursor-pointer"
                                    >
                                      Borrar
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="Cancelar borrado"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setManualPendingDeleteProjectId(null);
                                      }}
                                      className="p-0.5 rounded text-[#8F9193] hover:text-[#141313] dark:hover:text-[#FFFAF8] cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-[#FF3282] shrink-0" />}
                                    {onDeleteProject && (
                                      <button
                                        type="button"
                                        title={`Borrar proyecto "${p.name}"`}
                                        aria-label={`Borrar proyecto ${p.name}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setManualPendingDeleteProjectId(p.id);
                                        }}
                                        className="p-1 rounded text-[#8F9193] hover:text-[#FF3282] hover:bg-[#FF3282]/10 transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}

                    {filteredManualAreas.length === 0 && filteredManualCustomProjects.length === 0 && (
                      <div className="px-3 py-2.5 text-xs text-[#8F9193] text-center">
                        No se encontraron áreas ni proyectos.
                      </div>
                    )}

                    {trimmedManualProjectQuery && !hasManualExactMatch && (
                      <>
                        <div className="my-1 border-t border-[#8F9193]/20 dark:border-[#8F9193]/22" />
                        <button
                          type="button"
                          onClick={handleCreateManualCustomProject}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#FF3282] hover:bg-[#FF3282]/10 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            Crear &ldquo;{trimmedManualProjectQuery}&rdquo;
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Row 3: Description & Primary Action */}
            <div className="pt-4 border-t border-[#FF3282]/22 dark:border-[#FF3282]/25 flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] mb-1.5">
                  Descripción de la tarea
                </label>
                <input
                  type="text"
                  placeholder="Detallá brevemente la tarea realizada..."
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFAF8]/88 dark:bg-[#141313]/65 border border-[#FF3282]/28 dark:border-[#FF3282]/30 rounded-lg text-[#141313] dark:text-[#FFFAF8] placeholder:text-[#8F9193] hover:border-[#FF3282]/50 focus:outline-none focus:ring-2 focus:ring-[#FF3282]/25 focus:border-[#FF3282] dark:focus:border-[#FF3282] transition-colors"
                />
              </div>

              <button
                type="submit"
                className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-bold text-[#FFFAF8] bg-[#FF3282] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3282]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFAF8] dark:focus-visible:ring-offset-[#141313] shadow-md transition-all cursor-pointer active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Guardar registro</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* PANEL DE CUMPLIMIENTO POR PERFIL */}
      <div className="bg-[#FFFAF8] dark:bg-[#1B1A20]/90 dark:backdrop-blur-md border border-[#8F9193]/25 dark:border-[#8F9193]/22 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="space-y-3 border-b border-[#8F9193]/20 dark:border-[#8F9193]/20 pb-4">
            {/* Row 1: Title + Date/Mode Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#003F9B] dark:text-[#FF3282]" />
                  <h3 className="text-sm font-bold text-[#141313] dark:text-[#FFFAF8]">
                    Panel de cumplimiento por perfil ({panelViewMode === 'day' ? 'meta: 2 h diarias' : 'meta: 10 h semanales'})
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1">
                  {panelViewMode === 'day' ? (
                    <>
                      Fecha: <strong className="text-[#141313] dark:text-[#FFFAF8] capitalize">{formatDateSpanish(panelSelectedDate)}</strong>
                      {panelSelectedDate === todayStr ? ' (Hoy)' : panelSelectedDate === yesterdayStr ? ' (Ayer)' : ''} · Meta individual: 2 horas por día
                    </>
                  ) : (
                    <>
                      Semana del <strong className="text-[#141313] dark:text-[#FFFAF8]">{formatDateSpanish(panelMondayStr)}</strong> al <strong className="text-[#141313] dark:text-[#FFFAF8]">{formatDateSpanish(panelSundayStr)}</strong> · Meta individual: 10 horas semanales
                    </>
                  )}
                </p>
              </div>

              {/* Time Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center p-0.5 bg-[#F1F4FA] dark:bg-[#141313]/80 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setPanelViewMode('day')}
                    className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer whitespace-nowrap ${
                      panelViewMode === 'day'
                        ? 'bg-white dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] shadow-2xs dark:border dark:border-[#003F9B]/60 font-bold'
                        : 'text-slate-600 dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
                    }`}
                  >
                    Día (2h)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelViewMode('week')}
                    className={`px-3 py-1 rounded-md font-medium transition-all cursor-pointer whitespace-nowrap ${
                      panelViewMode === 'week'
                        ? 'bg-white dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] shadow-2xs dark:border dark:border-[#003F9B]/60 font-bold'
                        : 'text-slate-600 dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
                    }`}
                  >
                    Semana (10h)
                  </button>
                </div>

                {panelViewMode === 'day' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPanelSelectedDate(todayStr)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer border whitespace-nowrap ${
                        panelSelectedDate === todayStr
                          ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/35 border-[#003F9B]/40 dark:border-[#003F9B]/70 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                          : 'bg-[#F8FAFD] dark:bg-[#141313]/75 border-[#E3E8F2] dark:border-[#8F9193]/25 text-slate-600 dark:text-[#D1D3D5] hover:border-[#003F9B]/35 dark:hover:border-[#5E47DF]/55'
                      }`}
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanelSelectedDate(yesterdayStr)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer border whitespace-nowrap ${
                        panelSelectedDate === yesterdayStr
                          ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/35 border-[#003F9B]/40 dark:border-[#003F9B]/70 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                          : 'bg-[#F8FAFD] dark:bg-[#141313]/75 border-[#E3E8F2] dark:border-[#8F9193]/25 text-slate-600 dark:text-[#D1D3D5] hover:border-[#003F9B]/35 dark:hover:border-[#5E47DF]/55'
                      }`}
                    >
                      Ayer
                    </button>

                    <input
                      type="date"
                      value={panelSelectedDate}
                      onChange={(e) => e.target.value && setPanelSelectedDate(e.target.value)}
                      title="Seleccionar otra fecha para revisar cumplimiento"
                      className="px-2.5 py-1 text-xs bg-[#F8FAFD] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-md text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                    />
                  </div>
                )}

                {/* Multi-select Area Filter Dropdown */}
                <div className="relative" ref={areaFilterDropdownRef}>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={showAreaFilterDropdown}
                    onClick={() => setShowAreaFilterDropdown((prev) => !prev)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap max-w-[240px] ${
                      selectedPanelAreas.length > 0
                        ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/35 border-[#003F9B]/40 dark:border-[#003F9B]/70 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                        : 'bg-[#F8FAFD] dark:bg-[#141313]/75 border-[#E3E8F2] dark:border-[#8F9193]/25 text-slate-700 dark:text-[#FFFAF8] hover:border-[#003F9B]/40 dark:hover:border-[#5E47DF]/55'
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    {selectedPanelAreas.length === 0 ? (
                      <span className="truncate">Filtrar área: Todas</span>
                    ) : selectedPanelAreas.length === 1 ? (
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${getAreaStyle(selectedPanelAreas[0]).dotClass}`}
                        />
                        <span className="truncate">{selectedPanelAreas[0]}</span>
                      </span>
                    ) : (
                      <span className="truncate">
                        {selectedPanelAreas.length} áreas seleccionadas
                      </span>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform ${
                        showAreaFilterDropdown ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showAreaFilterDropdown && (
                    <div
                      role="listbox"
                      aria-multiselectable="true"
                      aria-label="Filtrar por área"
                      className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-72 z-20 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl shadow-lg overflow-hidden"
                    >
                      <div className="py-1.5">
                        <button
                          type="button"
                          role="option"
                          aria-selected={selectedPanelAreas.length === 0}
                          onClick={() => setSelectedPanelAreas([])}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer ${
                            selectedPanelAreas.length === 0
                              ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                              : 'text-slate-700 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#5E47DF]/15'
                          }`}
                        >
                          <span>Todas las áreas</span>
                          {selectedPanelAreas.length === 0 && (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </button>

                        <div className="my-1 border-t border-[#E3E8F2] dark:border-[#8F9193]/20" />

                        <div className="max-h-60 overflow-y-auto">
                          {DEPARTMENT_AREAS.map((area) => {
                            const isChecked = selectedPanelAreas.includes(area);
                            const areaStyle = getAreaStyle(area);
                            return (
                              <button
                                key={area}
                                type="button"
                                role="option"
                                aria-selected={isChecked}
                                onClick={() => togglePanelArea(area)}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors cursor-pointer ${
                                  isChecked
                                    ? 'bg-[#003F9B]/8 dark:bg-[#003F9B]/30 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                                    : 'text-slate-700 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#5E47DF]/15'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                      isChecked
                                        ? 'bg-[#003F9B] border-[#003F9B] text-white'
                                        : 'border-slate-300 dark:border-[#8F9193]/40 bg-white dark:bg-[#141313]/75'
                                    }`}
                                  >
                                    {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                  </span>
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${areaStyle.dotClass}`}
                                  />
                                  <span className="truncate text-left">{area}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {selectedPanelAreas.length > 0 && (
                        <div className="px-3 py-2 border-t border-[#E3E8F2] dark:border-[#8F9193]/20 bg-[#F8FAFD] dark:bg-[#141313]/75 flex items-center justify-between text-[11px]">
                          <button
                            type="button"
                            onClick={() => setSelectedPanelAreas([])}
                            className="text-slate-500 dark:text-[#A9ABAE] hover:text-rose-600 dark:hover:text-[#FF3282] font-medium cursor-pointer"
                          >
                            Limpiar
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAreaFilterDropdown(false)}
                            className="px-2.5 py-1 rounded-md bg-[#003F9B] hover:bg-[#00327D] text-white font-semibold cursor-pointer"
                          >
                            Listo
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Two-column layout: Left = Logged-in user's progress only, Right = Ranking (descending hours) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* RIGHT: Team Ranking (all users including logged-in user), descending order */}
            <div className="lg:col-span-5 order-2 lg:order-2 bg-gradient-to-br from-[#003F9B]/[0.05] via-[#F6F5FD] to-[#5E47DF]/[0.12] dark:from-[#003F9B]/34 dark:via-[#1B1A20]/65 dark:to-[#5E47DF]/24 backdrop-blur-lg border border-[#5E47DF]/25 dark:border-[#5E47DF]/38 shadow-md rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#5E47DF]/15 dark:border-[#8F9193]/20">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 dark:bg-[#FF3282]/22 border border-amber-400/25 dark:border-transparent flex items-center justify-center shrink-0">
                    <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-[#FF3282]" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#141313] dark:text-[#FFFAF8] truncate">
                      Ranking del equipo
                    </h4>
                    <p className="text-[11px] text-[#5C5E60] dark:text-[#A9ABAE] truncate">
                      De mayor a menor carga horaria
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold font-mono text-[#5C5E60] dark:text-[#A9ABAE] shrink-0">
                  {rankingUsers.length} {rankingUsers.length === 1 ? 'persona' : 'personas'}
                </span>
              </div>

              {rankingUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 dark:text-[#A9ABAE]">
                  No hay colaboradores para este filtro de área.
                </div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1.5">
                  {rankingUsers.map((stat, idx) => {
                    const position = idx + 1;
                    const isLoggedInUser = stat.user.id === loggedInUser.id;
                    const areaStyle = getAreaStyle(stat.user.area);
                    const positionBadgeClass =
                      position === 1 && stat.minutes > 0
                        ? 'bg-amber-100/90 dark:bg-[#FF3282]/25 text-amber-800 dark:text-[#FFFAF8] border-amber-300/70 dark:border-[#FF3282]/55'
                        : position === 2 && stat.minutes > 0
                        ? 'bg-[#EBF0F8] dark:bg-[#5E47DF]/30 text-[#141313]/80 dark:text-[#FFFAF8] border-[#003F9B]/20 dark:border-[#5E47DF]/55'
                        : position === 3 && stat.minutes > 0
                        ? 'bg-amber-50 dark:bg-[#003F9B]/35 text-amber-700 dark:text-[#FFFAF8] border-amber-300/60 dark:border-[#003F9B]/60'
                        : 'bg-[#F6F7FB] dark:bg-[#141313]/75 text-[#5C5E60] dark:text-[#A9ABAE] border-[#8F9193]/25 dark:border-[#8F9193]/25';

                    return (
                      <div
                        key={stat.user.id}
                        className={`p-3 rounded-lg border transition-colors space-y-2 ${
                          isLoggedInUser
                            ? 'bg-[#F4F7FD] dark:bg-[#003F9B]/26 border-[#003F9B]/40 dark:border-[#5E47DF]/60 ring-1 ring-[#003F9B]/12 dark:ring-[#5E47DF]/25'
                            : 'bg-[#FFFFFF] dark:bg-[#141313]/65 border-[#003F9B]/10 dark:border-[#8F9193]/22 shadow-xs hover:border-[#5E47DF]/35 dark:hover:border-[#5E47DF]/55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-md border text-[10px] font-bold font-mono flex items-center justify-center shrink-0 ${positionBadgeClass}`}
                              title={`Puesto #${position}`}
                            >
                              #{position}
                            </span>
                            <div
                              className={`w-7 h-7 rounded-full border text-[10px] font-bold flex items-center justify-center shrink-0 ${areaStyle.avatarClass}`}
                            >
                              {getInitials(stat.user.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-xs text-[#141313] dark:text-[#FFFAF8] truncate">
                                  {stat.user.name}
                                </span>
                                {isLoggedInUser && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#003F9B]/12 dark:bg-[#003F9B]/45 text-[#003F9B] dark:text-[#FFFAF8] dark:border dark:border-[#003F9B]/70 shrink-0">
                                    Vos
                                  </span>
                                )}
                              </div>
                              <span className={`text-[10px] font-medium block truncate ${areaStyle.labelClass}`}>
                                {stat.user.area}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="block text-xs font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
                              {formatDurationHuman(stat.minutes)}
                            </span>
                            {stat.isGoalMet ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#003F9B] dark:text-[#B8A9FF]">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Meta ✓
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono tabular-nums text-[#5C5E60] dark:text-[#A9ABAE]">
                                {stat.progress}%
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="w-full h-1.5 bg-[#8F9193]/20 dark:bg-[#8F9193]/22 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              stat.isGoalMet
                                ? 'bg-[#003F9B] dark:bg-[#5E47DF]'
                                : stat.hours > 0
                                ? 'bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282]'
                                : 'bg-[#8F9193]/35 dark:bg-[#8F9193]/25'
                            }`}
                            style={{ width: `${Math.min(100, stat.progress)}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] pt-0.5">
                          <span className="text-[#5C5E60] dark:text-[#A9ABAE]">
                            {stat.entriesCount} {stat.entriesCount === 1 ? 'registro' : 'registros'}
                          </span>
                          <div className="flex items-center gap-2.5">
                            {onSelectUser && !isLoggedInUser && (
                              <button
                                type="button"
                                onClick={() => onSelectUser(stat.user)}
                                className="text-[#003F9B] dark:text-[#B8A9FF] hover:text-[#FF3282] dark:hover:text-[#FF3282] hover:underline font-semibold cursor-pointer"
                                title={`Cambiar a usar el perfil de ${stat.user.name}`}
                              >
                                Usar perfil
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setTasksModalScope(panelViewMode);
                                setTasksModalUser(stat.user);
                              }}
                              className="text-[#141313]/75 dark:text-[#A9ABAE] hover:text-[#003F9B] dark:hover:text-[#FFFAF8] hover:underline font-medium cursor-pointer"
                              title={`Ver resumen rápido de las tareas de ${stat.user.name}`}
                            >
                              Ver tareas
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* LEFT: Only the progress of the user who logged in with legajo and password + moved summary cards */}
            <div className="lg:col-span-7 order-1 lg:order-1 space-y-4">
              {(() => {
                const stat = loggedInUserStat;
                const areaStyle = getAreaStyle(stat.user.area);
                const heroAvatarDarkClasses = areaStyle.avatarClass
                  .split(' ')
                  .filter((cls) => cls.startsWith('dark:'))
                  .join(' ');
                const remainingMinutes = Math.max(0, targetGoalHours * 60 - stat.minutes);

                return (
                  <div className="p-5 sm:p-6 rounded-xl border bg-gradient-to-br from-[#003F9B] via-[#5E47DF] to-[#FF3282] dark:from-[#003F9B]/40 dark:via-[#5E47DF]/28 dark:to-[#FF3282]/26 dark:backdrop-blur-lg border-[#003F9B]/20 dark:border-[#5E47DF]/45 shadow-lg space-y-5">
                    {/* Profile Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-full border text-sm font-bold flex items-center justify-center shrink-0 bg-[#D7E6F7] border-[#FFFAF8]/75 text-[#003F9B] shadow-xs ${heroAvatarDarkClasses}`}
                        >
                          {getInitials(stat.user.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-base text-[#FFFAF8] dark:text-[#FFFAF8] truncate">
                              {stat.user.name}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FFFAF8] dark:bg-[#003F9B]/40 text-[#003F9B] dark:text-[#FFFAF8] dark:border dark:border-[#003F9B]/65 shadow-2xs">
                              Tu cuenta
                            </span>
                          </div>
                          <span className="text-xs font-medium block mt-0.5 text-[#FFFAF8]/90 dark:text-[#A9ABAE]">
                            {stat.user.area}
                            {stat.user.legajo && (
                              <span className="text-[#FFFAF8]/80 dark:text-[#A9ABAE] font-normal font-mono">
                                {' '}· Legajo: {stat.user.legajo}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>

                      {stat.isGoalMet ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-[#FFFAF8] dark:bg-[#5E47DF] text-[#003F9B] dark:text-[#FFFAF8] shadow-xs shrink-0 self-start sm:self-auto whitespace-nowrap">
                          <CheckCircle2 className="w-4 h-4" />
                          Meta cumplida ({targetGoalHours}h ✓)
                        </span>
                      ) : stat.hours > 0 ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-[#FFFAF8] dark:bg-[#141313]/70 text-[#5E47DF] dark:text-[#FFFAF8] border border-[#FFFAF8]/80 dark:border-[#5E47DF]/55 shadow-xs shrink-0 self-start sm:self-auto font-mono tabular-nums">
                          {stat.progress}% completado
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-3 py-1.5 text-xs font-semibold font-mono text-[#141313] dark:text-[#A9ABAE] bg-[#FFFAF8] dark:bg-[#141313]/65 border border-[#FFFAF8]/80 dark:border-[#8F9193]/25 shadow-xs rounded-lg shrink-0 self-start sm:self-auto">
                          0h / {targetGoalHours}h
                        </span>
                      )}
                    </div>

                    {/* Hours & Progress */}
                    <div className="space-y-3 bg-[#FFFAF8] dark:bg-[#141313]/70 dark:backdrop-blur-sm border border-[#FFFAF8]/80 dark:border-[#8F9193]/22 shadow-sm rounded-xl p-4 sm:p-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono tabular-nums">
                        <div>
                          <span className="text-3xl font-bold text-[#141313] dark:text-[#FFFAF8]">
                            {formatDurationHuman(stat.minutes)}
                          </span>
                          <span className="text-xs text-[#5C5E60] dark:text-[#A9ABAE] ml-2 font-sans">
                            {panelViewMode === 'day' ? 'registradas en el día' : 'registradas en la semana'}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-[#5C5E60] dark:text-[#A9ABAE]">
                          {stat.hours}h de {targetGoalHours}h
                        </span>
                      </div>

                      <div className="w-full h-3 bg-[#8F9193]/20 dark:bg-[#8F9193]/22 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            stat.isGoalMet
                              ? 'bg-[#003F9B] dark:bg-[#5E47DF]'
                              : stat.hours > 0
                              ? 'bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282]'
                              : 'bg-[#8F9193]/35 dark:bg-[#8F9193]/25'
                          }`}
                          style={{ width: `${Math.min(100, stat.progress)}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className={stat.isGoalMet ? 'text-[#003F9B] dark:text-[#B8A9FF] font-semibold' : 'text-[#5C5E60] dark:text-[#A9ABAE]'}>
                          {stat.isGoalMet
                            ? `¡Excelente! Alcanzaste tu meta de ${targetGoalHours} horas.`
                            : `Te faltan ${formatDurationHuman(remainingMinutes)} para cumplir la meta de ${targetGoalHours}h.`}
                        </span>
                        {loggedInUserRank > 0 && (
                          <span className="text-[11px] font-medium text-[#5C5E60] dark:text-[#A9ABAE] font-mono tabular-nums">
                            Posición general: <strong className="text-[#003F9B] dark:text-[#FFFAF8]">#{loggedInUserRank}</strong> de {rankedAllUsersStats.length}
                          </span>
                        )}
                      </div>

                      {stat.hasRunningTimer && (
                        <div className="mt-2 px-3 py-2 rounded-lg bg-[#FF3282]/[0.12] dark:bg-[#FF3282]/20 border border-[#FF3282]/35 dark:border-[#FF3282]/45 text-xs text-[#C2185B] dark:text-[#FFFAF8] flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#FF3282] shrink-0" />
                          <span className="font-medium">
                            +{formatDurationHuman(Math.floor(stat.runningLiveSeconds / 60), {
                              seconds: stat.runningLiveSeconds,
                              showSeconds: true,
                            })}{' '}
                            en curso · Guardá para sumar
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Footer / Summary & Quick Action */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                      <span className="text-[#FFFAF8]/95 dark:text-[#D1D3D5] font-medium">
                        {stat.entriesCount} {stat.entriesCount === 1 ? 'registro cargado' : 'registros cargados'} en este período
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setTasksModalScope(panelViewMode);
                          setTasksModalUser(stat.user);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#FFFAF8] dark:bg-[#141313]/75 border border-[#FFFAF8] dark:border-[#8F9193]/28 text-[#141313] dark:text-[#FFFAF8] hover:bg-[#FFFAF8]/90 dark:hover:border-[#5E47DF]/65 dark:hover:bg-[#5E47DF]/20 font-semibold shadow-xs transition-colors cursor-pointer"
                        title={`Ver resumen rápido de las tareas de ${stat.user.name}`}
                      >
                        Ver mis tareas
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Moved Summary Cards: Mi Jornada & Cumplimiento del Equipo (synced with Día/Semana filter) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Card: Mi Jornada (updates with Day 2h / Week 10h) */}
                <div className="p-4 sm:p-5 bg-gradient-to-br from-[#FF3282]/[0.24] via-[#FF3282]/[0.19] to-[#FF3282]/[0.15] dark:from-[#FF3282]/32 dark:via-[#FF3282]/22 dark:to-[#1B1A20]/90 dark:backdrop-blur-lg border border-[#FF3282]/30 dark:border-[#FF3282]/48 shadow-sm rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#141313]/80 dark:text-[#FFFAF8]/85">
                      Mi jornada
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-[#FF3282]/[0.18] dark:bg-[#FF3282]/28 border border-[#FF3282]/25 dark:border-[#FF3282]/38 flex items-center justify-center shrink-0">
                      <Target className="w-4 h-4 text-[#D91B66] dark:text-[#FF6BA4]" />
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span
                      className={`text-2xl font-bold font-mono tabular-nums ${
                        loggedInUserStat.isGoalMet
                          ? 'text-[#003F9B] dark:text-[#B8A9FF]'
                          : 'text-[#D91B66] dark:text-[#FF6BA4]'
                      }`}
                    >
                      {loggedInUserStat.progress}%
                    </span>
                    <span className="text-xs text-[#141313]/75 dark:text-[#FFFAF8]/75 font-mono tabular-nums">
                      {loggedInUserStat.hours} h de {targetGoalHours} h {loggedInUserStat.isGoalMet && '✓'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#FF3282]/[0.18] dark:bg-[#FFFAF8]/10 rounded-full mt-2.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        loggedInUserStat.isGoalMet
                          ? 'bg-[#003F9B] dark:bg-[#5E47DF]'
                          : 'bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282]'
                      }`}
                      style={{ width: `${Math.min(100, loggedInUserStat.progress)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#141313]/75 dark:text-[#FFFAF8]/75 mt-2">
                    {loggedInUserStat.isGoalMet
                      ? `Completaste tu meta de ${targetGoalHours} horas.`
                      : `Te faltan ${formatDurationHuman(
                          Math.max(0, targetGoalHours * 60 - loggedInUserStat.minutes)
                        )} para cumplir la meta.`}
                  </p>
                </div>

                {/* Card: Cumplimiento del Equipo (updates with Day 2h / Week 10h) */}
                <div className="p-4 sm:p-5 bg-gradient-to-br from-[#5E47DF]/[0.24] via-[#5E47DF]/[0.19] to-[#5E47DF]/[0.15] dark:from-[#003F9B]/32 dark:via-[#5E47DF]/38 dark:to-[#5E47DF]/24 dark:backdrop-blur-lg border border-[#5E47DF]/30 dark:border-[#5E47DF]/58 shadow-sm rounded-xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-[#141313]/80 dark:text-[#FFFAF8]/85">
                        Cumplimiento del equipo
                      </span>
                      <div className="w-8 h-8 rounded-lg bg-[#5E47DF]/[0.16] dark:bg-[#5E47DF]/32 border border-[#5E47DF]/25 dark:border-[#B8A9FF]/28 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 text-[#5E47DF] dark:text-[#C8BCFF]" />
                      </div>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-bold font-mono tabular-nums text-[#5E47DF] dark:text-[#FFFAF8]">
                        {usersCompletedGoalCount} / {effectiveUsers.length}
                      </span>
                      <span className="text-xs text-[#141313]/75 dark:text-[#FFFAF8]/75">
                        {usersCompletedGoalCount === 1 ? 'cumplió la meta' : 'cumplieron la meta'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[#5E47DF]/22 dark:border-[#B8A9FF]/18 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#141313]/75 dark:text-[#FFFAF8]/75">
                      Total del equipo:
                    </span>
                    <span className="font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#A8C7FA]">
                      {formatMinutesToHours(teamTotalTodayMinutes)}{' '}
                      <span className="text-[11px] font-normal text-[#141313]/70 dark:text-[#FFFAF8]/65">
                        ({teamTotalTodayHours}h)
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      {/* Filter and Search Bar */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#8F9193] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por tarea, colaborador o proyecto..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:placeholder:text-[#8F9193] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/30 focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter by Period (weekly default, day, month, custom calendar range, full history) */}
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-[#8F9193]" />
              <select
                value={entriesPeriodMode}
                onChange={(e) =>
                  setEntriesPeriodMode(
                    e.target.value as 'week' | 'day' | 'month' | 'range' | 'all'
                  )
                }
                aria-label="Filtrar tareas por período"
                className="px-3 py-2 text-xs bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
              >
                <option value="week">Por semana</option>
                <option value="day">Por día</option>
                <option value="month">Por mes</option>
                <option value="range">Rango de fechas</option>
                <option value="all">Histórico completo</option>
              </select>
            </div>

            {/* Filter by User */}
            <div className="flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5 text-slate-400 dark:text-[#8F9193]" />
              <select
                value={filterUser}
                onChange={(e) => setFilterUser(e.target.value)}
                className="px-3 py-2 text-xs bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
              >
                <option value="all">Todos los colaboradores ({effectiveUsers.length})</option>
                <option value="my_entries">Solo mis tareas ({currentUser.name})</option>
                <optgroup label="Filtrar por integrante">
                  {effectiveUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.area})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Filter by Project */}
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-[#8F9193]" />
              <select
                value={filterProject}
                onChange={(e) => setFilterProject(e.target.value)}
                className="px-3 py-2 text-xs bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
              >
                <option value="all">Todos los proyectos / áreas</option>
                {allProjectNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Period Picker & Summary Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-3.5 py-2.5 bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {entriesPeriodMode === 'week' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftEntriesWeek(-1)}
                  title="Semana anterior"
                  aria-label="Semana anterior"
                  className="p-1 rounded-md border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/75 text-slate-600 dark:text-[#D1D3D5] hover:border-[#003F9B]/40 dark:hover:border-[#5E47DF]/55 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="date"
                  value={entriesWeekDate}
                  onChange={(e) => e.target.value && setEntriesWeekDate(e.target.value)}
                  title="Elegir una fecha para ver su semana"
                  className="px-2.5 py-1 text-xs bg-[#F8FAFD] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-md text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                />
                <button
                  type="button"
                  onClick={() => shiftEntriesWeek(1)}
                  title="Semana siguiente"
                  aria-label="Semana siguiente"
                  className="p-1 rounded-md border border-[#E3E8F2] dark:border-[#8F9193]/25 bg-[#F8FAFD] dark:bg-[#141313]/75 text-slate-600 dark:text-[#D1D3D5] hover:border-[#003F9B]/40 dark:hover:border-[#5E47DF]/55 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                {!isViewingCurrentWeek && (
                  <button
                    type="button"
                    onClick={() => setEntriesWeekDate(todayStr)}
                    className="px-2 py-1 text-[11px] font-semibold rounded-md bg-[#003F9B]/10 dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] dark:border dark:border-[#003F9B]/60 hover:bg-[#003F9B]/20 cursor-pointer"
                  >
                    Esta semana
                  </button>
                )}
              </div>
            )}

            {entriesPeriodMode === 'day' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={entriesDayDate}
                  onChange={(e) => e.target.value && setEntriesDayDate(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-[#F8FAFD] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-md text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                />
                <button
                  type="button"
                  onClick={() => setEntriesDayDate(todayStr)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                    entriesDayDate === todayStr
                      ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/35 border-[#003F9B]/40 dark:border-[#003F9B]/65 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                      : 'bg-[#F8FAFD] dark:bg-[#141313]/75 border-[#E3E8F2] dark:border-[#8F9193]/25 text-slate-600 dark:text-[#D1D3D5]'
                  }`}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => setEntriesDayDate(yesterdayStr)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                    entriesDayDate === yesterdayStr
                      ? 'bg-[#003F9B]/10 dark:bg-[#003F9B]/35 border-[#003F9B]/40 dark:border-[#003F9B]/65 text-[#003F9B] dark:text-[#FFFAF8] font-semibold'
                      : 'bg-[#F8FAFD] dark:bg-[#141313]/75 border-[#E3E8F2] dark:border-[#8F9193]/25 text-slate-600 dark:text-[#D1D3D5]'
                  }`}
                >
                  Ayer
                </button>
              </div>
            )}

            {entriesPeriodMode === 'month' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="month"
                  value={entriesMonth}
                  onChange={(e) => e.target.value && setEntriesMonth(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-[#F8FAFD] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-md text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                />
                {entriesMonth !== todayStr.slice(0, 7) && (
                  <button
                    type="button"
                    onClick={() => setEntriesMonth(todayStr.slice(0, 7))}
                    className="px-2 py-1 text-[11px] font-semibold rounded-md bg-[#003F9B]/10 dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] dark:border dark:border-[#003F9B]/60 hover:bg-[#003F9B]/20 cursor-pointer"
                  >
                    Mes actual
                  </button>
                )}
              </div>
            )}

            {entriesPeriodMode === 'range' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 dark:text-[#A9ABAE]">Desde:</span>
                <input
                  type="date"
                  value={entriesRangeStart}
                  onChange={(e) => setEntriesRangeStart(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-[#F8FAFD] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-md text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                />
                <span className="text-[11px] text-slate-400 dark:text-[#A9ABAE]">Hasta:</span>
                <input
                  type="date"
                  value={entriesRangeEnd}
                  onChange={(e) => setEntriesRangeEnd(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-[#F8FAFD] dark:bg-[#141313]/75 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-md text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                />
              </div>
            )}

            <span className="text-[11px] text-slate-500 dark:text-[#A9ABAE] capitalize">
              {entriesPeriodLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-[11px]">
            <span className="text-slate-500 dark:text-[#A9ABAE]">
              <strong className="text-[#141313] dark:text-[#FFFAF8] font-mono tabular-nums">
                {filteredEntries.length}
              </strong>{' '}
              de{' '}
              <span className="font-mono tabular-nums">{entries.length}</span>{' '}
              {entries.length === 1 ? 'registro' : 'registros'}
            </span>
            <span className="font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#B8A9FF]">
              {formatMinutesToHours(filteredEntriesTotalMinutes)}
            </span>
          </div>
        </div>
      </div>

      {/* Entries List grouped by date */}
      <div className="space-y-5">
        {sortedDates.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl p-8 space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#003F9B]/10 dark:bg-[#003F9B]/35 text-[#003F9B] dark:text-[#FFFAF8] dark:border dark:border-[#003F9B]/60 flex items-center justify-center mx-auto">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#141313] dark:text-[#FFFAF8]">
                No hay registros en este período
              </p>
              <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-1 max-w-md mx-auto">
                {entries.length > 0 && entriesPeriodMode !== 'all'
                  ? `Los registros anteriores siguen guardados (${entries.length} en total). Cambiá el filtro de período para ver semanas, días o meses anteriores.`
                  : 'Iniciá el temporizador escribiendo tu tarea, registrá una entrada manual o ajustá los filtros activos.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {entries.length > 0 && entriesPeriodMode !== 'all' && (
                <button
                  type="button"
                  onClick={() => setEntriesPeriodMode('all')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#003F9B] hover:bg-[#00327D] rounded-lg transition-colors cursor-pointer"
                >
                  Ver histórico completo
                </button>
              )}
              {(searchQuery ||
                filterProject !== 'all' ||
                filterUser !== 'my_entries' ||
                !isViewingCurrentWeek) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterProject('all');
                    setFilterUser('my_entries');
                    setEntriesPeriodMode('week');
                    setEntriesWeekDate(todayStr);
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#003F9B] dark:text-[#FFFAF8] bg-[#003F9B]/8 dark:bg-[#003F9B]/35 dark:border dark:border-[#003F9B]/60 hover:bg-[#003F9B]/15 rounded-lg transition-colors cursor-pointer"
                >
                  Volver a esta semana y limpiar filtros
                </button>
              )}
            </div>
          </div>
        ) : (
          sortedDates.map((dateStr) => {
            const dayEntries = groupedEntries[dateStr];
            const dayTotalMin = dayEntries.reduce((acc, e) => acc + e.durationMinutes, 0);
            const isToday = dateStr === todayStr;

            return (
              <div
                key={dateStr}
                className="bg-white dark:bg-[#1B1A20]/90 border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl shadow-xs overflow-hidden"
              >
                {/* Date Header */}
                <div className="px-4 py-3 bg-[#F8FAFD] dark:bg-[#141313]/75 border-b border-[#E3E8F2] dark:border-[#8F9193]/20 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#141313] dark:text-[#FFFAF8] capitalize">
                      {isToday ? 'Hoy · ' : ''}
                      {formatDateSpanish(dateStr)}
                    </span>
                    <span className="text-slate-400 dark:text-[#8F9193]">·</span>
                    <span className="text-slate-500 dark:text-[#A9ABAE]">
                      {dayEntries.length} {dayEntries.length === 1 ? 'registro' : 'registros'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-[#A9ABAE]">Total jornada:</span>
                    <span className="font-bold text-[#003F9B] dark:text-[#B8A9FF]">
                      {formatMinutesToHours(dayTotalMin)}
                    </span>
                  </div>
                </div>

                {/* Day entries list */}
                <div className="divide-y divide-[#E3E8F2]/80 dark:divide-[#8F9193]/15">
                  {dayEntries.map((entry) => {
                    const matchedProj = projectMap.get(entry.projectName.toLowerCase());
                    const areaStyle = getAreaStyle(entry.userArea);
                    const projColor = matchedProj?.color || areaStyle.hex;

                    return (
                      <div
                        key={entry.id}
                        className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F5F7FB] dark:hover:bg-[#5E47DF]/10 transition-colors"
                      >
                        {/* Project & Task Description */}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                            <span className="flex items-center gap-1.5 font-semibold text-[#141313] dark:text-[#FFFAF8] truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: projColor }}
                              />
                              {entry.projectName}
                            </span>
                            <span className="text-slate-300 dark:text-[#8F9193]/45" aria-hidden="true">·</span>
                            <span className={`text-[11px] font-semibold ${areaStyle.labelClass}`}>
                              {entry.userArea}
                            </span>
                            <span className="text-slate-300 dark:text-[#8F9193]/45" aria-hidden="true">·</span>
                            <span className="text-[11px] text-slate-500 dark:text-[#A9ABAE] font-medium">
                              {entry.userName}
                            </span>
                          </div>

                          <p className="text-sm text-[#141313] dark:text-[#FFFAF8]/95 font-medium leading-relaxed">
                            {entry.description}
                          </p>
                        </div>

                        {/* Time range & Duration */}
                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-[#8F9193]/20">
                          {entry.startTime && entry.endTime && (
                            <span className="text-xs font-mono text-slate-500 dark:text-[#A9ABAE] hidden md:inline-block">
                              {entry.startTime} - {entry.endTime}
                            </span>
                          )}

                          {/* Duration */}
                          <div className="text-right shrink-0">
                            <span className="text-sm font-bold font-mono text-slate-900 dark:text-[#FFFAF8] block">
                              {formatDurationHuman(entry.durationMinutes, {
                                seconds: entry.durationSeconds,
                                showSeconds: Boolean(entry.durationSeconds && entry.durationSeconds % 60 > 0),
                              })}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 dark:text-[#A9ABAE] block">
                              ({(entry.durationMinutes / 60).toFixed(2)}h)
                            </span>
                          </div>

                          {/* Action icons */}
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleContinueEntry(entry)}
                              className="p-1.5 text-slate-400 dark:text-[#A9ABAE] hover:text-[#003F9B] dark:hover:text-[#FFFAF8] rounded-md hover:bg-slate-100 dark:hover:bg-[#003F9B]/30 transition-colors cursor-pointer"
                              title="Continuar esta tarea en el temporizador"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              onClick={() => setEditingEntry(entry)}
                              className="p-1.5 text-slate-400 dark:text-[#A9ABAE] hover:text-slate-600 dark:hover:text-[#FFFAF8] rounded-md hover:bg-slate-100 dark:hover:bg-[#5E47DF]/25 transition-colors cursor-pointer"
                              title="Editar entrada"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onDeleteEntry(entry.id)}
                              className="p-1.5 text-slate-400 dark:text-[#A9ABAE] hover:text-rose-600 dark:hover:text-[#FF3282] rounded-md hover:bg-rose-50 dark:hover:bg-[#FF3282]/20 transition-colors cursor-pointer"
                              title="Eliminar entrada"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Edit Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-[#141313]/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
              Editar registro de tiempo
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-[#A9ABAE] mb-1">Colaborador / Perfil</label>
              <select
                value={editingEntry.userId}
                onChange={(e) => {
                  const u = effectiveUsers.find((user) => user.id === e.target.value);
                  if (u) {
                    setEditingEntry({
                      ...editingEntry,
                      userId: u.id,
                      userName: u.name,
                      userArea: u.area,
                    });
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/80 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] focus:outline-none"
              >
                {effectiveUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.area})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-[#A9ABAE] mb-1">Descripción de la Tarea</label>
              <input
                type="text"
                value={editingEntry.description}
                onChange={(e) =>
                  setEditingEntry({ ...editingEntry, description: e.target.value })
                }
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/80 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-[#A9ABAE] mb-1">Proyecto o Área</label>
              <input
                type="text"
                list="projects-datalist-edit"
                value={editingEntry.projectName}
                onChange={(e) =>
                  setEditingEntry({
                    ...editingEntry,
                    projectName: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/80 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] focus:outline-none"
              />
              <datalist id="projects-datalist-edit">
                {allProjectNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-[#A9ABAE] mb-1">Fecha</label>
                <input
                  type="date"
                  value={editingEntry.date}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, date: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/80 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-[#A9ABAE] mb-1">
                  Duración ({formatDurationHuman(editingEntry.durationMinutes)})
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={editingEntry.durationMinutes}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        durationMinutes: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/80 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] focus:outline-none font-mono pr-16"
                  />
                  <span className="absolute right-3 top-2 text-xs text-slate-400 dark:text-[#A9ABAE] pointer-events-none">
                    minutos
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E8F2] dark:border-[#8F9193]/20">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-[#F5F7FB] dark:hover:bg-[#8F9193]/15 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateEntry(editingEntry);
                  setEditingEntry(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg cursor-pointer shadow-sm transition-colors"
              >
                Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick-View User Tasks Modal (reused for "Ver mis tareas" and ranking "Ver tareas") */}
      {tasksModalUser && (() => {
        const targetUser = tasksModalUser;
        const isViewingSelf = targetUser.id === loggedInUser.id;
        const targetAreaStyle = getAreaStyle(targetUser.area);
        const modalAvatarDarkClasses = targetAreaStyle.avatarClass
          .split(' ')
          .filter((cls) => cls.startsWith('dark:'))
          .join(' ');

        const isLiveActiveTarget =
          timer.isRunning &&
          timer.elapsedSeconds > 0 &&
          isUserEntry(
            { userId: currentUser.id, userName: currentUser.name } as TimeEntry,
            targetUser
          );
        const targetLiveSeconds = isLiveActiveTarget ? timer.elapsedSeconds : 0;

        const sortEntriesDesc = (a: TimeEntry, b: TimeEntry) => {
          if (b.date !== a.date) return b.date.localeCompare(a.date);
          if ((b.startTime || '') !== (a.startTime || '')) {
            return (b.startTime || '').localeCompare(a.startTime || '');
          }
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        };

        const dayUserEntries = entries
          .filter((e) => e.date === panelSelectedDate && isUserEntry(e, targetUser))
          .sort(sortEntriesDesc);

        const weekUserEntries = entries
          .filter(
            (e) =>
              e.date >= panelMondayStr &&
              e.date <= panelSundayStr &&
              isUserEntry(e, targetUser)
          )
          .sort(sortEntriesDesc);

        const modalEntries = tasksModalScope === 'day' ? dayUserEntries : weekUserEntries;
        const modalTotalMinutes = modalEntries.reduce(
          (acc, e) => acc + (e.durationMinutes || 0),
          0
        );
        const modalTotalHours = minutesToDecimalHours(modalTotalMinutes);
        const modalGoalHours = tasksModalScope === 'day' ? 2 : 10;
        const modalProgress = Math.min(100, Math.round((modalTotalHours / modalGoalHours) * 100));
        const modalIsGoalMet = modalTotalHours >= modalGoalHours;

        const modalGrouped = modalEntries.reduce<Record<string, TimeEntry[]>>((acc, entry) => {
          if (!acc[entry.date]) acc[entry.date] = [];
          acc[entry.date].push(entry);
          return acc;
        }, {});
        const modalSortedDates = Object.keys(modalGrouped).sort((a, b) => b.localeCompare(a));

        const dayDescriptor = `${panelSelectedDate === todayStr ? 'Hoy · ' : panelSelectedDate === yesterdayStr ? 'Ayer · ' : ''}${formatDateSpanish(panelSelectedDate)}`;
        const weekDescriptor = `Semana del ${formatDateSpanish(panelMondayStr)} al ${formatDateSpanish(panelSundayStr)}`;

        const goalRemainingMinutes = Math.max(0, modalGoalHours * 60 - modalTotalMinutes);

        return (
          <div
            className="fixed inset-0 z-50 bg-[#141313]/55 dark:bg-[#141313]/78 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setTasksModalUser(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-tasks-modal-title"
          >
            <div
              className="bg-[#FFFAF8] dark:bg-[#1B1A20] border border-[#003F9B]/18 dark:border-[#5E47DF]/42 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Brand Header */}
              <div className="bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282] dark:from-[#003F9B]/45 dark:via-[#5E47DF]/32 dark:to-[#FF3282]/26 px-5 py-4 flex items-center justify-between gap-3 border-b border-transparent dark:border-[#5E47DF]/35">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full border text-xs font-bold flex items-center justify-center shrink-0 bg-[#D7E6F7] border-[#FFFAF8]/75 text-[#003F9B] shadow-xs ${modalAvatarDarkClasses}`}
                  >
                    {getInitials(targetUser.name)}
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="user-tasks-modal-title"
                      className="text-base font-bold text-[#FFFAF8] truncate"
                    >
                      {isViewingSelf ? 'Mis tareas' : `Tareas de ${targetUser.name}`}
                    </h3>
                    <p className="text-xs text-[#FFFAF8]/85 dark:text-[#D1D3D5] truncate">
                      {isViewingSelf ? `${targetUser.name} · ` : ''}
                      {targetUser.area}
                      {targetUser.legajo ? ` · Legajo: ${targetUser.legajo}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTasksModalUser(null)}
                  aria-label="Cerrar ventana de tareas"
                  className="w-8 h-8 rounded-lg bg-[#FFFAF8]/20 hover:bg-[#FFFAF8]/32 dark:bg-[#141313]/55 dark:hover:bg-[#141313]/80 border border-[#FFFAF8]/30 dark:border-[#8F9193]/30 text-[#FFFAF8] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Compact Summary Strip */}
              <div className="px-5 py-3.5 bg-[#F4F6FB] dark:bg-[#141313]/65 border-b border-[#E3E8F2] dark:border-[#8F9193]/20 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="px-3 py-2.5 rounded-xl bg-[#DFE7F4] dark:bg-[#102445] border border-[#003F9B]/18 dark:border-[#003F9B]/45 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#003F9B]/80 dark:text-[#A8C7FA] block">
                      Total mostrado
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#FFFAF8]">
                      {formatDurationHuman(modalTotalMinutes)}
                    </span>
                  </div>
                  <Clock className="w-4 h-4 text-[#003F9B] dark:text-[#A8C7FA] shrink-0" />
                </div>

                <div className="px-3 py-2.5 rounded-xl bg-[#5E47DF]/12 dark:bg-[#5E47DF]/24 border border-[#5E47DF]/25 dark:border-[#5E47DF]/45 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#5E47DF] dark:text-[#C8BCFF] block">
                      Registros
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8]">
                      {modalEntries.length}{' '}
                      <span className="text-[11px] font-sans font-normal text-[#5C5E60] dark:text-[#D1D3D5]">
                        {modalEntries.length === 1 ? 'tarea' : 'tareas'}
                      </span>
                    </span>
                  </div>
                  <Calendar className="w-4 h-4 text-[#5E47DF] dark:text-[#C8BCFF] shrink-0" />
                </div>

                <div className="px-3 py-2.5 rounded-xl bg-[#FFE4EF] dark:bg-[#4C1A2E] border border-[#FF3282]/28 dark:border-[#FF3282]/45 flex flex-col justify-between gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#D91B66] dark:text-[#FF6BA4]">
                      Meta ({modalGoalHours}h)
                    </span>
                    <span
                      className={`text-xs font-bold font-mono tabular-nums ${
                        modalIsGoalMet
                          ? 'text-[#003F9B] dark:text-[#B8A9FF]'
                          : 'text-[#D91B66] dark:text-[#FF6BA4]'
                      }`}
                    >
                      {modalProgress}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#FF3282]/20 dark:bg-[#FFFAF8]/12 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        modalIsGoalMet
                          ? 'bg-[#003F9B] dark:bg-[#5E47DF]'
                          : 'bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282]'
                      }`}
                      style={{ width: `${Math.min(100, modalProgress)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Scope Switcher */}
              <div className="px-5 py-2.5 bg-[#FFFAF8] dark:bg-[#1B1A20] border-b border-[#E3E8F2] dark:border-[#8F9193]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1 p-0.5 bg-[#8F9193]/12 dark:bg-[#141313]/80 border border-[#8F9193]/20 dark:border-[#8F9193]/25 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setTasksModalScope('day')}
                    className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      tasksModalScope === 'day'
                        ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#5E47DF]/45 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
                        : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
                    }`}
                  >
                    Este día ({dayUserEntries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTasksModalScope('week')}
                    className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      tasksModalScope === 'week'
                        ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#5E47DF]/45 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
                        : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
                    }`}
                  >
                    Esta semana ({weekUserEntries.length})
                  </button>
                </div>

                <span className="text-[11px] text-[#5C5E60] dark:text-[#A9ABAE] capitalize">
                  {tasksModalScope === 'day' ? dayDescriptor : weekDescriptor}
                </span>
              </div>

              {/* Scrollable Task List */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#FFFAF8] dark:bg-[#1B1A20]">
                {/* Live timer banner if active for this user */}
                {isLiveActiveTarget && (
                  <div className="p-3 rounded-xl bg-[#FFE4EF] dark:bg-[#4C1A2E] border border-[#FF3282]/38 dark:border-[#FF3282]/50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FF3282] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#141313] dark:text-[#FFFAF8] truncate">
                          {timer.description || 'Actividad en curso'}
                        </p>
                        <p className="text-[11px] text-[#C2185B] dark:text-[#FF9EC5] truncate">
                          {timer.projectName || targetUser.area} · En curso, {isViewingSelf ? 'guardá' : 'sin guardar'} para sumar
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold font-mono tabular-nums text-[#C2185B] dark:text-[#FFFAF8] shrink-0">
                      +{formatDurationHuman(Math.floor(targetLiveSeconds / 60), {
                        seconds: targetLiveSeconds,
                        showSeconds: true,
                      })}
                    </span>
                  </div>
                )}

                {modalEntries.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#003F9B]/10 dark:bg-[#003F9B]/30 text-[#003F9B] dark:text-[#A8C7FA] border border-[#003F9B]/15 dark:border-[#003F9B]/40 flex items-center justify-center mx-auto">
                      <Target className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#141313] dark:text-[#FFFAF8]">
                        {tasksModalScope === 'day'
                          ? isViewingSelf
                            ? 'Todavía no cargaste tareas en este día'
                            : `${targetUser.name} todavía no cargó tareas en este día`
                          : isViewingSelf
                          ? 'Todavía no cargaste tareas esta semana'
                          : `${targetUser.name} todavía no cargó tareas esta semana`}
                      </p>
                      <p className="text-xs text-[#5C5E60] dark:text-[#A9ABAE] mt-1 max-w-sm mx-auto">
                        {tasksModalScope === 'day' && weekUserEntries.length > 0
                          ? `${isViewingSelf ? 'Tenés' : 'Tiene'} ${weekUserEntries.length} ${weekUserEntries.length === 1 ? 'registro cargado' : 'registros cargados'} en el resto de la semana.`
                          : !modalIsGoalMet
                          ? `${isViewingSelf ? 'Te' : 'Le'} faltan ${formatDurationHuman(goalRemainingMinutes)} para cumplir ${isViewingSelf ? 'tu' : 'la'} meta de ${modalGoalHours}h.`
                          : 'No hay registros para mostrar en este período.'}
                      </p>
                    </div>
                    {tasksModalScope === 'day' && weekUserEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTasksModalScope('week')}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#003F9B] hover:bg-[#00327D] dark:bg-[#5E47DF] dark:hover:bg-[#4E39C4] text-[#FFFAF8] transition-colors cursor-pointer shadow-xs"
                      >
                        Ver esta semana ({weekUserEntries.length})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {modalSortedDates.map((dateStr) => {
                      const dayItems = modalGrouped[dateStr];
                      const dayTotal = dayItems.reduce((sum, e) => sum + (e.durationMinutes || 0), 0);
                      const isToday = dateStr === todayStr;

                      return (
                        <div key={dateStr} className="space-y-2">
                          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#E3E8F2] dark:border-[#8F9193]/20 text-[11px]">
                            <span className="font-bold text-[#141313] dark:text-[#FFFAF8] capitalize">
                              {isToday ? 'Hoy · ' : dateStr === yesterdayStr ? 'Ayer · ' : ''}
                              {formatDateSpanish(dateStr)}
                            </span>
                            <span className="font-bold font-mono tabular-nums text-[#003F9B] dark:text-[#B8A9FF]">
                              {formatDurationHuman(dayTotal)}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {dayItems.map((entry) => {
                              const matchedProj = projectMap.get(entry.projectName.toLowerCase());
                              const entryAreaStyle = getAreaStyle(entry.userArea);
                              const projColor = matchedProj?.color || entryAreaStyle.hex;

                              return (
                                <div
                                  key={entry.id}
                                  className="p-3 rounded-xl bg-white dark:bg-[#141313]/65 border border-[#E3E8F2] dark:border-[#8F9193]/22 shadow-xs flex items-center justify-between gap-3 hover:border-[#5E47DF]/40 dark:hover:border-[#5E47DF]/55 transition-colors"
                                >
                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-0.5">
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: projColor }}
                                      />
                                      <span className="font-semibold text-[#141313] dark:text-[#FFFAF8] truncate">
                                        {entry.projectName}
                                      </span>
                                      {entry.startTime && entry.endTime && (
                                        <>
                                          <span className="text-slate-300 dark:text-[#8F9193]/45" aria-hidden="true">·</span>
                                          <span className="font-mono text-[#5C5E60] dark:text-[#A9ABAE]">
                                            {entry.startTime} - {entry.endTime}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    <p className="text-xs sm:text-sm font-medium text-[#141313] dark:text-[#FFFAF8]/95 leading-snug break-words">
                                      {entry.description}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <div className="text-right">
                                      <span className="text-xs font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8] block">
                                        {formatDurationHuman(entry.durationMinutes, {
                                          seconds: entry.durationSeconds,
                                          showSeconds: Boolean(
                                            entry.durationSeconds && entry.durationSeconds % 60 > 0
                                          ),
                                        })}
                                      </span>
                                      <span className="text-[10px] font-mono tabular-nums text-[#5C5E60] dark:text-[#A9ABAE] block">
                                        ({(entry.durationMinutes / 60).toFixed(2)}h)
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleContinueEntry(entry);
                                          setTasksModalUser(null);
                                        }}
                                        className="p-1.5 text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#003F9B] dark:hover:text-[#FFFAF8] rounded-md hover:bg-[#DFE7F4] dark:hover:bg-[#003F9B]/35 transition-colors cursor-pointer"
                                        title="Continuar esta tarea en el temporizador"
                                      >
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingEntry(entry);
                                          setTasksModalUser(null);
                                        }}
                                        className="p-1.5 text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#5E47DF] dark:hover:text-[#FFFAF8] rounded-md hover:bg-[#5E47DF]/12 dark:hover:bg-[#5E47DF]/28 transition-colors cursor-pointer"
                                        title="Editar registro"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 bg-[#F4F6FB] dark:bg-[#141313]/75 border-t border-[#E3E8F2] dark:border-[#8F9193]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#5C5E60] dark:text-[#A9ABAE] font-mono tabular-nums">
                  {modalEntries.length} {modalEntries.length === 1 ? 'registro' : 'registros'} ·{' '}
                  <strong className="text-[#003F9B] dark:text-[#B8A9FF]">
                    {formatMinutesToHours(modalTotalMinutes)}
                  </strong>
                </span>

                <button
                  type="button"
                  onClick={() => setTasksModalUser(null)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#003F9B] hover:bg-[#00327D] dark:bg-[#222128] dark:hover:bg-[#2D2B36] dark:border dark:border-[#8F9193]/30 text-[#FFFAF8] font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
