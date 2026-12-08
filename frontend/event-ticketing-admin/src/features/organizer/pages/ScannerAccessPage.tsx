import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  QrCode,
  Plus,
  Trash2,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  Calendar,
  ShieldOff,
  AlertCircle,
  Send,
  KeyRound,
  UserPlus,
  Loader2,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { Dialog } from '@/components/ui/Dialog'
import { QUERY_KEYS } from '@/constants/queryKeys'
import { eventService } from '@/features/events/services/eventService'
import {
  scannerAccessService,
  type ScannerAccountType,
  type RequestedOperatorItemDto,
  type ScannerOperatorDto,
} from '@/features/scanner/services/scannerAccessService'

const EMPTY_PERSON: RequestedOperatorItemDto = { firstName: '', lastName: '', email: '' }

function formatDate(dateStr?: string | null) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(dateStr?: string | null) {
  if (!dateStr) return 'Sin expiración'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ScannerAccessPage() {
  const queryClient = useQueryClient()

  const [selectedEventId, setSelectedEventId] = useState('')
  const [accountType, setAccountType] = useState<ScannerAccountType>('TEMPORARY')
  const [requestedCount, setRequestedCount] = useState(3)
  const [labelPrefix, setLabelPrefix] = useState('Puerta')
  const [operators, setOperators] = useState<RequestedOperatorItemDto[]>([{ ...EMPTY_PERSON }])
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [deactivateTarget, setDeactivateTarget] = useState<ScannerOperatorDto | null>(null)

  const { data: myEvents = [], isLoading: loadingEvents } = useQuery({
    queryKey: QUERY_KEYS.events.mine,
    queryFn: () => eventService.getMine(),
  })

  const eligibleEvents = useMemo(
    () => myEvents.filter((ev) => ev.status !== 'CANCELLED' && ev.status !== 'FINISHED'),
    [myEvents]
  )

  const { data: myRequests = [], isLoading: loadingRequests } = useQuery({
    queryKey: QUERY_KEYS.scanner.myRequests,
    queryFn: () => scannerAccessService.getMyRequests(),
  })

  const { data: myOperators = [], isLoading: loadingOperators } = useQuery({
    queryKey: QUERY_KEYS.scanner.myOperators,
    queryFn: () => scannerAccessService.getMyOperators(),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      scannerAccessService.createRequest({
        eventId: selectedEventId,
        accountType,
        requestedCount: accountType === 'TEMPORARY' ? requestedCount : operators.length,
        labelPrefix: accountType === 'TEMPORARY' ? labelPrefix.trim() || 'Puerta' : undefined,
        operators: accountType === 'FIXED' ? operators : undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      setFormError(null)
      setSuccessMsg(
        'Solicitud enviada correctamente. El equipo de Venú Admin creará las cuentas y te compartirá los accesos.'
      )
      setNotes('')
      setOperators([{ ...EMPTY_PERSON }])
      setRequestedCount(3)
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.scanner.myRequests })
    },
    onError: (err: any) => {
      setSuccessMsg(null)
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'No se pudo enviar la solicitud. Revisa los datos e intenta nuevamente.'
      )
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => scannerAccessService.deactivateMyOperator(id),
    onSuccess: () => {
      setDeactivateTarget(null)
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.scanner.myOperators })
    },
  })

  const handleAddPerson = () => {
    if (operators.length >= 30) return
    setOperators((prev) => [...prev, { ...EMPTY_PERSON }])
  }

  const handleRemovePerson = (idx: number) => {
    setOperators((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
  }

  const handlePersonChange = (idx: number, field: keyof RequestedOperatorItemDto, value: string) => {
    setOperators((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSuccessMsg(null)

    if (!selectedEventId) {
      setFormError('Debes seleccionar el evento para el cual solicitas acceso a Venu Scanner.')
      return
    }

    if (accountType === 'FIXED') {
      for (let i = 0; i < operators.length; i++) {
        const p = operators[i]
        if (!p.firstName.trim() || !p.lastName.trim() || !p.email.trim()) {
          setFormError(`Completa nombre, apellido y correo en la fila #${i + 1}.`)
          return
        }
      }
    } else if (requestedCount < 1 || requestedCount > 30) {
      setFormError('La cantidad de cuentas temporales debe estar entre 1 y 30.')
      return
    }

    createMutation.mutate()
  }

  const renderStatusBadge = (status: string) => {
    if (status === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Aprobada
        </span>
      )
    }
    if (status === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-950/50 border border-rose-800/60 px-2.5 py-1 text-[11px] font-mono font-bold text-rose-400">
          <XCircle className="h-3.5 w-3.5" />
          Rechazada
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-950/50 border border-amber-800/60 px-2.5 py-1 text-[11px] font-mono font-bold text-amber-400">
        <Clock className="h-3.5 w-3.5" />
        Pendiente
      </span>
    )
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16 animate-in fade-in-50 duration-300">
      <PageHeader
        title="Acceso a Venu Scanner"
        description="Solicita cuentas de acceso para que tu personal valide boletos en puerta únicamente para el evento que elijas"
      />

      {/* Formulario de Nueva Solicitud */}
      <div className="rounded-3xl bg-[#161B22] border border-[#30363D] p-6 sm:p-7 shadow-xl space-y-6">
        <div className="flex items-start gap-3 pb-4 border-b border-[#21262D]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FA4616]/15 border border-[#FA4616]/30 text-[#FA4616]">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#F0F6FC] font-headline">
              Solicitar Cuentas de Venu Scanner
            </h2>
            <p className="text-xs text-[#8B949E] mt-0.5">
              Todas las cuentas creadas quedan vinculadas exclusivamente al evento seleccionado. Venú Admin aprobará tu solicitud y te entregará las credenciales.
            </p>
          </div>
        </div>

        {formError && (
          <div className="flex items-start gap-2.5 rounded-xl bg-rose-950/40 border border-rose-800/60 p-3.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{formError}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 p-3.5 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Selección obligatoria de evento */}
          <div className="space-y-2">
            <label className="block text-xs font-mono font-semibold uppercase tracking-wider text-[#8B949E]">
              1. Evento asignado *
            </label>
            {loadingEvents ? (
              <Skeleton className="h-11 w-full rounded-xl" />
            ) : eligibleEvents.length === 0 ? (
              <div className="rounded-xl bg-[#0D1117] border border-[#30363D] p-4 text-xs text-[#8B949E]">
                No tienes eventos activos o en borrador disponibles. Crea un evento primero para poder solicitar cuentas de Venu Scanner.
              </div>
            ) : (
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                required
                className="w-full rounded-xl bg-[#0D1117] border border-[#30363D] px-3.5 py-2.5 text-sm text-[#F0F6FC] focus:border-[#FA4616] focus:outline-none"
              >
                <option value="">Selecciona el evento específico...</option>
                {eligibleEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} — {formatDate(ev.startDate)} ({ev.status})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 2. Modalidad: Temporal vs Fija */}
          <div className="space-y-2">
            <label className="block text-xs font-mono font-semibold uppercase tracking-wider text-[#8B949E]">
              2. Tipo de cuenta *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAccountType('TEMPORARY')}
                className={`text-left rounded-2xl p-4 border transition-all ${
                  accountType === 'TEMPORARY'
                    ? 'bg-[#FA4616]/10 border-[#FA4616] shadow-md shadow-[#FA4616]/10'
                    : 'bg-[#0D1117] border-[#30363D] hover:border-[#484F58]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#F0F6FC]">
                  <KeyRound className="h-4 w-4 text-[#FA4616]" />
                  <span>Cuentas Temporales (Generadas por Venú)</span>
                </div>
                <p className="text-xs text-[#8B949E] mt-1.5 leading-relaxed">
                  Ideal para staff eventual. Solo indica cuántas cuentas necesitas y Venú generará usuarios y contraseñas que expiran al finalizar el evento.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAccountType('FIXED')}
                className={`text-left rounded-2xl p-4 border transition-all ${
                  accountType === 'FIXED'
                    ? 'bg-[#FA4616]/10 border-[#FA4616] shadow-md shadow-[#FA4616]/10'
                    : 'bg-[#0D1117] border-[#30363D] hover:border-[#484F58]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#F0F6FC]">
                  <UserPlus className="h-4 w-4 text-[#FA4616]" />
                  <span>Cuentas Fijas (Correos personales)</span>
                </div>
                <p className="text-xs text-[#8B949E] mt-1.5 leading-relaxed">
                  Registra nombre y correo personal de cada integrante de tu equipo. Quedan activas para este evento hasta que decidas desactivarlas.
                </p>
              </button>
            </div>
          </div>

          {/* 3. Campos dinámicos según tipo */}
          {accountType === 'TEMPORARY' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-[#0D1117] border border-[#21262D] p-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C9D1D9]">
                  Cantidad de cuentas (1 a 30) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={requestedCount}
                  onChange={(e) => setRequestedCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                  className="w-full rounded-xl bg-[#161B22] border border-[#30363D] px-3.5 py-2 text-sm text-[#F0F6FC] focus:border-[#FA4616] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C9D1D9]">
                  Etiqueta / Prefijo (opcional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={labelPrefix}
                  onChange={(e) => setLabelPrefix(e.target.value)}
                  placeholder="Ej. Puerta, Acceso VIP, Taquilla"
                  className="w-full rounded-xl bg-[#161B22] border border-[#30363D] px-3.5 py-2 text-sm text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none"
                />
                <p className="text-[11px] text-[#8B949E]">
                  Se generarán como "{labelPrefix || 'Puerta'} 1", "{labelPrefix || 'Puerta'} 2", etc.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl bg-[#0D1117] border border-[#21262D] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F0F6FC]">
                  Personal a registrar ({operators.length}/30)
                </span>
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  onClick={handleAddPerson}
                  disabled={operators.length >= 30}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar persona
                </Button>
              </div>

              <div className="space-y-2.5">
                {operators.map((person, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-[#161B22] p-3 rounded-xl border border-[#21262D]"
                  >
                    <input
                      type="text"
                      placeholder="Nombre *"
                      value={person.firstName}
                      onChange={(e) => handlePersonChange(idx, 'firstName', e.target.value)}
                      className="sm:col-span-3 rounded-lg bg-[#0D1117] border border-[#30363D] px-3 py-2 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Apellido *"
                      value={person.lastName}
                      onChange={(e) => handlePersonChange(idx, 'lastName', e.target.value)}
                      className="sm:col-span-3 rounded-lg bg-[#0D1117] border border-[#30363D] px-3 py-2 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none"
                    />
                    <input
                      type="email"
                      placeholder="correo@ejemplo.com *"
                      value={person.email}
                      onChange={(e) => handlePersonChange(idx, 'email', e.target.value)}
                      className="sm:col-span-5 rounded-lg bg-[#0D1117] border border-[#30363D] px-3 py-2 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none"
                    />
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemovePerson(idx)}
                        disabled={operators.length === 1}
                        className="p-2 rounded-lg text-[#8B949E] hover:text-rose-400 hover:bg-rose-950/30 disabled:opacity-30 transition-colors"
                        title="Eliminar fila"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notas opcionales */}
          <div className="space-y-1.5">
            <label className="block text-xs font-mono font-semibold uppercase tracking-wider text-[#8B949E]">
              Notas para Venú Admin (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Necesitamos las cuentas antes del viernes para hacer pruebas de acceso..."
              className="w-full rounded-xl bg-[#0D1117] border border-[#30363D] px-3.5 py-2.5 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none resize-none"
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={createMutation.isPending || eligibleEvents.length === 0}
              className="gap-2 font-bold"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>Enviar Solicitud a Venú Admin</span>
            </Button>
          </div>
        </form>
      </div>

      {/* Historial de Solicitudes */}
      <div className="rounded-3xl bg-[#161B22] border border-[#30363D] p-6 shadow-lg space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#21262D]">
          <h3 className="text-sm font-bold text-[#F0F6FC] font-headline flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#FA4616]" />
            <span>Mis Solicitudes de Acceso</span>
          </h3>
          <span className="text-xs font-mono text-[#8B949E]">{myRequests.length} registro(s)</span>
        </div>

        {loadingRequests ? (
          <Skeleton className="h-28 w-full rounded-2xl" />
        ) : myRequests.length === 0 ? (
          <p className="text-xs text-[#8B949E] py-6 text-center">
            Aún no has enviado solicitudes de cuentas para Venu Scanner.
          </p>
        ) : (
          <div className="space-y-3">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-[#0D1117] border border-[#21262D] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#F0F6FC] truncate">{req.eventName}</span>
                    <span className="rounded-md bg-[#21262D] px-2 py-0.5 text-[10px] font-mono text-[#C9D1D9]">
                      {req.accountType === 'TEMPORARY' ? 'TEMPORAL' : 'FIJA / PERSONAL'}
                    </span>
                    <span className="text-xs font-mono text-[#FA4616] font-semibold">
                      {req.requestedCount} cuenta(s)
                    </span>
                  </div>

                  <p className="text-[11px] text-[#8B949E] flex items-center gap-1.5">
                    <Calendar className="h-3 w-3 text-[#6E7681]" />
                    Solicitada el {formatDate(req.createdAt)}
                    {req.labelPrefix && ` · Prefijo: "${req.labelPrefix}"`}
                  </p>

                  {req.notes && <p className="text-xs text-[#8B949E] italic">"{req.notes}"</p>}

                  {req.status === 'REJECTED' && req.rejectionReason && (
                    <p className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/40 rounded-lg px-2.5 py-1.5 mt-1">
                      Motivo de rechazo: {req.rejectionReason}
                    </p>
                  )}

                  {req.status === 'APPROVED' && req.reviewNotes && (
                    <p className="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-900/40 rounded-lg px-2.5 py-1.5 mt-1">
                      Nota de Venú Admin: {req.reviewNotes}
                    </p>
                  )}
                </div>

                <div className="shrink-0">{renderStatusBadge(req.status)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mis Cuentas de Operadores */}
      <div className="rounded-3xl bg-[#161B22] border border-[#30363D] p-6 shadow-lg space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#21262D]">
          <h3 className="text-sm font-bold text-[#F0F6FC] font-headline flex items-center gap-2">
            <Users className="h-4 w-4 text-[#FA4616]" />
            <span>Mis Cuentas de Venu Scanner</span>
          </h3>
          <span className="text-xs font-mono text-[#8B949E]">{myOperators.length} cuenta(s)</span>
        </div>

        {loadingOperators ? (
          <Skeleton className="h-28 w-full rounded-2xl" />
        ) : myOperators.length === 0 ? (
          <p className="text-xs text-[#8B949E] py-6 text-center">
            Cuando Venú Admin apruebe tus solicitudes, verás aquí todas las cuentas asignadas a tus eventos.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#21262D] text-[10px] font-mono uppercase tracking-wider text-[#8B949E]">
                  <th className="py-2.5 pr-4">Operador / Correo</th>
                  <th className="py-2.5 pr-4">Evento Asignado</th>
                  <th className="py-2.5 pr-4">Tipo</th>
                  <th className="py-2.5 pr-4">Vigencia</th>
                  <th className="py-2.5 pr-4">Estado</th>
                  <th className="py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#21262D]">
                {myOperators.map((op) => (
                  <tr key={op.id} className="hover:bg-[#0D1117]/60 transition-colors">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#F0F6FC]">
                        {op.firstName} {op.lastName}
                      </p>
                      <p className="font-mono text-[11px] text-[#8B949E]">{op.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-[#C9D1D9] font-medium">{op.eventName}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded bg-[#21262D] px-2 py-0.5 text-[10px] font-mono text-[#C9D1D9]">
                        {op.accountType === 'TEMPORARY' ? 'Temporal' : 'Fija'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[#8B949E] font-mono text-[11px]">
                      {formatDateTime(op.expiresAt)}
                    </td>
                    <td className="py-3 pr-4">
                      {!op.isActive ? (
                        <span className="text-rose-400 font-mono font-bold">Desactivada</span>
                      ) : op.isExpired ? (
                        <span className="text-amber-400 font-mono font-bold">Expirada</span>
                      ) : (
                        <span className="text-emerald-400 font-mono font-bold">Activa</span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {op.isActive && !op.isExpired ? (
                        <Button
                          variant="outlined"
                          size="sm"
                          onClick={() => setDeactivateTarget(op)}
                          className="gap-1.5 border-rose-800/50 text-rose-400 hover:bg-rose-950/30 text-[11px]"
                        >
                          <ShieldOff className="h-3.5 w-3.5" />
                          Desactivar
                        </Button>
                      ) : (
                        <span className="text-[#6E7681]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal confirmar desactivación */}
      <Dialog
        open={!!deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        title="Desactivar cuenta de Venu Scanner"
        description="Esta acción revocará inmediatamente el acceso de esta cuenta en la aplicación móvil Venu Scanner."
      >
        {deactivateTarget && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#0D1117] border border-[#30363D] p-3.5 text-xs space-y-1">
              <p className="font-bold text-[#F0F6FC]">
                {deactivateTarget.firstName} {deactivateTarget.lastName}
              </p>
              <p className="font-mono text-[#8B949E]">{deactivateTarget.email}</p>
              <p className="text-[#8B949E]">Evento: {deactivateTarget.eventName}</p>
            </div>
            <p className="text-xs text-[#8B949E]">
              Solo Venú Admin podrá reactivar esta cuenta si la necesitas de nuevo.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outlined" size="sm" onClick={() => setDeactivateTarget(null)}>
                Cancelar
              </Button>
              <Button
                variant="default"
                size="sm"
                disabled={deactivateMutation.isPending}
                onClick={() => deactivateMutation.mutate(deactivateTarget.id)}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {deactivateMutation.isPending ? 'Desactivando...' : 'Sí, desactivar'}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}

export default ScannerAccessPage
