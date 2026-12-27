import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  X,
  Loader2,
  Save,
} from 'lucide-react';
import { User } from '../../types';
import {
  ParsedLegajoRow,
  PRIMARY_ADMIN_ID,
  normalizeLegajoKey,
  parseAndMatchLegajoList,
} from '../../utils/authUtils';

interface LegajosImportModalProps {
  users: User[];
  onClose: () => void;
  onSaveAssignments: (assignments: Array<{ userId: string; legajo: string }>) => Promise<void>;
}

interface PreviewRowState extends ParsedLegajoRow {
  selectedUserId: string;
  include: boolean;
}

export const LegajosImportModal: React.FC<LegajosImportModalProps> = ({
  users,
  onClose,
  onSaveAssignments,
}) => {
  const [step, setStep] = useState<'input' | 'preview'>('input');
  const [rawText, setRawText] = useState('');
  const [rows, setRows] = useState<PreviewRowState[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const assignableUsers = useMemo(
    () =>
      users
        .filter((u) => u.id !== PRIMARY_ADMIN_ID)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [users]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      setError(null);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleAnalyze = () => {
    setError(null);
    const parsed = parseAndMatchLegajoList(rawText, users);
    if (parsed.length === 0) {
      setError('Pegá o cargá al menos una línea con nombre y legajo.');
      return;
    }

    const previewRows: PreviewRowState[] = parsed.map((row) => ({
      ...row,
      selectedUserId: row.matchedUserId || '',
      include: row.status === 'matched' && Boolean(row.matchedUserId),
    }));

    setRows(previewRows);
    setStep('preview');
  };

  // Detect duplicate legajos or duplicate target users among included rows
  const validation = useMemo(() => {
    const included = rows.filter((r) => r.include && r.selectedUserId && r.status !== 'invalid');
    const legajoCounts = new Map<string, number>();
    const userCounts = new Map<string, number>();

    for (const r of included) {
      const key = normalizeLegajoKey(r.legajo);
      legajoCounts.set(key, (legajoCounts.get(key) || 0) + 1);
      userCounts.set(r.selectedUserId, (userCounts.get(r.selectedUserId) || 0) + 1);
    }

    const conflicts = new Map<number, string>();
    const updatedUserIds = new Set(included.map((r) => r.selectedUserId));

    for (const r of included) {
      const key = normalizeLegajoKey(r.legajo);
      if ((legajoCounts.get(key) || 0) > 1) {
        conflicts.set(r.rowIndex, 'Legajo repetido en la importación');
        continue;
      }
      if ((userCounts.get(r.selectedUserId) || 0) > 1) {
        conflicts.set(r.rowIndex, 'Este integrante aparece más de una vez');
        continue;
      }
      const existingOwner = users.find(
        (u) => !updatedUserIds.has(u.id) && u.legajo && normalizeLegajoKey(u.legajo) === key
      );
      if (existingOwner) {
        conflicts.set(r.rowIndex, `Ya asignado a ${existingOwner.name}`);
      }
    }

    const matchedCount = rows.filter((r) => r.status === 'matched').length;
    const pendingCount = rows.filter(
      (r) => (r.status === 'ambiguous' || r.status === 'unmatched') && !r.selectedUserId
    ).length;

    return {
      included,
      conflicts,
      matchedCount,
      pendingCount,
    };
  }, [rows, users]);

  const handleRowUserChange = (rowIndex: number, userId: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.rowIndex === rowIndex
          ? {
              ...r,
              selectedUserId: userId,
              include: Boolean(userId) && r.status !== 'invalid',
            }
          : r
      )
    );
  };

  const handleRowToggle = (rowIndex: number, checked: boolean) => {
    setRows((prev) =>
      prev.map((r) => (r.rowIndex === rowIndex ? { ...r, include: checked } : r))
    );
  };

  const handleSave = async () => {
    setError(null);
    if (validation.included.length === 0) {
      setError('No hay asignaciones listas para guardar.');
      return;
    }
    if (validation.conflicts.size > 0) {
      setError('Resolvé los conflictos marcados en rojo antes de guardar.');
      return;
    }

    setIsSaving(true);
    try {
      await onSaveAssignments(
        validation.included.map((r) => ({
          userId: r.selectedUserId,
          legajo: r.legajo,
        }))
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los legajos.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 dark:bg-[#141313]/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#1B1A20] border border-[#E3E8F2] dark:border-[#8F9193]/28 rounded-xl shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E3E8F2] dark:border-[#8F9193]/22 dark:bg-[#141313]/65 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#141313] dark:text-[#FFFAF8] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#003F9B] dark:text-[#A8C7FA]" />
              <span>Importar listado de legajos</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#A9ABAE] mt-0.5 leading-relaxed">
              Empareja automáticamente por nombre ignorando tildes, mayúsculas y orden.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 dark:text-[#A9ABAE] hover:text-slate-600 dark:hover:text-[#FFFAF8] rounded-lg cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {step === 'input' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-[#D1D3D5]">
                  Pegá el listado (una persona por línea: nombre y legajo)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.txt,.tsv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#003F9B] dark:text-[#A8C7FA] bg-[#003F9B]/10 dark:bg-[#003F9B]/26 hover:bg-[#003F9B]/15 dark:hover:bg-[#003F9B]/36 rounded-lg transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Cargar CSV / TXT</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={`Ejemplo:\nCamila Correa WHX4817\nMartín Wunkhaus\tWHX2649\nWHX6915, Mendoza Nahir\nWHX3248; Eduardo Donaire`}
                className="w-full px-3.5 py-3 text-xs font-mono bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] focus:outline-none focus:ring-2 focus:ring-[#003F9B]/20 dark:focus:ring-[#5E47DF]/35 focus:border-[#003F9B] dark:focus:border-[#5E47DF]"
              />

              <p className="text-xs text-slate-500 dark:text-[#A9ABAE] leading-relaxed">
                Acepta separadores por espacio, tabulación, coma, punto y coma o barra vertical (|), en cualquier orden (nombre-legajo o legajo-nombre).
              </p>
            </>
          ) : (
            <>
              {/* Summary Strip */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-[#003F9B]/28 border border-emerald-200 dark:border-[#003F9B]/60 text-emerald-700 dark:text-[#A8C7FA] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {validation.matchedCount} emparejados
                </span>
                {validation.pendingCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/60 text-amber-700 dark:text-amber-300 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {validation.pendingCount} por revisar manualmente
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#003F9B]/10 dark:bg-[#5E47DF]/26 text-[#003F9B] dark:text-[#B8A9FF] font-semibold">
                  {validation.included.length} listos para guardar
                </span>
              </div>

              {/* Preview Table */}
              <div className="border border-[#E3E8F2] dark:border-[#8F9193]/22 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFD] dark:bg-[#141313]/80 border-b border-[#E3E8F2] dark:border-[#8F9193]/22 text-slate-600 dark:text-[#A9ABAE]">
                    <tr>
                      <th className="py-2.5 px-3 w-10">Usar</th>
                      <th className="py-2.5 px-3">Legajo</th>
                      <th className="py-2.5 px-3">Nombre en listado</th>
                      <th className="py-2.5 px-3">Estado</th>
                      <th className="py-2.5 px-3">Integrante en la app</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8F2]/70 dark:divide-[#8F9193]/15">
                    {rows.map((row) => {
                      const conflict = validation.conflicts.get(row.rowIndex);
                      const isInvalid = row.status === 'invalid';
                      return (
                        <tr
                          key={row.rowIndex}
                          className={
                            conflict
                              ? 'bg-rose-50/70 dark:bg-[#FF3282]/14'
                              : row.status === 'ambiguous' && !row.selectedUserId
                              ? 'bg-amber-50/60 dark:bg-amber-950/20'
                              : row.status === 'unmatched' && !row.selectedUserId
                              ? 'bg-slate-50/80 dark:bg-[#141313]/35'
                              : ''
                          }
                        >
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={row.include}
                              disabled={isInvalid || !row.selectedUserId}
                              onChange={(e) => handleRowToggle(row.rowIndex, e.target.checked)}
                              className="rounded border-slate-300 text-[#003F9B] focus:ring-[#003F9B] cursor-pointer disabled:opacity-40"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-[#141313] dark:text-[#FFFAF8] whitespace-nowrap">
                            {row.legajo || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 dark:text-[#D1D3D5]">
                            {row.rawName}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {conflict ? (
                              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-[#FF3282] font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {conflict}
                              </span>
                            ) : row.status === 'matched' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-[#A8C7FA] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Coincidencia exacta
                              </span>
                            ) : row.status === 'ambiguous' ? (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {row.reason || 'Ambiguo'}
                              </span>
                            ) : row.status === 'unmatched' ? (
                              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-[#A9ABAE] font-semibold">
                                <HelpCircle className="w-3.5 h-3.5" />
                                Sin coincidencia
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-[#FF3282] font-semibold">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                {row.reason || 'Inválido'}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 min-w-[220px]">
                            <select
                              disabled={isInvalid}
                              value={row.selectedUserId}
                              onChange={(e) => handleRowUserChange(row.rowIndex, e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-[#F8FAFD] dark:bg-[#141313]/85 border border-[#E3E8F2] dark:border-[#8F9193]/25 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:focus:border-[#5E47DF] disabled:opacity-40"
                            >
                              <option value="">— Omitir / Seleccionar integrante —</option>
                              {row.candidateUserIds.length > 0 && (
                                <optgroup label="Sugeridos">
                                  {row.candidateUserIds.map((cid) => {
                                    const cand = assignableUsers.find((u) => u.id === cid);
                                    if (!cand) return null;
                                    return (
                                      <option key={`sug-${cid}`} value={cand.id}>
                                        {cand.name} ({cand.legajo || 'sin legajo'})
                                      </option>
                                    );
                                  })}
                                </optgroup>
                              )}
                              <optgroup label="Todos los integrantes">
                                {assignableUsers
                                  .filter((u) => !row.candidateUserIds.includes(u.id))
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>
                                      {u.name} ({u.legajo || 'sin legajo'})
                                    </option>
                                  ))}
                              </optgroup>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-[#FF3282]/16 border border-rose-200 dark:border-[#FF3282]/50 text-xs text-rose-700 dark:text-[#FFFAF8] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 dark:text-[#FF3282]" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E3E8F2] dark:border-[#8F9193]/22 flex items-center justify-between gap-2 bg-[#F8FAFD] dark:bg-[#141313]/70">
          {step === 'preview' ? (
            <button
              type="button"
              onClick={() => {
                setStep('input');
                setError(null);
              }}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-white dark:hover:bg-[#222128] rounded-lg border border-[#E3E8F2] dark:border-[#8F9193]/25 cursor-pointer"
            >
              Volver a editar listado
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-[#D1D3D5] hover:bg-white dark:hover:bg-[#222128] rounded-lg cursor-pointer"
            >
              Cancelar
            </button>

            {step === 'input' ? (
              <button
                type="button"
                onClick={handleAnalyze}
                className="px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] rounded-lg shadow-sm cursor-pointer"
              >
                Previsualizar emparejamiento
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving || validation.included.length === 0 || validation.conflicts.size > 0}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#003F9B] hover:bg-[#00327D] dark:hover:bg-[#5E47DF] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg shadow-sm cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Guardar legajos ({validation.included.length})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
