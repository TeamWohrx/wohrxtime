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
} from 'lucide-react';

interface ProjectsViewProps {
  projects: Project[];
  allUsers: User[];
  entries: TimeEntry[];
  currentUser?: User;
  onAddProject: (project: Omit<Project, 'id'>) => void;
  onUpdateProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onDeleteUser?: (id: string) => void;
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
  onResetSeedData,
}) => {
  const [activeTab, setActiveTab] = useState<'projects' | 'team'>('projects');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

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
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141313] dark:text-[#FFFAF8]">
            Proyectos & Equipo por Áreas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Organiza las iniciativas de cada departamento y consulta las horas acumuladas
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'projects' && (
            <button
              onClick={handleOpenNewProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] rounded-lg shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Proyecto</span>
            </button>
          )}

          {/* Purge demo data button */}
          <button
            onClick={() => {
              if (
                confirm(
                  '¿Deseas limpiar todos los registros de prueba (demo) de la base de datos para empezar limpio?'
                )
              ) {
                onResetSeedData();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-lg hover:bg-[#F8FAFD] dark:hover:bg-[#222128] transition-colors cursor-pointer"
            title="Limpiar registros de prueba (demo)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Limpiar datos demo</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#E3E8F2]/60 dark:bg-[#222128] rounded-lg w-fit">
        <button
          onClick={() => setActiveTab('projects')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'projects'
              ? 'bg-white dark:bg-[#1B1A20] text-[#141313] dark:text-[#FFFAF8] shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-[#141313] dark:hover:text-[#FFFAF8]'
          }`}
        >
          <FolderKanban className="w-3.5 h-3.5" />
          <span>Iniciativas & Proyectos ({projects.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('team')}
          className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'team'
              ? 'bg-white dark:bg-[#1B1A20] text-[#141313] dark:text-[#FFFAF8] shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-[#141313] dark:hover:text-[#FFFAF8]'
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
                className="relative overflow-hidden bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-[#003F9B]/35 dark:hover:border-white/20 transition-colors"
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
                        className="p-1 text-slate-400 hover:text-[#003F9B] dark:hover:text-[#60A5FA] rounded-md transition-colors cursor-pointer"
                        title="Editar proyecto"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteProject(project.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                        title="Eliminar proyecto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className={`font-semibold ${areaStyle.labelClass}`}>
                      Área: {project.area}
                    </span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{entriesCount} registros</span>
                  </div>

                  {project.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {project.description}
                    </p>
                  )}
                </div>

                {/* Progress Bar of Target Hours */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                      Tiempo: {formatDurationHuman(totalMinutes)} ({totalHours}h) / {project.budgetHours}h obj.
                    </span>
                    <span
                      className={`font-mono tabular-nums font-bold ${
                        isOverBudget ? 'text-rose-600' : 'text-[#141313] dark:text-[#FFFAF8]'
                      }`}
                    >
                      {budgetPercent}%
                    </span>
                  </div>

                  <div className="w-full h-2 bg-[#E3E8F2] dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOverBudget
                          ? 'bg-rose-500'
                          : budgetPercent > 80
                          ? 'bg-[#FF3282]'
                          : 'bg-[#003F9B]'
                      }`}
                      style={{ width: `${Math.min(100, budgetPercent)}%` }}
                    />
                  </div>

                  {isOverBudget && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3" />
                      Superó el objetivo por {(totalHours - project.budgetHours).toFixed(1)} horas
                    </p>
                  )}
                </div>

                {/* Card Footer */}
                <div className="pt-3 border-t border-[#E3E8F2]/80 dark:border-white/10 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Estado:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 capitalize">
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
          {AREAS.map((areaName) => {
            const members = allUsers.filter((u) => u.area === areaName);
            if (members.length === 0) return null;
            const areaStyle = getAreaStyle(areaName);

            return (
              <div
                key={areaName}
                className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl shadow-xs overflow-hidden"
              >
                <div className={`h-1 w-full ${areaStyle.barClass}`} />
                <div className="px-5 py-3 bg-[#F8FAFD] dark:bg-[#222128] border-b border-[#E3E8F2] dark:border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className={`font-bold text-sm ${areaStyle.labelClass}`}>
                      Área: {areaName}
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ({members.length} {members.length === 1 ? 'colaborador' : 'colaboradores'})
                    </span>
                  </div>
                  {areaName === 'Administrador' && (
                    <span className="text-xs text-[#5E47DF] dark:text-[#A78BFA] font-medium flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" />
                      Aprobador de Planillas
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#E3E8F2]/70 dark:divide-white/5">
                  {members.map((u) => {
                    const userEntries = entries.filter((e) => e.userId === u.id);
                    const userMin = userEntries.reduce((acc, e) => acc + e.durationMinutes, 0);
                    const userHours = minutesToDecimalHours(userMin);

                    return (
                      <div
                        key={u.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full border text-xs font-bold flex items-center justify-center shrink-0 ${areaStyle.avatarClass}`}
                          >
                            {getInitials(u.name)}
                          </div>
                          <div>
                            <p className="font-bold text-sm text-[#141313] dark:text-[#FFFAF8]">
                              {u.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {u.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 self-start sm:self-auto text-xs">
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block">Tiempo Acumulado:</span>
                            <span className="font-bold font-mono tabular-nums text-[#141313] dark:text-[#FFFAF8] text-sm block">
                              {formatDurationHuman(userMin)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono tabular-nums block">
                              ({userHours}h)
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block">Registros:</span>
                            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {userEntries.length} tareas
                            </span>
                          </div>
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
                                    className="px-2.5 py-1 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(u.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProject}
            className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-white/10 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8]">
              {editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Nombre del Proyecto
              </label>
              <input
                type="text"
                placeholder="Ej. Automatización de Procesos Internos"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-white/10 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 focus:border-[#003F9B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Área Responsable
              </label>
              <select
                value={projectArea}
                onChange={(e) => setProjectArea(e.target.value as DepartmentArea)}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-white/10 rounded-lg text-[#141313] dark:text-[#FFFAF8]"
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Horas Estimadas / Objetivo
              </label>
              <input
                type="number"
                step="5"
                min="0"
                value={projectBudget}
                onChange={(e) => setProjectBudget(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-white/10 rounded-lg text-[#141313] dark:text-[#FFFAF8] font-mono tabular-nums"
              />
            </div>

            {/* Color picker */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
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
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Descripción / Objetivos
              </label>
              <textarea
                rows={2}
                value={projectDesc}
                onChange={(e) => setProjectDesc(e.target.value)}
                placeholder="Breve resumen del alcance o entregables..."
                className="w-full px-3 py-2 text-xs bg-[#F8FAFD] dark:bg-[#222128] border border-[#E3E8F2] dark:border-white/10 rounded-lg text-[#141313] dark:text-[#FFFAF8]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E3E8F2] dark:border-white/10">
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#F8FAFD] dark:hover:bg-[#222128] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] rounded-lg cursor-pointer shadow-sm active:scale-[0.98]"
              >
                Guardar Proyecto
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
