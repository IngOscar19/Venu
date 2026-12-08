import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  QrCode,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Check,
  KeyRound,
  Search,
  ShieldOff,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Users,
  Calendar,
  Building2,
  Loader2,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { Dialog } from '@/components/ui/Dialog'
import { QUERY_KEYS } from '@/constants/queryKeys'
import {
  scannerAccessService,
  type ScannerRequestDto,
  type ScannerRequestStatus,
  type GeneratedScannerCredentialDto,
  type ScannerOperatorDto,
} from '@/features/scanner/services/scannerAccessService'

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

export function AdminScannerAccessPage() {
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState<'requests' | 'operators'>('requests')
  const [statusFilter, setStatusFilter] = useState<ScannerRequestStatus | 'ALL'>('PENDING')
  const [searchQuery, setSearchQuery] = useState('')
  const [operatorStatusFilter, setOperatorStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  // Approve modal state
  const [approveTarget, setApproveTarget] = useState<ScannerRequestDto | null>(null)
  const [reviewNotes, setReviewNotes] = useState('')
  const [customExpiresAt, setCustomExpiresAt] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<ScannerRequestDto | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  // Credentials copy modal state (used both after approval AND after password reset)
  const [credentialsModal, setCredentialsModal] = useState<{
    title: string
    subtitle: string
    credentials: GeneratedScannerCredentialDto[]
    recipientEmail?: string | null
    emailSent?: boolean
    emailSimulated?: boolean
    emailError?: string | null
  } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const { data: requests = [], isLoading: loadingRequests } = useQuery({
    queryKey: QUERY_KEYS.scanner.adminRequests({
      status: statusFilter === 'ALL' ? undefined : statusFilter,
      search: searchQuery.trim() || undefined,
    }),
    queryFn: () =>
      scannerAccessService.getAdminRequests({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: searchQuery.trim() || undefined,
      }),
  })

  const { data: operators = [], isLoading: loadingOperators } = useQuery({
    queryKey: QUERY_KEYS.scanner.adminOperators({
      search: searchQuery.trim() || undefined,
      isActive:
        operatorStatusFilter === 'ALL' ? undefined : operatorStatusFilter === 'ACTIVE',
    }),
    queryFn: () =>
      scannerAccessService.getAdminOperators({
        search: searchQuery.trim() || undefined,
        isActive:
          operatorStatusFilter === 'ALL' ? undefined : operatorStatusFilter === 'ACTIVE',
      }),
    enabled: activeTab === 'operators',
  })

  const approveMutation = useMutation({
    mutationFn: ({ id, notes, expiresAt }: { id: string; notes?: string; expiresAt?: string }) =>
      scannerAccessService.approveRequest(id, {
        reviewNotes: notes?.trim() || undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      }),
    onSuccess: (result) => {
      setActionError(null)
      setApproveTarget(null)
      setReviewNotes('')
      setCustomExpiresAt('')
      setCredentialsModal({
        title: `Cuentas de Venu Scanner Creadas (${result.credentials.length})`,
        subtitle: `${result.organizerName} · Evento: ${result.eventName}`,
        credentials: result.credentials,
        recipientEmail: result.recipientEmail,
        emailSent: result.emailSent,
        emailSimulated: result.emailSimulated,
        emailError: result.emailError,
      })
      queryClient.invalidateQueries({ queryKey: ['scanner', 'admin'] })
    },
    onError: (err: any) => {
      setActionError(
        err?.response?.data?.message || err?.message || 'No se pudo aprobar la solicitud.'
      )
    },
  })

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      scannerAccessService.rejectRequest(id, { reason }),
    onSuccess: () => {
      setActionError(null)
      setRejectTarget(null)
      setRejectReason('')
      queryClient.invalidateQueries({ queryKey: ['scanner', 'admin'] })
    },
    onError: (err: any) => {
      setActionError(
        err?.response?.data?.message || err?.message || 'No se pudo rechazar la solicitud.'
      )
    },
  })

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      scannerAccessService.setOperatorStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scanner', 'admin', 'operators'] })
    },
  })

  const resetPasswordMutation = useMutation({
    mutationFn: (op: ScannerOperatorDto) => scannerAccessService.resetOperatorPassword(op.id),
    onSuccess: (cred) => {
      setCredentialsModal({
        title: 'Nueva Contraseña Generada',
        subtitle: `${cred.organizerName} · Evento: ${cred.eventName}`,
        credentials: [cred],
        recipientEmail: cred.recipientEmail,
        emailSent: cred.emailSent,
        emailSimulated: cred.emailSimulated,
        emailError: cred.emailError,
      })
    },
  })

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const formatAllCredentialsText = (creds: GeneratedScannerCredentialDto[]) => {
    if (creds.length === 0) return ''
    const first = creds[0]
    const header = [
      `ACCESOS VENU SCANNER`,
      `Organizador: ${first.organizerName}`,
      `Evento: ${first.eventName}`,
      `Tipo: ${first.accountType === 'TEMPORARY' ? 'Temporal' : 'Fija / Personal'}`,
      first.expiresAt ? `Vigencia hasta: ${formatDateTime(first.expiresAt)}` : null,
      `----------------------------------------`,
    ]
      .filter(Boolean)
      .join('\n')

    const body = creds
      .map(
        (c, i) =>
          `${i + 1}. ${c.firstName} ${c.lastName}\n   Correo: ${c.email}\n   Contraseña: ${c.temporaryPassword}`
      )
      .join('\n\n')

    return `${header}\n${body}`
  }

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 animate-in fade-in-50 duration-300">
      <PageHeader
        title="Administración · Venu Scanner"
        description="Revisa solicitudes de organizadores, crea cuentas de acceso para Venu Scanner y gestiona los operadores activos"
      />

      {/* Tabs + Buscador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-[#161B22] border border-[#30363D] p-1">
          <button
            onClick={() => setActiveTab('requests')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === 'requests'
                ? 'bg-[#FA4616] text-white shadow'
                : 'text-[#8B949E] hover:text-[#F0F6FC]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Solicitudes</span>
            {statusFilter === 'PENDING' && pendingCount > 0 && (
              <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px] font-mono">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('operators')}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              activeTab === 'operators'
                ? 'bg-[#FA4616] text-white shadow'
                : 'text-[#8B949E] hover:text-[#F0F6FC]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Cuentas / Operadores</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[#6E7681] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar organizador, evento o correo..."
            className="w-full rounded-xl bg-[#161B22] border border-[#30363D] pl-9 pr-3 py-2 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none"
          />
        </div>
      </div>

      {/* TAB 1: SOLICITUDES */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'PENDING', label: 'Pendientes' },
                { key: 'APPROVED', label: 'Aprobadas' },
                { key: 'REJECTED', label: 'Rechazadas' },
                { key: 'ALL', label: 'Todas' },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                onClick={() => setStatusFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-mono font-semibold border transition-colors ${
                  statusFilter === f.key
                    ? 'bg-[#21262D] border-[#FA4616] text-[#F0F6FC]'
                    : 'bg-[#161B22] border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loadingRequests ? (
            <div className="space-y-3">
              <Skeleton className="h-36 w-full rounded-2xl" />
              <Skeleton className="h-36 w-full rounded-2xl" />
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-3xl bg-[#161B22] border border-[#30363D] p-12 text-center space-y-2">
              <QrCode className="h-10 w-10 text-[#6E7681] mx-auto" />
              <p className="text-sm font-semibold text-[#F0F6FC]">Sin solicitudes en esta vista</p>
              <p className="text-xs text-[#8B949E]">
                Cuando un organizador solicite accesos de Venu Scanner aparecerán aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl bg-[#161B22] border border-[#30363D] p-5 space-y-4 shadow-md"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[#F0F6FC] font-headline">
                          {req.eventName}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-mono font-bold border ${
                            req.accountType === 'TEMPORARY'
                              ? 'bg-blue-950/40 text-blue-300 border-blue-800/60'
                              : 'bg-purple-950/40 text-purple-300 border-purple-800/60'
                          }`}
                        >
                          {req.accountType === 'TEMPORARY' ? 'TEMPORAL' : 'FIJA / PERSONAL'}
                        </span>
                        <span className="rounded-md bg-[#FA4616]/15 border border-[#FA4616]/30 px-2 py-0.5 text-[10px] font-mono font-bold text-[#FA4616]">
                          {req.requestedCount} cuenta(s)
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8B949E]">
                        <span className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-[#6E7681]" />
                          <strong className="text-[#C9D1D9]">{req.organizerName}</strong> ({req.organizerEmail})
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#6E7681]" />
                          Evento: {formatDate(req.eventStartDate)}
                        </span>
                        <span>Solicitado: {formatDate(req.createdAt)}</span>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {req.status === 'PENDING' ? (
                        <>
                          <Button
                            variant="outlined"
                            size="sm"
                            onClick={() => {
                              setActionError(null)
                              setRejectTarget(req)
                              setRejectReason('')
                            }}
                            className="border-rose-800/60 text-rose-400 hover:bg-rose-950/30"
                          >
                            <XCircle className="h-4 w-4 mr-1.5" />
                            Rechazar
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => {
                              setActionError(null)
                              setApproveTarget(req)
                              setReviewNotes('')
                              setCustomExpiresAt('')
                            }}
                            className="font-bold"
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1.5" />
                            Aprobar y Crear Cuentas
                          </Button>
                        </>
                      ) : req.status === 'APPROVED' ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-1 text-xs font-mono font-bold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aprobada ({req.createdOperatorsCount} creadas)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-950/50 border border-rose-800/60 px-2.5 py-1 text-xs font-mono font-bold text-rose-400">
                          <XCircle className="h-3.5 w-3.5" />
                          Rechazada
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Detalles de la solicitud */}
                  {req.accountType === 'FIXED' && req.requestedOperators.length > 0 && (
                    <div className="rounded-xl bg-[#0D1117] border border-[#21262D] p-3.5 space-y-2">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#8B949E]">
                        Personal solicitado (correos personales)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {req.requestedOperators.map((op, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between rounded-lg bg-[#161B22] border border-[#21262D] px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-[#F0F6FC]">
                              {op.firstName} {op.lastName}
                            </span>
                            <span className="font-mono text-[11px] text-[#8B949E] truncate ml-2">
                              {op.email}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {req.accountType === 'TEMPORARY' && (
                    <div className="rounded-xl bg-[#0D1117] border border-[#21262D] px-3.5 py-2.5 text-xs text-[#8B949E]">
                      Se generarán <strong className="text-[#F0F6FC]">{req.requestedCount}</strong> cuenta(s) temporales con prefijo{' '}
                      <strong className="text-[#F0F6FC]">"{req.labelPrefix || 'Puerta'}"</strong> ligadas solo a este evento.
                    </div>
                  )}

                  {req.notes && (
                    <p className="text-xs text-[#8B949E] italic">Nota del organizador: "{req.notes}"</p>
                  )}

                  {req.status === 'REJECTED' && req.rejectionReason && (
                    <p className="text-xs text-rose-400 bg-rose-950/30 border border-rose-900/40 rounded-lg px-3 py-2">
                      Motivo de rechazo: {req.rejectionReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OPERADORES */}
      {activeTab === 'operators' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: 'ALL', label: 'Todos' },
                { key: 'ACTIVE', label: 'Activos' },
                { key: 'INACTIVE', label: 'Desactivados' },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                onClick={() => setOperatorStatusFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-mono font-semibold border transition-colors ${
                  operatorStatusFilter === f.key
                    ? 'bg-[#21262D] border-[#FA4616] text-[#F0F6FC]'
                    : 'bg-[#161B22] border-[#30363D] text-[#8B949E] hover:text-[#F0F6FC]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-[#161B22] border border-[#30363D] p-5 shadow-lg">
            {loadingOperators ? (
              <Skeleton className="h-40 w-full rounded-2xl" />
            ) : operators.length === 0 ? (
              <p className="text-xs text-[#8B949E] py-10 text-center">
                No se encontraron cuentas de Venu Scanner.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#21262D] text-[10px] font-mono uppercase tracking-wider text-[#8B949E]">
                      <th className="py-2.5 pr-4">Operador / Correo</th>
                      <th className="py-2.5 pr-4">Organizador</th>
                      <th className="py-2.5 pr-4">Evento Asignado</th>
                      <th className="py-2.5 pr-4">Tipo / Vigencia</th>
                      <th className="py-2.5 pr-4">Estado</th>
                      <th className="py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#21262D]">
                    {operators.map((op) => (
                      <tr key={op.id} className="hover:bg-[#0D1117]/60 transition-colors">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#F0F6FC]">
                            {op.firstName} {op.lastName}
                          </p>
                          <p className="font-mono text-[11px] text-[#8B949E]">{op.email}</p>
                        </td>
                        <td className="py-3 pr-4 text-[#C9D1D9]">{op.organizerName}</td>
                        <td className="py-3 pr-4 text-[#C9D1D9] font-medium">{op.eventName}</td>
                        <td className="py-3 pr-4">
                          <span className="rounded bg-[#21262D] px-2 py-0.5 text-[10px] font-mono text-[#C9D1D9]">
                            {op.accountType === 'TEMPORARY' ? 'Temporal' : 'Fija'}
                          </span>
                          <p className="text-[10px] font-mono text-[#8B949E] mt-1">
                            {formatDateTime(op.expiresAt)}
                          </p>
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
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outlined"
                              size="sm"
                              disabled={resetPasswordMutation.isPending}
                              onClick={() => resetPasswordMutation.mutate(op)}
                              className="gap-1 text-[11px]"
                              title="Generar nueva contraseña"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Reset clave
                            </Button>
                            <Button
                              variant="outlined"
                              size="sm"
                              disabled={toggleStatusMutation.isPending}
                              onClick={() =>
                                toggleStatusMutation.mutate({ id: op.id, isActive: !op.isActive })
                              }
                              className={`gap-1 text-[11px] ${
                                op.isActive
                                  ? 'border-rose-800/60 text-rose-400 hover:bg-rose-950/30'
                                  : 'border-emerald-800/60 text-emerald-400 hover:bg-emerald-950/30'
                              }`}
                            >
                              {op.isActive ? (
                                <>
                                  <ShieldOff className="h-3 w-3" />
                                  Desactivar
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="h-3 w-3" />
                                  Reactivar
                                </>
                              )}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMAR APROBACIÓN */}
      <Dialog
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title="Aprobar y crear cuentas de Venu Scanner"
        description="Se crearán las cuentas ligadas exclusivamente a este evento y se enviarán por correo al solicitante."
      >
        {approveTarget && (
          <div className="space-y-4">
            {actionError && (
              <div className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-3 text-xs text-rose-300">
                {actionError}
              </div>
            )}

            <div className="rounded-xl bg-[#0D1117] border border-[#30363D] p-3.5 text-xs space-y-1">
              <p className="font-bold text-[#F0F6FC]">{approveTarget.eventName}</p>
              <p className="text-[#8B949E]">Organizador: {approveTarget.organizerName}</p>
              <p className="text-[#FA4616] font-mono font-semibold">
                {approveTarget.requestedCount} cuenta(s){' '}
                {approveTarget.accountType === 'TEMPORARY' ? 'temporales' : 'fijas / personales'}
              </p>
            </div>

            {approveTarget.accountType === 'TEMPORARY' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#C9D1D9]">
                  Fecha límite de expiración (opcional)
                </label>
                <input
                  type="datetime-local"
                  value={customExpiresAt}
                  onChange={(e) => setCustomExpiresAt(e.target.value)}
                  className="w-full rounded-xl bg-[#0D1117] border border-[#30363D] px-3 py-2 text-xs text-[#F0F6FC] focus:border-[#FA4616] focus:outline-none"
                />
                <p className="text-[11px] text-[#8B949E]">
                  Si lo dejas vacío, expirarán automáticamente 24 horas después de finalizar el evento.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#C9D1D9]">
                Nota para el organizador (opcional)
              </label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Ej. Cuentas entregadas vía WhatsApp al coordinador de accesos."
                className="w-full rounded-xl bg-[#0D1117] border border-[#30363D] px-3 py-2 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outlined" size="sm" onClick={() => setApproveTarget(null)}>
                Cancelar
              </Button>
              <Button
                variant="default"
                size="sm"
                disabled={approveMutation.isPending}
                onClick={() =>
                  approveMutation.mutate({
                    id: approveTarget.id,
                    notes: reviewNotes,
                    expiresAt: customExpiresAt || undefined,
                  })
                }
                className="gap-1.5 font-bold"
              >
                {approveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>Crear Cuentas Ahora</span>
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* MODAL: RECHAZAR SOLICITUD */}
      <Dialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Rechazar solicitud"
        description="Indica el motivo del rechazo para que el organizador pueda corregir su solicitud."
      >
        {rejectTarget && (
          <div className="space-y-4">
            {actionError && (
              <div className="rounded-xl bg-rose-950/40 border border-rose-800/60 p-3 text-xs text-rose-300">
                {actionError}
              </div>
            )}

            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ej. Uno de los correos ya pertenece a otro usuario o el evento aún no está confirmado..."
              className="w-full rounded-xl bg-[#0D1117] border border-[#30363D] px-3 py-2.5 text-xs text-[#F0F6FC] placeholder-[#6E7681] focus:border-[#FA4616] focus:outline-none resize-none"
            />

            <div className="flex justify-end gap-2">
              <Button variant="outlined" size="sm" onClick={() => setRejectTarget(null)}>
                Cancelar
              </Button>
              <Button
                variant="default"
                size="sm"
                disabled={rejectMutation.isPending || !rejectReason.trim()}
                onClick={() =>
                  rejectMutation.mutate({ id: rejectTarget.id, reason: rejectReason.trim() })
                }
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {rejectMutation.isPending ? 'Rechazando...' : 'Confirmar Rechazo'}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* MODAL: CREDENCIALES CREADAS (COPIAR PARA COMPARTIR) */}
      <Dialog
        open={!!credentialsModal}
        onClose={() => setCredentialsModal(null)}
        title={credentialsModal?.title}
        description={credentialsModal?.subtitle}
        className="max-w-2xl"
      >
        {credentialsModal && (
          <div className="space-y-4">
            {credentialsModal.emailSent ? (
              <div className="flex items-start gap-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 p-3.5 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Correo enviado:</strong> Las credenciales fueron enviadas automáticamente a{' '}
                  <strong className="font-mono">{credentialsModal.recipientEmail}</strong>.
                  {credentialsModal.emailSimulated && ' (Modo simulado en servidor sin SMTP configurado)'}
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-950/40 border border-amber-800/60 p-3.5 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong>No se pudo enviar el correo a {credentialsModal.recipientEmail || 'el solicitante'}</strong>
                  {credentialsModal.emailError ? ` (${credentialsModal.emailError})` : ''}. Cópialas desde aquí para compartirlas manualmente.
                </span>
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-xl bg-[#0D1117] border border-[#30363D] p-3 text-xs text-[#8B949E]">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Por seguridad, estas contraseñas solo se muestran una vez. También puedes copiarlas aquí como respaldo.
              </span>
            </div>

            <div className="flex justify-end">
              <Button
                variant="default"
                size="sm"
                onClick={() =>
                  copyText(formatAllCredentialsText(credentialsModal.credentials), 'copy-all')
                }
                className="gap-2 font-bold"
              >
                {copiedKey === 'copy-all' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-300" />
                    <span>¡Todo copiado al portapapeles!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copiar todas las credenciales</span>
                  </>
                )}
              </Button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
              {credentialsModal.credentials.map((cred) => {
                const singleText = `Venu Scanner - ${cred.eventName}\nNombre: ${cred.firstName} ${cred.lastName}\nCorreo: ${cred.email}\nContraseña: ${cred.temporaryPassword}`
                return (
                  <div
                    key={cred.operatorId}
                    className="rounded-xl bg-[#0D1117] border border-[#30363D] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F0F6FC]">
                        {cred.firstName} {cred.lastName}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(singleText, `single-${cred.operatorId}`)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#21262D] hover:bg-[#30363D] px-2.5 py-1 text-[11px] font-mono text-[#C9D1D9] transition-colors"
                      >
                        {copiedKey === `single-${cred.operatorId}` ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copiar cuenta
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-[#161B22] border border-[#21262D] px-2.5 py-1.5">
                        <span className="block text-[9px] font-mono uppercase text-[#8B949E]">
                          Correo / Usuario
                        </span>
                        <code className="font-mono text-[11px] text-[#F0F6FC] break-all">
                          {cred.email}
                        </code>
                      </div>
                      <div className="rounded-lg bg-[#161B22] border border-[#21262D] px-2.5 py-1.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block text-[9px] font-mono uppercase text-[#8B949E]">
                            Contraseña
                          </span>
                          <code className="font-mono text-xs font-bold text-[#FA4616] select-all">
                            {cred.temporaryPassword}
                          </code>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(cred.temporaryPassword, `pw-${cred.operatorId}`)}
                          className="p-1.5 rounded text-[#8B949E] hover:text-[#F0F6FC] hover:bg-[#21262D]"
                          title="Copiar solo contraseña"
                        >
                          {copiedKey === `pw-${cred.operatorId}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#21262D]">
              <Button variant="outlined" size="sm" onClick={() => setCredentialsModal(null)}>
                Listo, ya las copié
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}

export default AdminScannerAccessPage
