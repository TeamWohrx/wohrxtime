import React, { useState } from 'react';
import { DepartmentArea, Project, TimeEntry, User } from '../../types';
import { formatDurationHuman, minutesToDecimalHours } from '../../utils/timeUtils';
import { DEPARTMENT_AREAS, getAreaStyle, getInitials } from '../../utils/areaStyles';
import {
  FolderKanban,
  Users,
  Plus,
  Edit2,
  Trash2,
  Check,
  AlertTriangle,
  RotateCcw,
  Shield,
  KeyRound,
  Copy,
  FileSpreadsheet,
  Loader2,
  X,
} from 'lucide-react';
import { LegajosImportModal } from './LegajosImportModal';
import { MARIO_USER_ID, PRIMARY_ADMIN_ID, getEffectiveLoginKey } from '../../utils/authUtils';

interface ProjectsViewProps {
  projects: Project[];
  allUsers: User[];
  entries: TimeEntry[];
  currentUser?: User;
  onAddProject: (project: Omit<Project, 'id'>) => void;
  onUpdateProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onDeleteUser?: (id: string) => void;
  onUpdateUserLegajo?: (user: User, newLegajo: string) => Promise<void>;
  onBatchUpdateLegajos?: (assignments: Array<{ userId: string; legajo: string }>) => Promise<void>;
  onGenerateUserPassword?: (user: User, customPassword?: string) => Promise<string>;
  canManageAuth?: boolean;
  onResetSeedData: () => void;
}

// Preset colors aligned with Wohrx V6 Brandbook
const PRESET_COLORS = [
  '#003F9B', // Wohrx Azul (Tecnología y Proyectos Digitales)
  '#0D9488', // Wohrx Teal (Diseño e Identidad)
  '#FF3282', // Wohrx Magenta (Marketing y Business Development)
  '#D97706', // Ámbar Ejecutivo (Legal, Compliance, Risk & Governance)
  '#5E47DF', // Wohrx Violeta (RRHH y Operaciones)
  '#141313', // Wohrx Negro (Administrador)
  '#8F9193', // Wohrx Gris (Orden & Aire)
  '#3B82F6', // Azul Digital
  '#10B981', // Esmeralda
  '#F59E0B', // Ámbar
];

const AREAS: DepartmentArea[] = DEPARTMENT_AREAS;

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  allUsers,
  entries,
  currentUser,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onDeleteUser,
  onUpdateUserLegajo,
  onBatchUpdateLegajos,
  onGenerateUserPassword,
  canManageAuth,
  onResetSeedData,
}) => {
  const [activeTab, setActiveTab] = useState<'projects' | 'team'>('projects');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const isAdmin = canManageAuth ?? currentUser?.role === 'admin';

  // Legajo & Password management states (admin only)
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingLegajoUser, setEditingLegajoUser] = useState<User | null>(null);
  const [legajoInput, setLegajoInput] = useState('');
  const [legajoError, setLegajoError] = useState<string | null>(null);
  const [isSavingLegajo, setIsSavingLegajo] = useState(false);
  const [generatingPasswordUserId, setGeneratingPasswordUserId] = useState<string | null>(null);
  const [passwordTargetUser, setPasswordTargetUser] = useState<User | null>(null);
  const [passwordMode, setPasswordMode] = useState<'auto' | 'manual'>('auto');
  const [manualPasswordInput, setManualPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [oneTimePasswordData, setOneTimePasswordData] = useState<{
    userName: string;
    legajo: string;
    password: string;
  } | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [teamFeedback, setTeamFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Project Form Modal
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [projectName, setProjectName] = useState('');
  const [projectArea, setProjectArea] = useState<DepartmentArea>('Tecnología y Proyectos Digitales');
  const [projectColor, setProjectColor] = useState(PRESET_COLORS[0]);
  const [projectBudget, setProjectBudget] = useState('80');
  const [projectDesc, setProjectDesc] = useState('');

  // Open modal for creating project
  const handleOpenNewProject = () => {
    setEditingProject(null);
    setProjectName('');
    setProjectArea('Tecnología y Proyectos Digitales');
    setProjectColor(PRESET_COLORS[0]);
    setProjectBudget('80');
    setProjectDesc('');
    setShowProjectModal(true);
  };

  // Open modal for editing project
  const handleOpenEditProject = (proj: Project) => {
    setEditingProject(proj);
    setProjectName(proj.name);
    setProjectArea(proj.area);
    setProjectColor(proj.color);
    setProjectBudget(String(proj.budgetHours));
    setProjectDesc(proj.description || '');
    setShowProjectModal(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();

    if (editingProject) {
      onUpdateProject({
        ...editingProject,
        name: projectName.trim(),
        area: projectArea,
        color: projectColor,
        budgetHours: parseFloat(projectBudget) || 0,
        description: projectDesc.trim(),
      });
    } else {
      onAddProject({
        name: projectName.trim(),
        area: projectArea,
        color: projectColor,
        budgetHours: parseFloat(projectBudget) || 0,
        status: 'active',
        description: projectDesc.trim(),
      });
    }
    setShowProjectModal(false);
  };

  // Compute metrics per project
  const projectMetrics = projects.map((p) => {
    const projEntries = entries.filter((e) => e.projectId === p.id);
    const totalMinutes = projEntries.reduce((acc, e) => acc + e.durationMinutes, 0);
    const totalHours = minutesToDecimalHours(totalMinutes);
    const budgetPercent = p.budgetHours > 0 ? Math.round((totalHours / p.budgetHours) * 100) : 0;
    const isOverBudget = totalHours > p.budgetHours && p.budgetHours > 0;

    return {
      project: p,
      totalMinutes,
      totalHours,
      budgetPercent,
      isOverBudget,
      entriesCount: projEntries.length,
    };
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
      {/* Top Header — Wohrx V6 editorial header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#8F9193]/25 dark:border-[#8F9193]/22">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="wohrx-heading-mark" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-[#003F9B] dark:text-[#FFFAF8]">
              Proyectos y equipo por áreas
            </h1>
          </div>
          <p className="text-sm text-[#5C5E60] dark:text-[#A9ABAE] mt-1 pl-4">
            Organizá las iniciativas de cada departamento y consultá las horas acumuladas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'projects' && (
            <button
              onClick={handleOpenNewProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#FFFAF8] bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E47DF]/45 rounded-lg shadow-sm transition-colors cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Proyecto</span>
            </button>
          )}

          {activeTab === 'team' && isAdmin && onBatchUpdateLegajos && (
            <button
              type="button"
              onClick={() => {
                setTeamFeedback(null);
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Importar legajos</span>
            </button>
          )}

          {/* Purge demo data button */}
          <button
            onClick={() => {
              if (
                confirm(
                  '¿Querés limpiar todos los registros de prueba (demo) de la base de datos para empezar desde cero?'
                )
              ) {
                onResetSeedData();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] bg-white dark:bg-[#1B1A20]/92 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg hover:bg-[#F8FAFD] dark:hover:bg-[#222128] dark:hover:border-[#5E47DF]/50 transition-colors cursor-pointer"
            title="Limpiar registros de prueba (demo)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Limpiar datos demo</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#8F9193]/12 dark:bg-[#1B1A20] border border-[#8F9193]/20 dark:border-[#8F9193]/22 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab('projects')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'projects'
              ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
              : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
          }`}
        >
          <FolderKanban className="w-3.5 h-3.5" />
          <span>Iniciativas y proyectos ({projects.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('team')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'team'
              ? 'bg-[#FFFAF8] dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#003F9B] dark:text-[#FFFAF8] shadow-xs'
              : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Equipo ({allUsers.length} integrantes)</span>
        </button>
      </div>

      {/* Projects List View */}
      {activeTab === 'projects' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projectMetrics.map(({ project, totalMinutes, totalHours, budgetPercent, isOverBudget, entriesCount }) => {
            const areaStyle = getAreaStyle(project.area);
            return (
              <div
                key={project.id}
                className="relative overflow-hidden bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/22 rounded-xl p-5 shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] flex flex-col justify-between space-y-4 hover:border-[#003F9B]/40 dark:hover:border-[#5E47DF]/55 transition-colors"
              >
                {/* Clean Top Color Bar */}
                <div
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ backgroundColor: project.color }}
                />

                {/* Card Header */}
                <div className="pt-0.5">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: project.color }}
                      />
                      <h3 className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8] truncate">
                        {project.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleOpenEditProject(project)}
                        className="p-1 text-slate-400 dark:text-[#A9ABAE] hover:text-[#003F9B] dark:hover:text-[#A8C7FA] rounded-md transition-colors cursor-pointer"
                        title="Editar proyecto"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteProject(project.id)}
                        className="p-1 text-slate-400 dark:text-[#A9ABAE] hover:text-rose-600 dark:hover:text-[#FF3282] rounded-md transition-colors cursor-pointer"
                        title="Eliminar proyecto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#A9ABAE] mb-2">
                    <span className={`font-semibold ${areaStyle.labelClass}`}>
                      Área: {project.area}
                    </span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{entriesCount} registros</span>
                  </div>

                  {project.description && (
                    <p className="text-xs text-slate-600 dark:text-[#D1D3D5] line-clamp-2">
                      {project.description}
                    </p>
                  )}
                </div>

                {/* Progress Bar of Target Hours */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-600 dark:text-[#A9ABAE] font-mono tabular-nums">
                      Tiempo: {formatDurationHuman(totalMinutes)} ({totalHours} h) / {project.budgetHours} h meta
                    </span>
                    <span
                      className={`font-mono tabular-nums font-bold ${
                        isOverBudget ? 'text-rose-600 dark:text-[#FF3282]' : 'text-[#141313] dark:text-[#FFFAF8]'
                      }`}
                    >
                      {budgetPercent}%
                    </span>
                  </div>

                  <div className="w-full h-2 bg-[#E3E8F2] dark:bg-[#8F9193]/22 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOverBudget
                          ? 'bg-rose-500 dark:bg-[#FF3282]'
                          : budgetPercent > 80
                          ? 'bg-[#FF3282] dark:bg-[#5E47DF]'
                          : 'bg-[#003F9B]'
                      }`}
                      style={{ width: `${Math.min(100, budgetPercent)}%` }}
                    />
                  </div>

                  {isOverBudget && (
                    <p className="text-[11px] text-rose-600 dark:text-[#FF3282] font-medium flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3" />
                      Superó el objetivo por {(totalHours - project.budgetHours).toFixed(1)} horas
                    </p>
                  )}
                </div>

                {/* Card Footer */}
                <div className="pt-3 border-t border-[#E3E8F2]/80 dark:border-[#8F9193]/20 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-[#A9ABAE] font-medium">Estado:</span>
                  <span className="font-semibold text-emerald-600 dark:text-[#A8C7FA] capitalize">
                    {project.status === 'active' ? 'Activo' : 'Archivado'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Team Members List View */}
      {activeTab === 'team' && (
        <div className="space-y-6">
          {teamFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                teamFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-[#003F9B]/26 border-emerald-200 dark:border-[#003F9B]/58 text-emerald-700 dark:text-[#FFFAF8]'
                  : 'bg-rose-50 dark:bg-[#FF3282]/18 border-rose-200 dark:border-[#FF3282]/50 text-rose-700 dark:text-[#FFFAF8]'
              }`}
            >
              <span>{teamFeedback.text}</span>
              <button
                type="button"
                onClick={() => setTeamFeedback(null)}
                className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-[#FFFAF8]/10 cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {AREAS.map((areaName) => {
            const members = allUsers.filter((u) => u.area === areaName);
            if (members.length === 0) return null;
            const areaStyle = getAreaStyle(areaName);

            return (
              <div
                key={areaName}
                className="bg-[#FFFAF8] dark:bg-[#1B1A20]/92 border border-[#8F9193]/25 dark:border-[#8F9193]/22 rounded-xl shadow-xs dark:shadow-[0_14px_38px_-20px_rgba(0,0,0,0.72)] overflow-hidden"
              >
                <div className={`h-1 w-full ${areaStyle.barClass}`} />
                <div className="px-5 py-3 bg-[#F5F7FB] dark:bg-[#141313]/75 border-b border-[#8F9193]/20 dark:border-[#8F9193]/20 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className={`font-bold text-sm ${areaStyle.labelClass}`}>
                      Área: {areaName}
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-[#A9ABAE]">
                      ({members.length} {members.length === 1 ? 'colaborador' : 'colaboradores'})
                    </span>
                  </div>
                  {areaName === 'Administrador' && (
                    <span className="text-xs text-[#5E47DF] dark:text-[#B8A9FF] font-medium flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" />
                      Aprobación de planillas
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#E3E8F2]/70 dark:divide-[#8F9193]/15">
                  {members.map((u) => {
                    const userEntries = entries.filter((e) => e.userId === u.id);
                    const userMin = userEntries.reduce((acc, e) => acc + e.durationMinutes, 0);
                    const userHours = minutesToDecimalHours(userMin);

                    return (
                      <div
                        key={u.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-[#5E47DF]/8 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full border text-xs font-bold flex items-center justify-center shrink-0 ${areaStyle.avatarClass}`}
                          >
                            {getInitials(u.name)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8]">
                                {u.name}
                              </p>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                                  u.legajo
                                    ? 'bg-[#003F9B]/8 dark:bg-[#003F9B]/26 text-[#003F9B] dark:text-[#A8C7FA] border-[#003F9B]/20 dark:border-[#003F9B]/55'
                                    : u.id === MARIO_USER_ID
                                    ? 'bg-[#5E47DF]/10 dark:bg-[#5E47DF]/26 text-[#5E47DF] dark:text-[#B8A9FF] border-[#5E47DF]/25 dark:border-[#5E47DF]/55'
                                    : 'bg-amber-50 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700/60'
                                }`}
                              >
                                {u.legajo
                                  ? `Legajo: ${u.legajo}`
                                  : u.id === MARIO_USER_ID
                                  ? 'Sin legajo (usuario: Mario)'
                                  : 'Sin legajo'}
                              </span>
                              {(u.passwordUpdatedAt || getEffectiveLoginKey(u)) && (
                                <span className="text-[11px] font-medium text-[#5C5E60] dark:text-[#A9ABAE]">
                                  · Clave activa
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-[#A9ABAE] font-mono">
                              {u.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 sm:gap-5 self-start sm:self-auto text-xs">
                          <div>
                            <span className="text-slate-500 dark:text-[#A9ABAE] block">Tiempo Acumulado:</span>
                            <span className="font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8] text-sm block">
                              {formatDurationHuman(userMin)}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-[#A9ABAE] font-mono tabular-nums block">
                              ({userHours}h)
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-[#A9ABAE] block">Registros:</span>
                            <span className="font-mono tabular-nums text-slate-700 dark:text-[#D1D3D5]">
                              {userEntries.length} tareas
                            </span>
                          </div>

                          {isAdmin && (onUpdateUserLegajo || onGenerateUserPassword) && (
                            <div className="flex items-center gap-1.5">
                              {onUpdateUserLegajo && u.id !== PRIMARY_ADMIN_ID && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingLegajoUser(u);
                                    setLegajoInput(u.legajo || '');
                                    setLegajoError(null);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-[#FFFAF8] bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-[#8F9193]/28 hover:border-[#003F9B]/40 dark:hover:border-[#5E47DF]/60 rounded-lg transition-colors cursor-pointer"
                                  title={u.legajo ? `Editar legajo de ${u.name}` : `Asignar legajo a ${u.name}`}
                                >
                                  <Edit2 className="w-3 h-3" />
                                  <span>{u.legajo ? 'Legajo' : 'Asignar legajo'}</span>
                                </button>
                              )}

                              {onGenerateUserPassword && (() => {
                                const loginKey = getEffectiveLoginKey(u);
                                return (
                                  <button
                                    type="button"
                                    disabled={!loginKey || generatingPasswordUserId === u.id}
                                    onClick={() => {
                                      if (!loginKey) return;
                                      setTeamFeedback(null);
                                      setPasswordError(null);
                                      setPasswordMode('auto');
                                      setManualPasswordInput('');
                                      setPasswordTargetUser(u);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#5E47DF] dark:text-[#B8A9FF] bg-[#5E47DF]/10 dark:bg-[#5E47DF]/24 border border-[#5E47DF]/20 dark:border-[#5E47DF]/50 hover:bg-[#5E47DF]/15 dark:hover:bg-[#5E47DF]/35 rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                    title={
                                      loginKey
                                        ? 'Cambiar o generar contraseña (reemplaza la anterior)'
                                        : 'Primero asigná un legajo'
                                    }
                                  >
                                    {generatingPasswordUserId === u.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <KeyRound className="w-3 h-3" />
                                    )}
                                    <span>Cambiar clave</span>
                                  </button>
                                );
                              })()}
                            </div>
                          )}

                          {onDeleteUser && u.role !== 'admin' && currentUser?.id !== u.id && (
                            <div>
                              {confirmDeleteUserId === u.id ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteUser(u.id);
                                      setConfirmDeleteUserId(null);
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 dark:bg-[#FF3282] dark:hover:brightness-95 rounded-md transition-colors cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="px-2 py-1 text-[11px] text-slate-600 dark:text-[#D1D3D5] hover:bg-slate-200 dark:hover:bg-[#222128] rounded-md cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(u.id)}
                                  className="p-1.5 text-slate-400 dark:text-[#A9ABAE] hover:text-rose-600 dark:hover:text-[#FF3282] rounded-md hover:bg-rose-50 dark:hover:bg-[#FF3282]/18 transition-colors cursor-pointer"
                                  title={`Dar de baja a ${u.name} de la organización`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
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

      {/* Project Modal */}
      {showProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProject}
            className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-md w-full shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] space-y-4"
          >
            <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
              {editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1">
                Nombre del Proyecto
              </label>
              <input
                type="text"
                placeholder="Ej. Automatización de Procesos Internos"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1">
                Área Responsable
              </label>
              <select
                value={projectArea}
                onChange={(e) => setProjectArea(e.target.value as DepartmentArea)}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1">
                Horas Estimadas / Objetivo
              </label>
              <input
                type="number"
                step="5"
                min="0"
                value={projectBudget}
                onChange={(e) => setProjectBudget(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] font-mono tabular-nums focus:outline-none dark:focus:border-[#5E47DF]"
              />
            </div>

            {/* Color picker */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1.5">
                Color Identificador
              </label>
              <div className="flex items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setProjectColor(c)}
                    className="w-6 h-6 rounded-full cursor-pointer flex items-center justify-center transition-transform hover:scale-110"
                    style={{ backgroundColor: c }}
                  >
                    {projectColor === c && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1">
                Descripción / Objetivos
              </label>
              <textarea
                rows={2}
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
                placeholder="Breve resumen del alcance o entregables..."
                className="w-full px-3 py-2 text-xs bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none dark:focus:border-[#5E47DF]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E8F2] dark:border-[#8F9193]/22">
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#222128] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg cursor-pointer shadow-sm active:scale-[0.98]"
              >
                Guardar Proyecto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Individual Legajo Modal */}
      {editingLegajoUser && onUpdateUserLegajo && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setLegajoError(null);
              setIsSavingLegajo(true);
              try {
                await onUpdateUserLegajo(editingLegajoUser, legajoInput);
                setTeamFeedback({
                  type: 'success',
                  text: `Legajo actualizado para ${editingLegajoUser.name}: ${legajoInput.trim()}.`,
                });
                setEditingLegajoUser(null);
              } catch (err) {
                setLegajoError(
                  err instanceof Error ? err.message : 'No se pudo guardar el legajo.'
                );
              } finally {
                setIsSavingLegajo(false);
              }
            }}
            className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-md w-full shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
                {editingLegajoUser.legajo ? 'Editar legajo' : 'Asignar legajo'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-0.5">
                {editingLegajoUser.name}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1">
                Número de legajo (nombre de usuario)
              </label>
              <input
                type="text"
                autoFocus
                required
                placeholder="Ej. WHX4817"
                value={legajoInput}
                onChange={(e) => {
                  setLegajoInput(e.target.value);
                  if (legajoError) setLegajoError(null);
                }}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
              />
              <p className="text-[11px] text-slate-500 dark:text-[#A9ABAE] mt-1">
                Si ya tenía contraseña generada, se conserva automáticamente bajo el nuevo legajo.
              </p>
            </div>

            {legajoError && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-[#FF3282]/16 border border-rose-200 dark:border-[#FF3282]/50 text-xs text-rose-700 dark:text-[#FFFAF8] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 dark:text-[#FF3282]" />
                <span>{legajoError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E8F2] dark:border-[#8F9193]/22">
              <button
                type="button"
                onClick={() => setEditingLegajoUser(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#222128] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingLegajo}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] disabled:opacity-60 rounded-lg cursor-pointer shadow-sm"
              >
                {isSavingLegajo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar legajo</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Change / Generate Password Modal */}
      {passwordTargetUser && onGenerateUserPassword && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPasswordError(null);
              const loginKey = getEffectiveLoginKey(passwordTargetUser);
              if (!loginKey) {
                setPasswordError('El integrante debe tener un legajo o usuario válido.');
                return;
              }
              if (passwordMode === 'manual' && manualPasswordInput.trim().length < 4) {
                setPasswordError('La contraseña debe tener al menos 4 caracteres.');
                return;
              }

              setGeneratingPasswordUserId(passwordTargetUser.id);
              try {
                const resultingPassword = await onGenerateUserPassword(
                  passwordTargetUser,
                  passwordMode === 'manual' ? manualPasswordInput.trim() : undefined
                );
                setCopiedPassword(false);
                setOneTimePasswordData({
                  userName: passwordTargetUser.name,
                  legajo: loginKey,
                  password: resultingPassword,
                });
                setPasswordTargetUser(null);
                setManualPasswordInput('');
              } catch (err) {
                setPasswordError(
                  err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.'
                );
              } finally {
                setGeneratingPasswordUserId(null);
              }
            }}
            className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-md w-full shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#5E47DF]/10 dark:bg-[#5E47DF]/26 text-[#5E47DF] dark:text-[#B8A9FF] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
                  Cambiar contraseña
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-0.5">
                  {passwordTargetUser.name} · Usuario{' '}
                  <span className="font-mono font-semibold text-[#141313] dark:text-[#FFFAF8]">
                    {getEffectiveLoginKey(passwordTargetUser)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#E3E8F2]/60 dark:bg-[#141313]/80 dark:border dark:border-[#8F9193]/20 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setPasswordMode('auto');
                  setPasswordError(null);
                }}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  passwordMode === 'auto'
                    ? 'bg-white dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#141313] dark:text-[#FFFAF8] shadow-xs'
                    : 'text-slate-600 dark:text-[#A9ABAE] dark:hover:text-[#FFFAF8]'
                }`}
              >
                Generar automática
              </button>
              <button
                type="button"
                onClick={() => {
                  setPasswordMode('manual');
                  setPasswordError(null);
                }}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  passwordMode === 'manual'
                    ? 'bg-white dark:bg-[#222128] dark:ring-1 dark:ring-[#8F9193]/28 text-[#141313] dark:text-[#FFFAF8] shadow-xs'
                    : 'text-slate-600 dark:text-[#A9ABAE] dark:hover:text-[#FFFAF8]'
                }`}
              >
                Definir manualmente
              </button>
            </div>

            {passwordMode === 'manual' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-[#D1D3D5] mb-1">
                  Nueva contraseña
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  minLength={4}
                  placeholder="Escribí la nueva contraseña"
                  value={manualPasswordInput}
                  onChange={(e) => {
                    setManualPasswordInput(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
                />
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-[#D1D3D5]">
                Se generará una contraseña aleatoria segura de 10 caracteres que se mostrará una sola vez para copiarla. Reemplaza la contraseña anterior inmediatamente.
              </p>
            )}

            {passwordError && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-[#FF3282]/16 border border-rose-200 dark:border-[#FF3282]/50 text-xs text-rose-700 dark:text-[#FFFAF8] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 dark:text-[#FF3282]" />
                <span>{passwordError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E8F2] dark:border-[#8F9193]/22">
              <button
                type="button"
                onClick={() => {
                  setPasswordTargetUser(null);
                  setManualPasswordInput('');
                  setPasswordError(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-[#F8FAFD] dark:hover:bg-[#222128] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={generatingPasswordUserId === passwordTargetUser.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#5E47DF] hover:bg-[#4F39C8] disabled:opacity-60 rounded-lg cursor-pointer shadow-sm"
              >
                {generatingPasswordUserId === passwordTargetUser.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>{passwordMode === 'auto' ? 'Generar y guardar' : 'Guardar nueva clave'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* One-time generated password modal */}
      {oneTimePasswordData && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl p-6 max-w-md w-full shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#5E47DF]/10 dark:bg-[#5E47DF]/26 text-[#5E47DF] dark:text-[#B8A9FF] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
                  Contraseña generada
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-0.5">
                  {oneTimePasswordData.userName} · Legajo{' '}
                  <span className="font-mono font-semibold text-[#141313] dark:text-[#FFFAF8]">
                    {oneTimePasswordData.legajo}
                  </span>
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/60 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Esta contraseña se muestra una sola vez y reemplaza a la anterior. Por seguridad, solo se almacena de forma cifrada.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/28 font-mono text-base font-bold tracking-wider text-[#141313] dark:text-[#FFFAF8] select-all text-center">
                {oneTimePasswordData.password}
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(oneTimePasswordData.password);
                    setCopiedPassword(true);
                  } catch {
                    setCopiedPassword(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg cursor-pointer shrink-0"
              >
                {copiedPassword ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedPassword ? 'Copiada' : 'Copiar'}</span>
              </button>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E3E8F2] dark:border-[#8F9193]/22">
              <button
                type="button"
                onClick={() => {
                  setOneTimePasswordData(null);
                  setCopiedPassword(false);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-[#FFFAF8] bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-[#8F9193]/25 hover:bg-slate-100 dark:hover:bg-[#5E47DF]/20 rounded-lg cursor-pointer"
              >
                Ya la copié, cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Legajos Import Modal */}
      {showImportModal && onBatchUpdateLegajos && (
        <LegajosImportModal
          users={allUsers}
          onClose={() => setShowImportModal(false)}
          onSaveAssignments={async (assignments) => {
            await onBatchUpdateLegajos(assignments);
            setTeamFeedback({
              type: 'success',
              text: `Se guardaron ${assignments.length} legajos correctamente.`,
            });
          }}
        />
      )}
    </div>
  );
};
