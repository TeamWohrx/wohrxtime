/**
 * Real-time Firestore synchronization service for CronosFlow / WohrxTime
 */
import {
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Project, TimeEntry, Timesheet, User, UserCredential } from '../types';
import {
  INITIAL_PROJECTS,
  INITIAL_USERS,
} from '../data/mockData';
import { normalizeDepartmentArea } from '../utils/areaStyles';
import {
  DEFAULT_ACCOUNT_SEEDS,
  PRIMARY_ADMIN_ID,
  PRIMARY_ADMIN_LEGAJO,
  getEffectiveLoginKey,
  isValidLegajoFormat,
  normalizeLegajoDisplay,
  normalizeLegajoKey,
} from '../utils/authUtils';

const COLLECTIONS = {
  USERS: 'users',
  PROJECTS: 'projects',
  TIME_ENTRIES: 'timeEntries',
  TIMESHEETS: 'timesheets',
} as const;

type FirestoreUserDoc = User & {
  passwordHash?: string;
};

/**
 * Strip passwordHash before returning User objects to React state / localStorage.
 */
function toPublicUser(docData: FirestoreUserDoc): User {
  const { passwordHash: _ignored, ...rest } = docData;
  return normalizeUserRecord(rest);
}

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
        const u = docSnap.data() as FirestoreUserDoc;
        if (!isRemovedUser(u)) {
          items.push(toPublicUser(u));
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
 * Bootstrap default accounts (16 legajos, Mario without legajo, and primary "administrador")
 * storing ONLY salted PBKDF2-SHA256 hashes on the existing /users collection.
 * Never overwrites existing passwords or custom legajos, and never touches /userCredentials.
 */
export async function ensureAuthBootstrap(): Promise<void> {
  const nowIso = new Date().toISOString();

  // 1. Ensure primary "administrador" user record and hash exist
  try {
    const adminSeed = INITIAL_USERS.find((u) => u.id === PRIMARY_ADMIN_ID);
    const adminCredSeed = DEFAULT_ACCOUNT_SEEDS.find((s) => s.key === PRIMARY_ADMIN_LEGAJO);
    const adminUserRef = doc(db, COLLECTIONS.USERS, PRIMARY_ADMIN_ID);
    const adminUserSnap = await getDoc(adminUserRef);

    if (!adminUserSnap.exists() && adminSeed && adminCredSeed) {
      await setDoc(
        adminUserRef,
        cleanForFirestore({
          ...adminSeed,
          legajo: PRIMARY_ADMIN_LEGAJO,
          passwordHash: adminCredSeed.passwordHash,
          passwordUpdatedAt: nowIso,
        })
      );
    } else if (adminUserSnap.exists() && adminCredSeed) {
      const data = adminUserSnap.data() as FirestoreUserDoc;
      if (!data.legajo || !data.passwordHash) {
        await setDoc(
          adminUserRef,
          cleanForFirestore({
            ...data,
            id: PRIMARY_ADMIN_ID,
            role: 'admin',
            legajo: data.legajo || PRIMARY_ADMIN_LEGAJO,
            passwordHash: data.passwordHash || adminCredSeed.passwordHash,
            passwordUpdatedAt: data.passwordUpdatedAt || nowIso,
          })
        );
      }
    }
  } catch (error) {
    console.warn('Primary admin bootstrap warning:', error);
    handleFirestoreError(error, OperationType.WRITE, `${COLLECTIONS.USERS}/${PRIMARY_ADMIN_ID}`);
  }

  // 2. Assign missing default legajos and salted PBKDF2 hashes on existing /users docs
  try {
    const usersSnap = await getDocs(collection(db, COLLECTIONS.USERS));
    const seedByUserId = new Map(DEFAULT_ACCOUNT_SEEDS.map((s) => [s.userId, s]));
    const existingIds = new Set<string>();
    const takenKeys = new Set<string>();

    for (const d of usersSnap.docs) {
      const data = d.data() as FirestoreUserDoc;
      existingIds.add(data.id || d.id);
      if (data.legajo) {
        takenKeys.add(normalizeLegajoKey(data.legajo));
      }
    }

    for (const d of usersSnap.docs) {
      const data = d.data() as FirestoreUserDoc;
      const uid = data.id || d.id;
      const seed = seedByUserId.get(uid);
      if (!seed) continue;

      let nextLegajo = data.legajo;
      let changed = false;

      if (!nextLegajo && seed.assignLegajoToUser) {
        const key = normalizeLegajoKey(seed.displayLegajo);
        if (!takenKeys.has(key)) {
          nextLegajo = seed.displayLegajo;
          takenKeys.add(key);
          changed = true;
        }
      }

      let nextHash = data.passwordHash;
      let nextUpdatedAt = data.passwordUpdatedAt;
      if (!nextHash) {
        nextHash = seed.passwordHash;
        nextUpdatedAt = nextUpdatedAt || nowIso;
        changed = true;
      }

      if (changed) {
        await setDoc(
          doc(db, COLLECTIONS.USERS, d.id),
          cleanForFirestore({
            ...normalizeUserRecord({ ...data, id: uid, legajo: nextLegajo }),
            passwordHash: nextHash,
            passwordUpdatedAt: nextUpdatedAt,
          })
        );
      }
    }

    // Create any missing INITIAL_USERS docs with default hash
    for (const initUser of INITIAL_USERS) {
      if (existingIds.has(initUser.id)) continue;
      const seed = seedByUserId.get(initUser.id);
      if (!seed) continue;
      await setDoc(
        doc(db, COLLECTIONS.USERS, initUser.id),
        cleanForFirestore({
          ...initUser,
          passwordHash: seed.passwordHash,
          passwordUpdatedAt: nowIso,
        })
      );
    }
  } catch (error) {
    console.warn('Default users/auth sync note:', error);
  }
}

/**
 * Resolve a credential record from /users by legajo (or Mario / administrador).
 * Returns the salted PBKDF2 hash stored on Firestore (never plaintext).
 */
export async function getUserCredentialByLegajo(
  legajo: string
): Promise<UserCredential | null> {
  const key = normalizeLegajoKey(legajo);
  if (!key || !isValidLegajoFormat(key)) return null;

  try {
    const usersSnap = await getDocs(collection(db, COLLECTIONS.USERS));
    for (const d of usersSnap.docs) {
      const data = d.data() as FirestoreUserDoc;
      if (isRemovedUser(data)) continue;
      const effectiveKey = getEffectiveLoginKey({ ...data, id: data.id || d.id });
      if (!effectiveKey || normalizeLegajoKey(effectiveKey) !== key) continue;

      const seed = DEFAULT_ACCOUNT_SEEDS.find((s) => s.userId === (data.id || d.id));
      const storedHash = data.passwordHash || seed?.passwordHash;
      if (!storedHash) return null;

      return {
        legajo: effectiveKey,
        userId: data.id || d.id,
        passwordHash: storedHash,
        mustChangePassword: false,
        updatedAt: data.passwordUpdatedAt || new Date().toISOString(),
        updatedBy: 'users',
      };
    }

    // Fallback check against default seed ID if users collection was temporarily empty
    const matchingSeed = DEFAULT_ACCOUNT_SEEDS.find((s) => s.key === key);
    if (matchingSeed) {
      return {
        legajo: matchingSeed.displayLegajo,
        userId: matchingSeed.userId,
        passwordHash: matchingSeed.passwordHash,
        mustChangePassword: false,
        updatedAt: new Date().toISOString(),
        updatedBy: 'default-seed',
      };
    }

    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, COLLECTIONS.USERS);
    throw error;
  }
}

/**
 * Save or replace a user's salted PBKDF2 password hash directly on /users/{userId}.
 * Preserves existing fields (keeps Mario without legajo).
 */
export async function saveUserPasswordHash(
  user: User,
  passwordHash: string,
  _updatedBy: string
): Promise<string> {
  const effectiveKey = getEffectiveLoginKey(user);
  const displayLegajo = normalizeLegajoDisplay(effectiveKey || '');
  if (!displayLegajo || !isValidLegajoFormat(displayLegajo)) {
    throw new Error('El integrante debe tener un número de legajo o usuario válido antes de cambiar la contraseña.');
  }

  const nowIso = new Date().toISOString();
  const path = `${COLLECTIONS.USERS}/${user.id}`;

  try {
    const userRef = doc(db, COLLECTIONS.USERS, user.id);
    const snap = await getDoc(userRef);
    const baseData = snap.exists() ? (snap.data() as FirestoreUserDoc) : user;

    await setDoc(
      userRef,
      cleanForFirestore({
        ...normalizeUserRecord({ ...baseData, id: user.id }),
        passwordHash,
        passwordUpdatedAt: nowIso,
      })
    );

    return nowIso;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

/**
 * Update a single user's legajo, enforcing uniqueness and preserving any existing password hash.
 */
export async function updateUserLegajo(
  user: User,
  newLegajoRaw: string,
  allUsers: User[],
  _updatedBy: string
): Promise<User> {
  const newLegajo = normalizeLegajoDisplay(newLegajoRaw);
  if (!isValidLegajoFormat(newLegajo)) {
    throw new Error('El legajo solo puede tener letras, números, "-" o "_" (máx. 40 caracteres).');
  }

  const newKey = normalizeLegajoKey(newLegajo);
  const duplicate = allUsers.find(
    (u) => u.id !== user.id && u.legajo && normalizeLegajoKey(u.legajo) === newKey
  );
  if (duplicate) {
    throw new Error(`El legajo "${newLegajo}" ya está asignado a ${duplicate.name}.`);
  }

  const userRef = doc(db, COLLECTIONS.USERS, user.id);
  const snap = await getDoc(userRef);
  const existingData: Partial<FirestoreUserDoc> = snap.exists()
    ? (snap.data() as FirestoreUserDoc)
    : {};

  const updatedDoc: FirestoreUserDoc = {
    ...existingData,
    ...normalizeUserRecord({ ...user, legajo: newLegajo }),
    id: user.id,
    legajo: newLegajo,
    ...(existingData.passwordHash ? { passwordHash: existingData.passwordHash } : {}),
  };

  await setDoc(userRef, cleanForFirestore(updatedDoc));
  return toPublicUser(updatedDoc);
}

/**
 * Batch update legajos after validating uniqueness across the entire resulting roster.
 */
export async function batchUpdateUserLegajos(
  assignments: Array<{ userId: string; legajo: string }>,
  allUsers: User[],
  updatedBy: string
): Promise<User[]> {
  const userById = new Map(allUsers.map((u) => [u.id, u]));
  const finalLegajoByKey = new Map<string, string>();

  // Seed with untouched users
  const updatedIds = new Set(assignments.map((a) => a.userId));
  for (const u of allUsers) {
    if (!updatedIds.has(u.id) && u.legajo) {
      finalLegajoByKey.set(normalizeLegajoKey(u.legajo), u.id);
    }
  }

  // Validate incoming batch
  for (const item of assignments) {
    const clean = normalizeLegajoDisplay(item.legajo);
    if (!isValidLegajoFormat(clean)) {
      throw new Error(`Legajo inválido: "${item.legajo}".`);
    }
    const key = normalizeLegajoKey(clean);
    const existingOwner = finalLegajoByKey.get(key);
    if (existingOwner && existingOwner !== item.userId) {
      const ownerName = userById.get(existingOwner)?.name || existingOwner;
      throw new Error(`El legajo "${clean}" está duplicado (asignado a ${ownerName}).`);
    }
    finalLegajoByKey.set(key, item.userId);
  }

  // Apply updates sequentially so credential migration is deterministic
  const updatedUsers: User[] = [];
  let workingUsers = [...allUsers];
  for (const item of assignments) {
    const target = userById.get(item.userId);
    if (!target) continue;
    const saved = await updateUserLegajo(target, item.legajo, workingUsers, updatedBy);
    updatedUsers.push(saved);
    workingUsers = workingUsers.map((u) => (u.id === saved.id ? saved : u));
  }

  return updatedUsers;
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
