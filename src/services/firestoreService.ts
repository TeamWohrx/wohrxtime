/**
 * Real-time Firestore synchronization service for CronosFlow / WohrxTime
 */
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Project, TimeEntry, Timesheet, User } from '../types';
import {
  INITIAL_PROJECTS,
  INITIAL_USERS,
} from '../data/mockData';
import { normalizeDepartmentArea } from '../utils/areaStyles';

const COLLECTIONS = {
  USERS: 'users',
  PROJECTS: 'projects',
  TIME_ENTRIES: 'timeEntries',
  TIMESHEETS: 'timesheets',
} as const;

/**
 * Remove undefined properties so Firestore setDoc does not throw
 */
function cleanForFirestore<T extends Record<string, any>>(obj: T): T {
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as T;
}

export const REMOVED_USER_IDS = new Set<string>(['user-aylen', 'user-jennifer']);

export function isRemovedUser(user: Partial<User> | null | undefined): boolean {
  if (!user) return false;
  if (user.id && REMOVED_USER_IDS.has(user.id)) return true;
  const nameLower = (user.name || '').toLowerCase().trim();
  const emailLower = (user.email || '').toLowerCase().trim();
  return (
    nameLower === 'aylen figueroa' ||
    nameLower === 'aylen' ||
    emailLower === 'aylen.figueroa@empresa.com' ||
    nameLower === 'jennifer pintos' ||
    nameLower === 'jennifer' ||
    emailLower === 'jennifer.pintos@empresa.com'
  );
}

function normalizeUserRecord(u: User): User {
  return {
    ...u,
    area: normalizeDepartmentArea(u.area, u.id, u.name),
  };
}

function normalizeProjectRecord(p: Project): Project {
  return {
    ...p,
    area: normalizeDepartmentArea(p.area, undefined, p.name),
  };
}

function normalizeTimeEntryRecord(e: TimeEntry): TimeEntry {
  return {
    ...e,
    userArea: normalizeDepartmentArea(e.userArea, e.userId, e.userName),
  };
}

function normalizeTimesheetRecord(t: Timesheet): Timesheet {
  return {
    ...t,
    userArea: normalizeDepartmentArea(t.userArea, t.userId, t.userName),
  };
}

/**
 * Subscribe to all users in real-time
 */
export function subscribeToUsers(onUpdate: (users: User[]) => void): () => void {
  const colRef = collection(db, COLLECTIONS.USERS);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: User[] = [];
      snapshot.forEach((docSnap) => {
        const u = docSnap.data() as User;
        if (!isRemovedUser(u)) {
          items.push(normalizeUserRecord(u));
        }
      });
      if (items.length > 0) {
        onUpdate(items);
      }
    },
    (error) => {
      console.warn('Real-time users subscription warning:', error);
      handleFirestoreError(error, OperationType.GET, COLLECTIONS.USERS);
    }
  );
}

/**
 * Subscribe to all projects in real-time
 */
export function subscribeToProjects(onUpdate: (projects: Project[]) => void): () => void {
  const colRef = collection(db, COLLECTIONS.PROJECTS);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: Project[] = [];
      snapshot.forEach((docSnap) => {
        items.push(normalizeProjectRecord(docSnap.data() as Project));
      });
      if (items.length > 0) {
        onUpdate(items);
      }
    },
    (error) => {
      console.warn('Real-time projects subscription warning:', error);
      handleFirestoreError(error, OperationType.GET, COLLECTIONS.PROJECTS);
    }
  );
}

/**
 * Subscribe to all time entries in real-time
 */
export function subscribeToTimeEntries(onUpdate: (entries: TimeEntry[]) => void): () => void {
  const colRef = collection(db, COLLECTIONS.TIME_ENTRIES);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: TimeEntry[] = [];
      snapshot.forEach((docSnap) => {
        items.push(normalizeTimeEntryRecord(docSnap.data() as TimeEntry));
      });
      onUpdate(items);
    },
    (error) => {
      console.warn('Real-time time entries subscription warning:', error);
      handleFirestoreError(error, OperationType.GET, COLLECTIONS.TIME_ENTRIES);
    }
  );
}

/**
 * Subscribe to all timesheets in real-time
 */
export function subscribeToTimesheets(onUpdate: (timesheets: Timesheet[]) => void): () => void {
  const colRef = collection(db, COLLECTIONS.TIMESHEETS);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: Timesheet[] = [];
      snapshot.forEach((docSnap) => {
        items.push(normalizeTimesheetRecord(docSnap.data() as Timesheet));
      });
      onUpdate(items);
    },
    (error) => {
      console.warn('Real-time timesheets subscription warning:', error);
      handleFirestoreError(error, OperationType.GET, COLLECTIONS.TIMESHEETS);
    }
  );
}

/**
 * Save or update a single time entry
 */
export async function saveTimeEntry(entry: TimeEntry): Promise<void> {
  const path = `${COLLECTIONS.TIME_ENTRIES}/${entry.id}`;
  try {
    const docRef = doc(db, COLLECTIONS.TIME_ENTRIES, entry.id);
    await setDoc(docRef, cleanForFirestore(normalizeTimeEntryRecord(entry)));
  } catch (error) {
    console.error('Error saving time entry:', error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a time entry
 */
export async function deleteTimeEntry(id: string): Promise<void> {
  const path = `${COLLECTIONS.TIME_ENTRIES}/${id}`;
  try {
    const docRef = doc(db, COLLECTIONS.TIME_ENTRIES, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting time entry:', error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Save or update a project
 */
export async function saveProject(project: Project): Promise<void> {
  const path = `${COLLECTIONS.PROJECTS}/${project.id}`;
  try {
    const docRef = doc(db, COLLECTIONS.PROJECTS, project.id);
    await setDoc(docRef, cleanForFirestore(normalizeProjectRecord(project)));
  } catch (error) {
    console.error('Error saving project:', error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a project
 */
export async function deleteProject(id: string): Promise<void> {
  const path = `${COLLECTIONS.PROJECTS}/${id}`;
  try {
    const docRef = doc(db, COLLECTIONS.PROJECTS, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting project:', error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Save or update a timesheet
 */
export async function saveTimesheet(timesheet: Timesheet): Promise<void> {
  const path = `${COLLECTIONS.TIMESHEETS}/${timesheet.id}`;
  try {
    const docRef = doc(db, COLLECTIONS.TIMESHEETS, timesheet.id);
    await setDoc(docRef, cleanForFirestore(normalizeTimesheetRecord(timesheet)));
  } catch (error) {
    console.error('Error saving timesheet:', error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Save or update a user profile
 */
export async function saveUser(user: User): Promise<void> {
  const path = `${COLLECTIONS.USERS}/${user.id}`;
  try {
    const docRef = doc(db, COLLECTIONS.USERS, user.id);
    await setDoc(docRef, cleanForFirestore(normalizeUserRecord(user)));
  } catch (error) {
    console.error('Error saving user:', error);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a user profile from Firestore
 */
export async function deleteUser(id: string): Promise<void> {
  const path = `${COLLECTIONS.USERS}/${id}`;
  try {
    const docRef = doc(db, COLLECTIONS.USERS, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Error deleting user:', error);
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Permanently removes users who no longer belong to the organization from Firestore
 */
export async function purgeRemovedUsersFromFirestore(): Promise<number> {
  let deletedCount = 0;
  try {
    const usersCol = collection(db, COLLECTIONS.USERS);
    const usersSnap = await getDocs(usersCol);
    for (const d of usersSnap.docs) {
      const data = d.data() as User;
      if (REMOVED_USER_IDS.has(d.id) || isRemovedUser(data)) {
        await deleteDoc(doc(db, COLLECTIONS.USERS, d.id));
        deletedCount++;
      }
    }
    if (deletedCount > 0) {
      console.log(`Purged ${deletedCount} removed user(s) from Firestore.`);
    }
  } catch (error) {
    console.error('Error purging removed users from cloud:', error);
  }
  return deletedCount;
}

const NEW_ROSTER_V2_IDS = new Set<string>([
  'user-valeria',
  'user-ivan',
  'user-fiama',
  'user-betiana',
  'user-leandro',
  'user-elizabet',
  'user-luz',
  'user-sofia',
]);

/**
 * Migrates legacy department names ('Marketing', 'Sistemas', 'RRHH') in existing Firestore
 * documents (users, projects, timeEntries, timesheets) and adds newly onboarded team members
 * while preserving all existing records.
 */
export async function migrateDepartmentsInFirestore(): Promise<number> {
  let updatedCount = 0;
  try {
    // 1. Migrate users & add newly onboarded v2 collaborators if missing
    const usersSnap = await getDocs(collection(db, COLLECTIONS.USERS));
    const existingUserIds = new Set<string>();
    const existingUserNames = new Set<string>();

    for (const d of usersSnap.docs) {
      const data = d.data() as User;
      if (isRemovedUser(data)) continue;
      const uid = data.id || d.id;
      existingUserIds.add(uid);
      if (data.name) existingUserNames.add(data.name.toLowerCase().trim());

      const normalized = normalizeDepartmentArea(data.area, uid, data.name);
      if (data.area !== normalized) {
        await setDoc(
          doc(db, COLLECTIONS.USERS, d.id),
          cleanForFirestore({ ...data, id: uid, area: normalized })
        );
        updatedCount++;
      }
    }

    if (!usersSnap.empty) {
      let alreadySyncedV2 = false;
      try {
        alreadySyncedV2 = localStorage.getItem('wohrx_roster_v2_synced') === '1';
      } catch {}

      const hasAnyV2InCloud = Array.from(NEW_ROSTER_V2_IDS).some((id) => existingUserIds.has(id));
      if (!alreadySyncedV2 && !hasAnyV2InCloud) {
        for (const u of INITIAL_USERS) {
          if (
            NEW_ROSTER_V2_IDS.has(u.id) &&
            !existingUserIds.has(u.id) &&
            !existingUserNames.has(u.name.toLowerCase().trim())
          ) {
            await setDoc(doc(db, COLLECTIONS.USERS, u.id), cleanForFirestore(u));
            updatedCount++;
          }
        }
        try {
          localStorage.setItem('wohrx_roster_v2_synced', '1');
        } catch {}
      }
    }

    // 2. Migrate projects & ensure default 'Diseño e Identidad' and 'Legal' initiatives exist on migration
    const projectsSnap = await getDocs(collection(db, COLLECTIONS.PROJECTS));
    let hasDisenoProject = false;
    let hasLegalProject = false;
    for (const d of projectsSnap.docs) {
      const data = d.data() as Project;
      if (d.id === 'proj-diseno' || data.area === 'Diseño e Identidad') {
        hasDisenoProject = true;
      }
      if (d.id === 'proj-legal' || data.area === 'Legal, Compliance, Risk & Governance') {
        hasLegalProject = true;
      }
      const normalized = normalizeDepartmentArea(data.area, undefined, data.name);
      if (data.area !== normalized) {
        await setDoc(
          doc(db, COLLECTIONS.PROJECTS, d.id),
          cleanForFirestore({ ...data, area: normalized })
        );
        updatedCount++;
      }
    }

    if (!projectsSnap.empty && !hasDisenoProject) {
      try {
        const seededFlag = localStorage.getItem('wohrx_diseno_proj_seeded_v1');
        if (!seededFlag) {
          const disenoProj = INITIAL_PROJECTS.find((p) => p.id === 'proj-diseno');
          if (disenoProj) {
            await setDoc(
              doc(db, COLLECTIONS.PROJECTS, disenoProj.id),
              cleanForFirestore(disenoProj)
            );
            localStorage.setItem('wohrx_diseno_proj_seeded_v1', '1');
            updatedCount++;
          }
        }
      } catch {}
    }

    if (!projectsSnap.empty && !hasLegalProject) {
      try {
        const seededFlag = localStorage.getItem('wohrx_legal_proj_v2_done');
        if (!seededFlag) {
          const legalProj = INITIAL_PROJECTS.find((p) => p.id === 'proj-legal');
          if (legalProj) {
            await setDoc(
              doc(db, COLLECTIONS.PROJECTS, legalProj.id),
              cleanForFirestore(legalProj)
            );
            localStorage.setItem('wohrx_legal_proj_v2_done', '1');
            updatedCount++;
          }
        }
      } catch {}
    }

    // 3. Migrate timeEntries
    const entriesSnap = await getDocs(collection(db, COLLECTIONS.TIME_ENTRIES));
    for (const d of entriesSnap.docs) {
      const data = d.data() as TimeEntry;
      if (isDemoEntryId(d.id)) continue;
      const normalized = normalizeDepartmentArea(data.userArea, data.userId, data.userName);
      if (data.userArea !== normalized) {
        await setDoc(
          doc(db, COLLECTIONS.TIME_ENTRIES, d.id),
          cleanForFirestore({ ...data, userArea: normalized })
        );
        updatedCount++;
      }
    }

    // 4. Migrate timesheets
    const tsSnap = await getDocs(collection(db, COLLECTIONS.TIMESHEETS));
    for (const d of tsSnap.docs) {
      const data = d.data() as Timesheet;
      if (isDemoTimesheetId(d.id)) continue;
      const normalized = normalizeDepartmentArea(data.userArea, data.userId, data.userName);
      if (data.userArea !== normalized) {
        await setDoc(
          doc(db, COLLECTIONS.TIMESHEETS, d.id),
          cleanForFirestore({ ...data, userArea: normalized })
        );
        updatedCount++;
      }
    }

    if (updatedCount > 0) {
      console.log(`Migrated/synced ${updatedCount} Firestore record(s).`);
    }
  } catch (error) {
    console.warn('Department/roster migration note:', error);
  }
  return updatedCount;
}

/**
 * Seed initial structure (users & default area projects) if empty in Firestore.
 * NOTE: Real-world timeEntries and timesheets are NEVER seeded automatically with fake data.
 */
export async function seedInitialDataIfEmpty(): Promise<void> {
  try {
    const usersCol = collection(db, COLLECTIONS.USERS);
    const existingUsers = await getDocs(usersCol);

    if (existingUsers.empty) {
      console.log('Seeding initial team users into Firestore...');
      for (const u of INITIAL_USERS) {
        await setDoc(doc(db, COLLECTIONS.USERS, u.id), cleanForFirestore(u));
      }
    }

    const projectsCol = collection(db, COLLECTIONS.PROJECTS);
    const existingProjects = await getDocs(projectsCol);

    if (existingProjects.empty) {
      console.log('Seeding initial area projects into Firestore...');
      for (const p of INITIAL_PROJECTS) {
        await setDoc(doc(db, COLLECTIONS.PROJECTS, p.id), cleanForFirestore(p));
      }
    }
  } catch (error) {
    console.warn('Initial seeding note (cloud data already exists or concurrent init):', error);
  }
}

/**
 * Checks whether an ID belongs to the initial demo/fictitious seed data
 */
export function isDemoEntryId(id: string): boolean {
  if (!id) return false;
  return (
    id.startsWith('entry-nahir-') ||
    id.startsWith('entry-eduardo-') ||
    id.startsWith('entry-alvaro-') ||
    id.startsWith('entry-martin-') ||
    id.startsWith('entry-zoe-') ||
    id.startsWith('entry-malena-') ||
    id.startsWith('entry-mario-') ||
    id.startsWith('entry-aylen-') ||
    id.startsWith('entry-camila-') ||
    id.startsWith('entry-valentin-') ||
    id.startsWith('seed-')
  );
}

export function isDemoTimesheetId(id: string): boolean {
  if (!id) return false;
  return (
    id.startsWith('ts-user-nahir-') ||
    id.startsWith('ts-user-alvaro-') ||
    id.startsWith('ts-user-zoe-') ||
    id.startsWith('seed-')
  );
}

/**
 * Permanently purges all fictitious demo entries and timesheets from Firestore
 */
export async function purgeAllDemoEntriesAndTimesheets(): Promise<{
  deletedEntries: number;
  deletedTimesheets: number;
}> {
  let deletedEntries = 0;
  let deletedTimesheets = 0;

  try {
    const entriesCol = collection(db, COLLECTIONS.TIME_ENTRIES);
    const entriesSnap = await getDocs(entriesCol);

    for (const d of entriesSnap.docs) {
      if (isDemoEntryId(d.id)) {
        await deleteDoc(doc(db, COLLECTIONS.TIME_ENTRIES, d.id));
        deletedEntries++;
      }
    }

    const timesheetsCol = collection(db, COLLECTIONS.TIMESHEETS);
    const timesheetsSnap = await getDocs(timesheetsCol);

    for (const d of timesheetsSnap.docs) {
      if (isDemoTimesheetId(d.id)) {
        await deleteDoc(doc(db, COLLECTIONS.TIMESHEETS, d.id));
        deletedTimesheets++;
      }
    }

    console.log(
      `Purged demo data from Firestore: ${deletedEntries} entries, ${deletedTimesheets} timesheets`
    );
  } catch (error) {
    console.error('Error purging demo data from cloud:', error);
  }

  return { deletedEntries, deletedTimesheets };
}

/**
 * Clear all time entries and timesheets (for fresh team production start)
 */
export async function clearAllTimeRecordsFromFirestore(): Promise<void> {
  try {
    const entriesCol = collection(db, COLLECTIONS.TIME_ENTRIES);
    const entriesSnap = await getDocs(entriesCol);
    for (const d of entriesSnap.docs) {
      await deleteDoc(doc(db, COLLECTIONS.TIME_ENTRIES, d.id));
    }

    const timesheetsCol = collection(db, COLLECTIONS.TIMESHEETS);
    const timesheetsSnap = await getDocs(timesheetsCol);
    for (const d of timesheetsSnap.docs) {
      await deleteDoc(doc(db, COLLECTIONS.TIMESHEETS, d.id));
    }
  } catch (error) {
    console.error('Error clearing time records:', error);
  }
}
