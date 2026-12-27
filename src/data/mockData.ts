import { DepartmentArea, Project, TimeEntry, Timesheet, User } from '../types';
import { getMondayOfWeek, toISODateString } from '../utils/timeUtils';

export const INITIAL_USERS: User[] = [
  // Marketing y Business Development
  {
    id: 'user-alvaro',
    name: 'Alvaro Vargas',
    email: 'alvaro.vargas@empresa.com',
    role: 'member',
    area: 'Marketing y Business Development',
    legajo: 'WHX1743',
  },
  {
    id: 'user-martin',
    name: 'Martin Wunkhaus',
    email: 'martin.wunkhaus@empresa.com',
    role: 'member',
    area: 'Marketing y Business Development',
    legajo: 'WHX2649',
  },
  {
    id: 'user-sofia',
    name: 'Sofía Caiguara',
    email: 'sofia.caiguara@empresa.com',
    role: 'member',
    area: 'Marketing y Business Development',
    legajo: 'WHXN109',
  },

  // Diseño e Identidad
  {
    id: 'user-camila',
    name: 'Camila Correa',
    email: 'camila.correa@empresa.com',
    role: 'member',
    area: 'Diseño e Identidad',
    legajo: 'WHX4817',
  },
  {
    id: 'user-fiama',
    name: 'Fiama Mesa',
    email: 'fiama.mesa@empresa.com',
    role: 'member',
    area: 'Diseño e Identidad',
    legajo: 'WHXN103',
  },

  // Legal, Compliance, Risk & Governance
  {
    id: 'user-betiana',
    name: 'Betiana Garnero',
    email: 'betiana.garnero@empresa.com',
    role: 'member',
    area: 'Legal, Compliance, Risk & Governance',
    legajo: 'WHXN104',
  },
  {
    id: 'user-leandro',
    name: 'Leandro Yannelli',
    email: 'leandro.yannelli@empresa.com',
    role: 'member',
    area: 'Legal, Compliance, Risk & Governance',
    legajo: 'WHXN106',
  },

  // RRHH y Operaciones
  {
    id: 'user-zoe',
    name: 'Zoe Padilla',
    email: 'zoe.padilla@empresa.com',
    role: 'member',
    area: 'RRHH y Operaciones',
    legajo: 'WHX5631',
  },
  {
    id: 'user-malena',
    name: 'Malena Duarte',
    email: 'malena.duarte@empresa.com',
    role: 'member',
    area: 'RRHH y Operaciones',
    legajo: 'WHX4076',
  },
  {
    id: 'user-valentin',
    name: 'Valentin Fleitas',
    email: 'valentin.fleitas@empresa.com',
    role: 'member',
    area: 'RRHH y Operaciones',
    legajo: 'WHX8523',
  },
  {
    id: 'user-elizabet',
    name: 'Elizabet Castellanos',
    email: 'elizabet.castellanos@empresa.com',
    role: 'member',
    area: 'RRHH y Operaciones',
    legajo: 'WHXN107',
  },
  {
    id: 'user-luz',
    name: 'Luz Torres',
    email: 'luz.torres@empresa.com',
    role: 'member',
    area: 'RRHH y Operaciones',
    legajo: 'WHXN108',
  },

  // Tecnología y Proyectos Digitales
  {
    id: 'user-eduardo',
    name: 'Eduardo Donaire',
    email: 'eduardo.donaire@empresa.com',
    role: 'member',
    area: 'Tecnología y Proyectos Digitales',
    legajo: 'WHX3248',
  },
  {
    id: 'user-nahir',
    name: 'Nahir Mendoza',
    email: 'nahir.mendoza@empresa.com',
    role: 'member',
    area: 'Tecnología y Proyectos Digitales',
    legajo: 'WHX6915',
  },
  {
    id: 'user-valeria',
    name: 'Valeria Fernández',
    email: 'valeria.fernandez@empresa.com',
    role: 'member',
    area: 'Tecnología y Proyectos Digitales',
    legajo: 'WHXN101',
  },
  {
    id: 'user-ivan',
    name: 'Ivan Ales',
    email: 'ivan.ales@empresa.com',
    role: 'member',
    area: 'Tecnología y Proyectos Digitales',
    legajo: 'WHXN105',
  },

  // Administrador
  {
    id: 'user-mario',
    name: 'Mario Tabares',
    email: 'mario.tabares@empresa.com',
    role: 'admin',
    area: 'Administrador',
  },
  {
    id: 'user-administrador',
    name: 'Administrador Principal',
    email: 'administrador@wohrx.local',
    role: 'admin',
    area: 'Administrador',
    legajo: 'administrador',
  },
];

// Default projects aligned with Wohrx V6-2026 & updated departments:
// Azul #003F9B (Tecnología y Proyectos Digitales), Teal #0D9488 (Diseño e Identidad),
// Magenta #FF3282 (Marketing y Business Development), Violeta #5E47DF (RRHH y Operaciones),
// Negro #141313 (Administrador)
export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'proj-sistemas',
    name: 'Tecnología & Data Analytics',
    area: 'Tecnología y Proyectos Digitales',
    color: '#003F9B',
    budgetHours: 160,
    status: 'active',
    description: 'Gestión de datos, infraestructura, seguridad y proyectos digitales.',
  },
  {
    id: 'proj-diseno',
    name: 'Diseño e Identidad Visual',
    area: 'Diseño e Identidad',
    color: '#0D9488',
    budgetHours: 160,
    status: 'active',
    description: 'Identidad corporativa, piezas gráficas, sistemas visuales y diseño UX/UI.',
  },
  {
    id: 'proj-marketing',
    name: 'Marketing & Business Development',
    area: 'Marketing y Business Development',
    color: '#FF3282',
    budgetHours: 160,
    status: 'active',
    description: 'Campañas de comunicación, pauta digital, branding y desarrollo comercial.',
  },
  {
    id: 'proj-rrhh',
    name: 'RRHH y Operaciones',
    area: 'RRHH y Operaciones',
    color: '#5E47DF',
    budgetHours: 160,
    status: 'active',
    description: 'Gestión del talento, operaciones, cultura corporativa y clima laboral.',
  },
  {
    id: 'proj-legal',
    name: 'Legal, Compliance, Risk & Governance',
    area: 'Legal, Compliance, Risk & Governance',
    color: '#D97706',
    budgetHours: 120,
    status: 'active',
    description: 'Asesoría jurídica, cumplimiento normativo, matriz de riesgos y gobernanza.',
  },
  {
    id: 'proj-administracion',
    name: 'Administración & Legal',
    area: 'Administrador',
    color: '#141313',
    budgetHours: 120,
    status: 'active',
    description: 'Planificación estratégica, marco legal, auditorías y control de gestión.',
  },
  {
    id: 'proj-dev-software',
    name: 'Desarrollo Software & Plataforma',
    area: 'Tecnología y Proyectos Digitales',
    color: '#003F9B',
    budgetHours: 80,
    status: 'active',
    description: 'Mantenimiento del código, nuevas features e integraciones.',
  },
  {
    id: 'proj-campanas',
    name: 'Campañas & Pauta Digital',
    area: 'Marketing y Business Development',
    color: '#FF3282',
    budgetHours: 80,
    status: 'active',
    description: 'Estrategias de performance, anuncios y métricas.',
  },
  {
    id: 'proj-seleccion',
    name: 'Selección de Personal & Onboarding',
    area: 'RRHH y Operaciones',
    color: '#5E47DF',
    budgetHours: 60,
    status: 'active',
    description: 'Procesos de reclutamiento e inducción de nuevos ingresos.',
  },
];

export function generateSeedTimeEntries(): TimeEntry[] {
  const today = new Date();
  const currentMon = getMondayOfWeek(today);

  const getOffsetDate = (dayOffset: number): string => {
    const d = new Date(currentMon);
    d.setDate(currentMon.getDate() + dayOffset);
    return toISODateString(d);
  };

  return [
    // Nahir Mendoza (Tecnología y Proyectos Digitales)
    {
      id: 'entry-nahir-1',
      userId: 'user-nahir',
      userName: 'Nahir Mendoza',
      userArea: 'Tecnología y Proyectos Digitales',
      projectId: 'proj-sistemas',
      projectName: 'Tecnología & Data Analytics',
      description: 'Implementación de control de sesiones y optimización de componentes en React',
      date: getOffsetDate(0), // Lunes
      startTime: '09:00',
      endTime: '13:00',
      durationMinutes: 240, // 4h
      createdAt: '2026-10-26T13:00:00Z',
    },
    {
      id: 'entry-nahir-2',
      userId: 'user-nahir',
      userName: 'Nahir Mendoza',
      userArea: 'Tecnología y Proyectos Digitales',
      projectId: 'proj-dev-software',
      projectName: 'Desarrollo Software & Plataforma',
      description: 'Revisión de políticas de seguridad en base de datos y tests automatizados',
      date: getOffsetDate(0), // Lunes
      startTime: '14:00',
      endTime: '18:00',
      durationMinutes: 240, // 4h
      createdAt: '2026-10-26T18:00:00Z',
    },
    {
      id: 'entry-nahir-3',
      userId: 'user-nahir',
      userName: 'Nahir Mendoza',
      userArea: 'Tecnología y Proyectos Digitales',
      projectId: 'proj-sistemas',
      projectName: 'Tecnología & Data Analytics',
      description: 'Integración de módulo de exportación de reportes y pruebas de interfaz',
      date: getOffsetDate(1), // Martes
      startTime: '09:00',
      endTime: '17:00',
      durationMinutes: 480, // 8h
      createdAt: '2026-10-27T17:00:00Z',
    },
    {
      id: 'entry-nahir-4',
      userId: 'user-nahir',
      userName: 'Nahir Mendoza',
      userArea: 'Tecnología y Proyectos Digitales',
      projectId: 'proj-dev-software',
      projectName: 'Desarrollo Software & Plataforma',
      description: 'Refactorización del almacenamiento local y validación de formularios',
      date: getOffsetDate(2), // Miércoles
      startTime: '09:00',
      endTime: '16:30',
      durationMinutes: 450, // 7.5h
      createdAt: '2026-10-28T16:30:00Z',
    },

    // Eduardo Donaire (Tecnología y Proyectos Digitales)
    {
      id: 'entry-eduardo-1',
      userId: 'user-eduardo',
      userName: 'Eduardo Donaire',
      userArea: 'Tecnología y Proyectos Digitales',
      projectId: 'proj-sistemas',
      projectName: 'Tecnología & Data Analytics',
      description: 'Monitoreo de latencia en servidores y balanceador de carga',
      date: getOffsetDate(0),
      startTime: '08:30',
      endTime: '16:30',
      durationMinutes: 480,
      createdAt: '2026-10-26T16:30:00Z',
    },

    // Alvaro Vargas (Marketing y Business Development)
    {
      id: 'entry-alvaro-1',
      userId: 'user-alvaro',
      userName: 'Alvaro Vargas',
      userArea: 'Marketing y Business Development',
      projectId: 'proj-marketing',
      projectName: 'Marketing & Business Development',
      description: 'Optimización de palabras clave y presupuesto en Google Ads',
      date: getOffsetDate(0),
      startTime: '09:00',
      endTime: '17:00',
      durationMinutes: 480,
      createdAt: '2026-10-26T17:00:00Z',
    },
    {
      id: 'entry-alvaro-2',
      userId: 'user-alvaro',
      userName: 'Alvaro Vargas',
      userArea: 'Marketing y Business Development',
      projectId: 'proj-campanas',
      projectName: 'Campañas & Pauta Digital',
      description: 'Reporte de conversiones y ROI de pauta semanal',
      date: getOffsetDate(1),
      startTime: '09:00',
      endTime: '17:00',
      durationMinutes: 480,
      createdAt: '2026-10-27T17:00:00Z',
    },

    // Martin Wunkhaus (Marketing y Business Development)
    {
      id: 'entry-martin-1',
      userId: 'user-martin',
      userName: 'Martin Wunkhaus',
      userArea: 'Marketing y Business Development',
      projectId: 'proj-marketing',
      projectName: 'Marketing & Business Development',
      description: 'Diseño de carruseles informativos para LinkedIn e Instagram',
      date: getOffsetDate(0),
      startTime: '10:00',
      endTime: '18:00',
      durationMinutes: 480,
      createdAt: '2026-10-26T18:00:00Z',
    },

    // Zoe Padilla (RRHH y Operaciones)
    {
      id: 'entry-zoe-31-10',
      userId: 'user-zoe',
      userName: 'Zoe Padilla',
      userArea: 'RRHH y Operaciones',
      projectId: 'proj-rrhh',
      projectName: 'RRHH y Operaciones',
      description: 'Entrevistas a candidatos y evaluación técnica de talentos',
      date: getOffsetDate(5),
      startTime: '09:00',
      endTime: '13:00',
      durationMinutes: 240,
      createdAt: '2026-10-31T13:00:00Z',
    },
    {
      id: 'entry-zoe-01-11',
      userId: 'user-zoe',
      userName: 'Zoe Padilla',
      userArea: 'RRHH y Operaciones',
      projectId: 'proj-rrhh',
      projectName: 'RRHH y Operaciones',
      description: 'Actualización de legajos, base de talentos y reporte de equipo',
      date: getOffsetDate(6),
      startTime: '10:00',
      endTime: '14:00',
      durationMinutes: 240,
      createdAt: '2026-11-01T14:00:00Z',
    },

    // Malena Duarte (RRHH y Operaciones)
    {
      id: 'entry-malena-1',
      userId: 'user-malena',
      userName: 'Malena Duarte',
      userArea: 'RRHH y Operaciones',
      projectId: 'proj-rrhh',
      projectName: 'RRHH y Operaciones',
      description: 'Encuesta trimestral de satisfacción y bienestar del equipo',
      date: getOffsetDate(1),
      startTime: '09:30',
      endTime: '17:30',
      durationMinutes: 480,
      createdAt: '2026-10-27T17:30:00Z',
    },

    // Mario Tabares (Administrador)
    {
      id: 'entry-mario-1',
      userId: 'user-mario',
      userName: 'Mario Tabares',
      userArea: 'Administrador',
      projectId: 'proj-administracion',
      projectName: 'Administración & Legal',
      description: 'Revisión y validación de planillas horarias de los equipos',
      date: getOffsetDate(0),
      startTime: '08:30',
      endTime: '16:30',
      durationMinutes: 480,
      createdAt: '2026-10-26T16:30:00Z',
    },
  ];
}

export function generateSeedTimesheets(): Timesheet[] {
  const today = new Date();
  const currentMon = getMondayOfWeek(today);
  const currentSun = new Date(currentMon);
  currentSun.setDate(currentMon.getDate() + 6);

  const prevMon = new Date(currentMon);
  prevMon.setDate(currentMon.getDate() - 7);
  const prevSun = new Date(prevMon);
  prevSun.setDate(prevMon.getDate() + 6);

  return [
    {
      id: `ts-user-nahir-${toISODateString(currentMon)}`,
      userId: 'user-nahir',
      userName: 'Nahir Mendoza',
      userArea: 'Tecnología y Proyectos Digitales',
      weekStartDate: toISODateString(currentMon),
      weekEndDate: toISODateString(currentSun),
      status: 'draft',
      totalMinutes: 1650,
    },
    {
      id: `ts-user-alvaro-${toISODateString(currentMon)}`,
      userId: 'user-alvaro',
      userName: 'Alvaro Vargas',
      userArea: 'Marketing y Business Development',
      weekStartDate: toISODateString(currentMon),
      weekEndDate: toISODateString(currentSun),
      status: 'submitted',
      submittedAt: `${toISODateString(currentMon)}T18:00:00Z`,
      totalMinutes: 960,
    },
    {
      id: `ts-user-zoe-${toISODateString(currentMon)}`,
      userId: 'user-zoe',
      userName: 'Zoe Padilla',
      userArea: 'RRHH y Operaciones',
      weekStartDate: toISODateString(currentMon),
      weekEndDate: toISODateString(currentSun),
      status: 'submitted',
      submittedAt: `${toISODateString(currentSun)}T14:30:00Z`,
      totalMinutes: 480,
    },
    {
      id: `ts-user-zoe-${toISODateString(prevMon)}`,
      userId: 'user-zoe',
      userName: 'Zoe Padilla',
      userArea: 'RRHH y Operaciones',
      weekStartDate: toISODateString(prevMon),
      weekEndDate: toISODateString(prevSun),
      status: 'approved',
      submittedAt: `${toISODateString(prevSun)}T18:00:00Z`,
      approvedAt: `${toISODateString(currentMon)}T09:00:00Z`,
      reviewedBy: 'Mario Tabares (Administrador)',
      feedbackNote: 'Jornadas semanales cumplidas conforme a las metas del área de RRHH y Operaciones.',
      totalMinutes: 2400,
    },
  ];
}

// Keep unused DepartmentArea import satisfied cleanly if needed by callers
export type { DepartmentArea };
