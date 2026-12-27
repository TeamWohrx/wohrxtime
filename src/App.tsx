/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  ActiveTimer,
  DepartmentArea,
  Project,
  TimeEntry,
  Timesheet,
  User,
} from './types';
import {
  INITIAL_PROJECTS,
  INITIAL_USERS,
} from './data/mockData';
import {
  subscribeToUsers,
  subscribeToProjects,
  subscribeToTimeEntries,
  subscribeToTimesheets,
  saveTimeEntry,
  deleteTimeEntry,
  saveProject,
  deleteProject,
  saveTimesheet,
  deleteUser,
  seedInitialDataIfEmpty,
  ensureAuthBootstrap,
  getUserCredentialByLegajo,
  saveUserPasswordHash,
  updateUserLegajo,
  batchUpdateUserLegajos,
  isDemoEntryId,
  isDemoTimesheetId,
  isRemovedUser,
  purgeAllDemoEntriesAndTimesheets,
  purgeRemovedUsersFromFirestore,
  migrateDepartmentsInFirestore,
  clearAllTimeRecordsFromFirestore,
} from './services/firestoreService';
import { Navbar } from './components/Navigation/Navbar';
import { LoginView } from './components/Auth/LoginView';
import { TimeTrackerView } from './components/TimeTracker/TimeTrackerView';
import { TimesheetView } from './components/Timesheets/TimesheetView';
import { ReportsView } from './components/Reports/ReportsView';
import { ProjectsView } from './components/Projects/ProjectsView';
import { decimalHoursToMinutes, formatSecondsToDigital, toISODateString } from './utils/timeUtils';
import { AREA_COLORS, normalizeDepartmentArea } from './utils/areaStyles';
import {
  DEFAULT_ACCOUNT_SEEDS,
  generateTemporaryPassword,
  hashPassword,
  isPrimaryAdmin,
  isValidLegajoFormat,
  normalizeLegajoKey,
  verifyPassword,
} from './utils/authUtils';

const STORAGE_KEYS = {
  USERS: 'cronosflow_users_v4',
  CURRENT_USER_ID: 'cronosflow_current_user_id_v4',
  PROJECTS: 'cronosflow_projects_v4',
  ENTRIES: 'cronosflow_entries_v4',
  TIMESHEETS: 'cronosflow_timesheets_v4',
  TIMER: 'cronosflow_active_timer_v4',
  DARK_MODE: 'cronosflow_dark_mode_v4',
};

export default function App() {
  // Navigation tab
  const [currentTab, setCurrentTab] = useState<'tracker' | 'timesheets' | 'reports' | 'projects'>(
    'tracker'
  );

  // Dark Mode State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DARK_MODE);
      if (saved !== null) return JSON.parse(saved);
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DARK_MODE, JSON.stringify(isDarkMode));
    } catch {}
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Authenticated session user (kept in memory only — no passwordless auto-login)
  const [authenticatedUser, setAuthenticatedUser] = useState<User | null>(null);
  const [isBootstrappingAuth, setIsBootstrappingAuth] = useState<boolean>(true);
  const [isSyncActive, setIsSyncActive] = useState<boolean>(false);

  // Users
  const [users, setUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USERS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const normalized: User[] = parsed
            .filter((u: User) => !isRemovedUser(u))
            .map((u: User) => ({
              ...u,
              area: normalizeDepartmentArea(u.area, u.id, u.name),
            }));

          const alreadySyncedV2 = localStorage.getItem('wohrx_roster_v2_synced') === '1';
          if (!alreadySyncedV2) {
            const existingIds = new Set(normalized.map((u) => u.id));
            const existingNames = new Set(normalized.map((u) => u.name.toLowerCase().trim()));
            for (const initUser of INITIAL_USERS) {
              if (!existingIds.has(initUser.id) && !existingNames.has(initUser.name.toLowerCase().trim())) {
                normalized.push(initUser);
              }
            }
          }

          if (normalized.length > 0) return normalized;
        }
      }
      return INITIAL_USERS;
    } catch {
      return INITIAL_USERS;
    }
  });

  // Current User (Defaults to Nahir Mendoza)
  const [currentUser, setCurrentUser] = useState<User>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
      const found = users.find((u) => u.id === savedId && !isRemovedUser(u));
      return found || users.find((u) => u.name.includes('Nahir')) || users[0] || INITIAL_USERS[0];
    } catch {
      return INITIAL_USERS.find((u) => u.name.includes('Nahir')) || INITIAL_USERS[0];
    }
  });

  // Projects
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PROJECTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const normalized: Project[] = parsed.map((p: Project) => ({
            ...p,
            area: normalizeDepartmentArea(p.area, undefined, p.name),
          }));
          if (localStorage.getItem('wohrx_legal_proj_v2_done') !== '1') {
            const existingIds = new Set(normalized.map((p) => p.id));
            for (const initProj of INITIAL_PROJECTS) {
              if (!existingIds.has(initProj.id)) {
                normalized.push(initProj);
              }
            }
          }
          return normalized;
        }
      }
      return INITIAL_PROJECTS;
    } catch {
      return INITIAL_PROJECTS;
    }
  });

  // Time Entries (Clean start, filtered of demo mock data)
  const [entries, setEntries] = useState<TimeEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((e) => !isDemoEntryId(e.id))
            .map((e: TimeEntry) => ({
              ...e,
              userArea: normalizeDepartmentArea(e.userArea, e.userId, e.userName),
            }));
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  // Timesheets (Clean start, filtered of demo mock data)
  const [timesheets, setTimesheets] = useState<Timesheet[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TIMESHEETS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((t) => !isDemoTimesheetId(t.id))
            .map((t: Timesheet) => ({
              ...t,
              userArea: normalizeDepartmentArea(t.userArea, t.userId, t.userName),
            }));
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  // Active Timer state (Timestamp-based with wall-clock calculation)
  const [timer, setTimer] = useState<ActiveTimer>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TIMER);
      if (saved) {
        const parsed: ActiveTimer = JSON.parse(saved);
        if (parsed.isRunning && !parsed.isPaused && parsed.startTime) {
          const current = (parsed.accumulatedSeconds || 0) + Math.floor((Date.now() - parsed.startTime) / 1000);
          return {
            ...parsed,
            accumulatedSeconds: parsed.accumulatedSeconds || 0,
            elapsedSeconds: Math.max(0, current),
          };
        }
        return {
          ...parsed,
          accumulatedSeconds: parsed.accumulatedSeconds || 0,
        };
      }
    } catch {}
    return {
      isRunning: false,
      isPaused: false,
      startTime: null,
      accumulatedSeconds: 0,
      elapsedSeconds: 0,
      projectName: 'Tecnología y Proyectos Digitales',
      description: '',
    };
  });

  // Always attach real-time Firestore listeners immediately on mount
  useEffect(() => {
    setIsSyncActive(true);

    // Initial check and seed basic team users & projects if cloud database is empty,
    // migrate legacy department names, then bootstrap default salted credential hashes & legajos.
    seedInitialDataIfEmpty()
      .then(() => migrateDepartmentsInFirestore())
      .then(() => ensureAuthBootstrap())
      .catch((err) => {
        console.warn('Seed/migration/auth bootstrap check:', err);
      })
      .finally(() => {
        setIsBootstrappingAuth(false);
      });

    // Automatically purge any lingering demo/fake entries from Firestore
    purgeAllDemoEntriesAndTimesheets().catch((err) => {
      console.warn('Demo purge check:', err);
    });

    // Automatically purge users that no longer belong to the organization
    purgeRemovedUsersFromFirestore().catch((err) => {
      console.warn('Removed users purge check:', err);
    });

    // Listen for real-time changes across all connected computers
    const unsubUsers = subscribeToUsers((serverUsers) => {
      if (serverUsers && serverUsers.length > 0) {
        setUsers(serverUsers);
        setCurrentUser((prev) => {
          const stillExists = serverUsers.find((u) => u.id === prev.id);
          if (stillExists) return stillExists;
          return serverUsers.find((u) => u.name.includes('Nahir')) || serverUsers[0];
        });
        setAuthenticatedUser((prev) => {
          if (!prev) return null;
          return serverUsers.find((u) => u.id === prev.id) || prev;
        });
      }
    });

    const unsubProjects = subscribeToProjects((serverProjects) => {
      if (serverProjects && serverProjects.length > 0) {
        setProjects(serverProjects);
      }
    });

    const unsubEntries = subscribeToTimeEntries((serverEntries) => {
      // Ensure no demo entry leaks into active state
      setEntries(serverEntries.filter((e) => !isDemoEntryId(e.id)));
    });

    const unsubTimesheets = subscribeToTimesheets((serverTimesheets) => {
      // Ensure no demo timesheet leaks into active state
      setTimesheets(serverTimesheets.filter((t) => !isDemoTimesheetId(t.id)));
    });

    return () => {
      unsubUsers();
      unsubProjects();
      unsubEntries();
      unsubTimesheets();
    };
  }, []);

  // Helper to ensure a project exists in state and Firestore
  const ensureProjectExists = (projectName: string, area: DepartmentArea): Project => {
    const trimmed = projectName.trim();
    const existing = projects.find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) return existing;

    const newProject: Project = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      area: area,
      color: AREA_COLORS[area] || '#003F9B',
      budgetHours: 80,
      status: 'active',
      description: `Iniciativa de ${area}`,
    };

    setProjects((prev) => [...prev, newProject]);
    saveProject(newProject).catch((err) => console.error('Error saving project to cloud:', err));
    return newProject;
  };

  // Local Storage persistence backup
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, currentUser.id);
      localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
      localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
      localStorage.setItem(STORAGE_KEYS.TIMESHEETS, JSON.stringify(timesheets));
      localStorage.setItem(STORAGE_KEYS.TIMER, JSON.stringify(timer));
    } catch (e) {
      console.error('Storage write error', e);
    }
  }, [users, currentUser, projects, entries, timesheets, timer]);

  // Timer Tick & Background Tab Synchronization Hook
  // Uses real Date.now() timestamp math so time never halts or lags when user works in another screen or tab
  useEffect(() => {
    if (!timer.isRunning || timer.isPaused || !timer.startTime) {
      return;
    }

    const syncElapsed = () => {
      setTimer((prev) => {
        if (!prev.isRunning || prev.isPaused || !prev.startTime) return prev;
        const current = (prev.accumulatedSeconds || 0) + Math.floor((Date.now() - prev.startTime) / 1000);
        if (prev.elapsedSeconds === current) return prev;
        return {
          ...prev,
          elapsedSeconds: Math.max(0, current),
        };
      });
    };

    // Immediate sync
    syncElapsed();

    // 250ms interval ensures seconds tick cleanly and smoothly without drift
    const interval = setInterval(syncElapsed, 250);

    // Immediate recalculation as soon as the user refocuses the window or switches tabs
    const handleVisibilityOrFocus = () => {
      syncElapsed();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pageshow', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pageshow', handleVisibilityOrFocus);
    };
  }, [timer.isRunning, timer.isPaused, timer.startTime, timer.accumulatedSeconds]);

  // Synchronize browser tab title with running timer so users can see the time from other windows
  useEffect(() => {
    if (timer.isRunning) {
      const digital = formatSecondsToDigital(timer.elapsedSeconds);
      const icon = timer.isPaused ? '⏸' : '▶';
      document.title = `${icon} ${digital} - Wohrxtime`;
    } else {
      document.title = 'Wohrxtime - Control de Tiempo y Planillas';
    }
  }, [timer.isRunning, timer.isPaused, timer.elapsedSeconds]);

  // Auth Handlers (Legajo/usuario + salted PBKDF2 password hash)
  const handleLoginWithLegajo = async (legajoInput: string, passwordInput: string) => {
    const genericError = 'Legajo o contraseña incorrectos.';
    const key = normalizeLegajoKey(legajoInput);
    if (!key || !passwordInput || !isValidLegajoFormat(legajoInput)) {
      throw new Error(genericError);
    }

    let credential = await getUserCredentialByLegajo(legajoInput);

    // Ensure default salted hash doc exists in Firestore if this is a known default account
    const matchingSeed = DEFAULT_ACCOUNT_SEEDS.find((s) => s.key === key);
    if (!credential && matchingSeed) {
      await ensureAuthBootstrap();
      credential = await getUserCredentialByLegajo(legajoInput);
    }

    if (!credential) {
      throw new Error(genericError);
    }

    const isValid = await verifyPassword(passwordInput, credential.passwordHash);
    if (!isValid) {
      throw new Error(genericError);
    }

    const matchedUser =
      users.find((u) => u.id === credential.userId) ||
      INITIAL_USERS.find((u) => u.id === credential.userId);

    if (!matchedUser) {
      throw new Error(genericError);
    }

    setAuthenticatedUser(matchedUser);
    setCurrentUser(matchedUser);
  };

  const handleLogout = () => {
    setAuthenticatedUser(null);
    setCurrentTab('tracker');
  };

  const canSwitchAccounts = isPrimaryAdmin(authenticatedUser);

  const handleSelectActiveUser = (user: User) => {
    if (!canSwitchAccounts) return;
    setCurrentUser(user);
  };

  const handleUpdateUserLegajo = async (user: User, newLegajo: string) => {
    const updated = await updateUserLegajo(
      user,
      newLegajo,
      users,
      authenticatedUser?.id || 'admin'
    );
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    if (currentUser.id === updated.id) setCurrentUser(updated);
    if (authenticatedUser?.id === updated.id) setAuthenticatedUser(updated);
  };

  const handleBatchUpdateLegajos = async (
    assignments: Array<{ userId: string; legajo: string }>
  ) => {
    const updatedList = await batchUpdateUserLegajos(
      assignments,
      users,
      authenticatedUser?.id || 'admin'
    );
    const updatedById = new Map(updatedList.map((u) => [u.id, u]));
    setUsers((prev) => prev.map((u) => updatedById.get(u.id) || u));
    const currentUpdated = updatedById.get(currentUser.id);
    if (currentUpdated) setCurrentUser(currentUpdated);
    if (authenticatedUser) {
      const authUpdated = updatedById.get(authenticatedUser.id);
      if (authUpdated) setAuthenticatedUser(authUpdated);
    }
  };

  const handleGenerateUserPassword = async (
    user: User,
    customPassword?: string
  ): Promise<string> => {
    const plainPassword =
      customPassword && customPassword.trim().length > 0
        ? customPassword.trim()
        : generateTemporaryPassword(10);
    const hash = await hashPassword(plainPassword);
    const updatedAt = await saveUserPasswordHash(
      user,
      hash,
      authenticatedUser?.id || 'admin'
    );
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, passwordUpdatedAt: updatedAt } : u))
    );
    if (currentUser.id === user.id) {
      setCurrentUser((prev) => ({ ...prev, passwordUpdatedAt: updatedAt }));
    }
    if (authenticatedUser?.id === user.id) {
      setAuthenticatedUser((prev) =>
        prev ? { ...prev, passwordUpdatedAt: updatedAt } : prev
      );
    }
    return plainPassword;
  };

  // Timer Handlers (Wall-clock accurate across multiple screens & background tabs)
  const handleStartTimer = (projectName: string, description: string) => {
    const proj = ensureProjectExists(projectName, currentUser.area);

    setTimer({
      isRunning: true,
      isPaused: false,
      startTime: Date.now(),
      accumulatedSeconds: 0,
      elapsedSeconds: 0,
      projectName: proj.name,
      projectId: proj.id,
      description,
    });
  };

  const handlePauseTimer = () => {
    setTimer((prev) => {
      if (!prev.isRunning || prev.isPaused) return prev;
      const currentSegment = prev.startTime
        ? Math.floor((Date.now() - prev.startTime) / 1000)
        : 0;
      const totalAccum = (prev.accumulatedSeconds || 0) + currentSegment;
      return {
        ...prev,
        isPaused: true,
        startTime: null,
        accumulatedSeconds: totalAccum,
        elapsedSeconds: totalAccum,
      };
    });
  };

  const handleResumeTimer = () => {
    setTimer((prev) => {
      if (!prev.isRunning || !prev.isPaused) return prev;
      return {
        ...prev,
        isPaused: false,
        startTime: Date.now(),
      };
    });
  };

  const handleStopTimer = () => {
    // Calculate exact wall-clock seconds right now
    const currentSegment =
      timer.isRunning && !timer.isPaused && timer.startTime
        ? Math.floor((Date.now() - timer.startTime) / 1000)
        : 0;
    const finalSeconds = (timer.accumulatedSeconds || 0) + currentSegment;

    if (finalSeconds < 5) {
      handleDiscardTimer();
      return;
    }

    const durationMinutes = Math.max(1, Math.round(finalSeconds / 60));
    const now = new Date();
    const todayStr = toISODateString(now);

    const pad = (n: number) => String(n).padStart(2, '0');
    const endTimeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const startDate = new Date(now.getTime() - finalSeconds * 1000);
    const startTimeStr = `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`;

    const proj = ensureProjectExists(timer.projectName || currentUser.area, currentUser.area);

    const newEntry: TimeEntry = {
      id: `entry-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userArea: currentUser.area,
      projectId: proj.id,
      projectName: proj.name,
      description: timer.description.trim() || 'Sesión de trabajo registrada',
      date: todayStr,
      startTime: startTimeStr,
      endTime: endTimeStr,
      durationMinutes,
      durationSeconds: finalSeconds,
      createdAt: now.toISOString(),
    };

    setEntries((prev) => [newEntry, ...prev]);
    saveTimeEntry(newEntry).catch((err) => console.error('Cloud save entry error:', err));

    setTimer({
      isRunning: false,
      isPaused: false,
      startTime: null,
      accumulatedSeconds: 0,
      elapsedSeconds: 0,
      projectName: currentUser.area,
      description: '',
    });
  };

  const handleDiscardTimer = () => {
    setTimer((prev) => ({
      ...prev,
      isRunning: false,
      isPaused: false,
      startTime: null,
      accumulatedSeconds: 0,
      elapsedSeconds: 0,
      description: '',
    }));
  };

  // Time Entry CRUD
  const handleAddManualEntry = (entryData: Omit<TimeEntry, 'id' | 'createdAt'>) => {
    const proj = ensureProjectExists(entryData.projectName, entryData.userArea);
    const newEntry: TimeEntry = {
      ...entryData,
      projectId: proj.id,
      projectName: proj.name,
      id: `entry-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setEntries((prev) => [newEntry, ...prev]);
    saveTimeEntry(newEntry).catch((err) => console.error('Cloud save entry error:', err));
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    deleteTimeEntry(id).catch((err) => console.error('Cloud delete entry error:', err));
  };

  const handleUpdateEntry = (updated: TimeEntry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    saveTimeEntry(updated).catch((err) => console.error('Cloud update entry error:', err));
  };

  // Timesheet cell modification (matrix editing by projectName)
  const handleSaveCellHours = (
    userId: string,
    projectName: string,
    dateStr: string,
    hours: number
  ) => {
    const targetUser = users.find((u) => u.id === userId) || currentUser;
    const proj = ensureProjectExists(projectName, targetUser.area);
    const newMinutes = decimalHoursToMinutes(hours);

    const existingIndex = entries.findIndex(
      (e) =>
        e.userId === userId &&
        e.projectName.toLowerCase() === projectName.toLowerCase() &&
        e.date === dateStr
    );

    if (hours <= 0) {
      if (existingIndex !== -1) {
        const toDelete = entries[existingIndex];
        setEntries((prev) => prev.filter((_, idx) => idx !== existingIndex));
        deleteTimeEntry(toDelete.id).catch((err) => console.error('Cloud delete error:', err));
      }
      return;
    }

    if (existingIndex !== -1) {
      const updatedEntry: TimeEntry = {
        ...entries[existingIndex],
        durationMinutes: newMinutes,
      };
      setEntries((prev) => {
        const copy = [...prev];
        copy[existingIndex] = updatedEntry;
        return copy;
      });
      saveTimeEntry(updatedEntry).catch((err) => console.error('Cloud update error:', err));
    } else {
      const newEntry: TimeEntry = {
        id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: userId,
        userName: targetUser.name,
        userArea: targetUser.area,
        projectId: proj.id,
        projectName: proj.name,
        description: `Horas en ${proj.name}`,
        date: dateStr,
        durationMinutes: newMinutes,
        createdAt: new Date().toISOString(),
      };
      setEntries((prev) => [newEntry, ...prev]);
      saveTimeEntry(newEntry).catch((err) => console.error('Cloud save error:', err));
    }
  };

  // Timesheet Approval Workflow Handlers
  const handleSubmitTimesheet = (timesheetId: string) => {
    const existing = timesheets.find((t) => t.id === timesheetId);
    let targetTs: Timesheet;

    if (existing) {
      targetTs = {
        ...existing,
        status: 'submitted',
        submittedAt: new Date().toISOString(),
        feedbackNote: undefined,
      };
      setTimesheets((prev) => prev.map((t) => (t.id === timesheetId ? targetTs : t)));
    } else {
      const parts = timesheetId.split('-');
      const userId = parts[1];
      const mondayStr = parts.slice(2).join('-');
      const user = users.find((u) => u.id === userId) || currentUser;

      targetTs = {
        id: timesheetId,
        userId,
        userName: user.name,
        userArea: user.area,
        weekStartDate: mondayStr,
        weekEndDate: mondayStr,
        status: 'submitted',
        submittedAt: new Date().toISOString(),
        totalMinutes: 0,
      };
      setTimesheets((prev) => [...prev, targetTs]);
    }

    saveTimesheet(targetTs).catch((err) => console.error('Cloud submit timesheet error:', err));
  };

  const handleApproveTimesheet = (timesheetId: string, reviewerName: string) => {
    const existing = timesheets.find((t) => t.id === timesheetId);
    if (!existing) return;

    const updatedTs: Timesheet = {
      ...existing,
      status: 'approved',
      approvedAt: new Date().toISOString(),
      reviewedBy: reviewerName,
      feedbackNote: 'Planilla revisada y aprobada por la administración.',
    };

    setTimesheets((prev) => prev.map((t) => (t.id === timesheetId ? updatedTs : t)));
    saveTimesheet(updatedTs).catch((err) => console.error('Cloud approve timesheet error:', err));
  };

  const handleRejectTimesheet = (timesheetId: string, feedbackNote: string) => {
    const existing = timesheets.find((t) => t.id === timesheetId);
    if (!existing) return;

    const updatedTs: Timesheet = {
      ...existing,
      status: 'rejected',
      reviewedBy: currentUser.name,
      feedbackNote: feedbackNote,
    };

    setTimesheets((prev) => prev.map((t) => (t.id === timesheetId ? updatedTs : t)));
    saveTimesheet(updatedTs).catch((err) => console.error('Cloud reject timesheet error:', err));
  };

  const handleRevertToDraft = (timesheetId: string) => {
    const existing = timesheets.find((t) => t.id === timesheetId);
    if (!existing) return;

    const updatedTs: Timesheet = { ...existing, status: 'draft' };
    setTimesheets((prev) => prev.map((t) => (t.id === timesheetId ? updatedTs : t)));
    saveTimesheet(updatedTs).catch((err) => console.error('Cloud revert timesheet error:', err));
  };

  // Project CRUD
  const handleAddProject = (newProjData: Omit<Project, 'id'>) => {
    const newProject: Project = {
      ...newProjData,
      id: `proj-${Date.now()}`,
    };
    setProjects((prev) => [...prev, newProject]);
    saveProject(newProject).catch((err) => console.error('Cloud save project error:', err));
  };

  const handleUpdateProject = (updated: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    saveProject(updated).catch((err) => console.error('Cloud update project error:', err));
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    deleteProject(id).catch((err) => console.error('Cloud delete project error:', err));
  };

  const handleDeleteUser = (userId: string) => {
    setUsers((prev) => {
      const remaining = prev.filter((u) => u.id !== userId);
      if (currentUser.id === userId && remaining.length > 0) {
        setCurrentUser(remaining.find((u) => u.name.includes('Nahir')) || remaining[0]);
      }
      return remaining;
    });
    deleteUser(userId).catch((err) => console.error('Cloud delete user error:', err));
  };

  const handleResetSeedData = async () => {
    setUsers(INITIAL_USERS);
    setCurrentUser(INITIAL_USERS.find((u) => u.name.includes('Nahir')) || INITIAL_USERS[0]);
    setProjects(INITIAL_PROJECTS);
    setEntries([]);
    setTimesheets([]);
    handleDiscardTimer();
    localStorage.removeItem(STORAGE_KEYS.ENTRIES);
    localStorage.removeItem(STORAGE_KEYS.TIMESHEETS);
    await seedInitialDataIfEmpty();
    await purgeAllDemoEntriesAndTimesheets();
  };

  const handleClearAllRecords = async () => {
    setEntries([]);
    setTimesheets([]);
    handleDiscardTimer();
    localStorage.removeItem(STORAGE_KEYS.ENTRIES);
    localStorage.removeItem(STORAGE_KEYS.TIMESHEETS);
    await clearAllTimeRecordsFromFirestore();
  };

  if (!authenticatedUser) {
    return (
      <LoginView
        onLogin={handleLoginWithLegajo}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        isBootstrapping={isBootstrappingAuth}
      />
    );
  }

  return (
    <div className="min-h-full flex flex-col bg-[#EBF0F8] dark:bg-transparent text-[#141313] dark:text-[#FFFAF8] transition-colors">
      {/* Top Bar Navigation */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        timer={timer}
        currentUser={currentUser}
        allUsers={users}
        onSelectUser={handleSelectActiveUser}
        canSwitchAccounts={canSwitchAccounts}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        onLogout={handleLogout}
        isSyncActive={isSyncActive}
      />


      {/* Main Content Viewport */}
      <main className="flex-1 pb-16">
        {currentTab === 'tracker' && (
          <TimeTrackerView
            timer={timer}
            onStartTimer={handleStartTimer}
            onPauseTimer={handlePauseTimer}
            onResumeTimer={handleResumeTimer}
            onStopTimer={handleStopTimer}
            onDiscardTimer={handleDiscardTimer}
            entries={entries}
            projects={projects}
            currentUser={currentUser}
            authenticatedUser={authenticatedUser}
            allUsers={users}
            onSelectUser={canSwitchAccounts ? handleSelectActiveUser : undefined}
            onAddManualEntry={handleAddManualEntry}
            onDeleteEntry={handleDeleteEntry}
            onUpdateEntry={handleUpdateEntry}
            onAddProject={handleAddProject}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {currentTab === 'timesheets' && (
          <TimesheetView
            entries={entries}
            projects={projects}
            timesheets={timesheets}
            currentUser={currentUser}
            allUsers={users}
            onSaveCellHours={handleSaveCellHours}
            onSubmitTimesheet={handleSubmitTimesheet}
            onApproveTimesheet={handleApproveTimesheet}
            onRejectTimesheet={handleRejectTimesheet}
            onRevertToDraft={handleRevertToDraft}
          />
        )}

        {currentTab === 'reports' && (
          <ReportsView
            entries={entries}
            projects={projects}
            currentUser={currentUser}
            allUsers={users}
          />
        )}

        {currentTab === 'projects' && (
          <ProjectsView
            projects={projects}
            allUsers={users}
            entries={entries}
            currentUser={currentUser}
            onAddProject={handleAddProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onDeleteUser={handleDeleteUser}
            onUpdateUserLegajo={handleUpdateUserLegajo}
            onBatchUpdateLegajos={handleBatchUpdateLegajos}
            onGenerateUserPassword={handleGenerateUserPassword}
            canManageAuth={authenticatedUser.role === 'admin'}
            onResetSeedData={handleResetSeedData}
          />
        )}
      </main>
    </div>
  );
}
