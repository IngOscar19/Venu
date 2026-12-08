import apiClient from '@/lib/axios'

export type ScannerAccountType = 'FIXED' | 'TEMPORARY'
export type ScannerRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface RequestedOperatorItemDto {
  firstName: string
  lastName: string
  email: string
}

export interface CreateScannerRequestDto {
  eventId: string
  accountType: ScannerAccountType
  requestedCount?: number
  labelPrefix?: string
  operators?: RequestedOperatorItemDto[]
  notes?: string
}

export interface ScannerRequestDto {
  id: string
  organizerId: string
  organizerName: string
  organizerEmail: string
  eventId: string
  eventName: string
  eventStartDate: string
  eventEndDate: string
  accountType: ScannerAccountType
  requestedCount: number
  labelPrefix?: string | null
  requestedOperators: RequestedOperatorItemDto[]
  notes?: string | null
  status: ScannerRequestStatus
  reviewNotes?: string | null
  rejectionReason?: string | null
  reviewedAt?: string | null
  createdAt: string
  createdOperatorsCount: number
}

export interface ApproveScannerRequestDto {
  reviewNotes?: string
  expiresAt?: string | null
}

export interface RejectScannerRequestDto {
  reason: string
}

export interface GeneratedScannerCredentialDto {
  operatorId: string
  userId: string
  firstName: string
  lastName: string
  email: string
  temporaryPassword: string
  accountType: ScannerAccountType
  eventName: string
  organizerName: string
  expiresAt?: string | null
  recipientEmail?: string | null
  emailSent?: boolean
  emailSimulated?: boolean
  emailError?: string | null
}

export interface ApproveScannerRequestResultDto {
  requestId: string
  message: string
  eventName: string
  organizerName: string
  accountType: ScannerAccountType
  credentials: GeneratedScannerCredentialDto[]
  recipientEmail: string
  emailSent: boolean
  emailSimulated: boolean
  emailError?: string | null
}

export interface ScannerOperatorDto {
  id: string
  userId: string
  firstName: string
  lastName: string
  email: string
  organizerId: string
  organizerName: string
  eventId: string
  eventName: string
  accountType: ScannerAccountType
  isActive: boolean
  isExpired: boolean
  expiresAt?: string | null
  deactivatedAt?: string | null
  createdAt: string
}

export const scannerAccessService = {
  // ── Organizador ───────────────────────────────────────────────
  createRequest: async (data: CreateScannerRequestDto): Promise<ScannerRequestDto> => {
    const res = await apiClient.post<ScannerRequestDto>('/api/scanner-access/requests', data)
    return res.data
  },

  getMyRequests: async (): Promise<ScannerRequestDto[]> => {
    const res = await apiClient.get<ScannerRequestDto[]>('/api/scanner-access/requests/mine')
    return res.data
  },

  getMyOperators: async (): Promise<ScannerOperatorDto[]> => {
    const res = await apiClient.get<ScannerOperatorDto[]>('/api/scanner-access/operators/mine')
    return res.data
  },

  deactivateMyOperator: async (id: string): Promise<void> => {
    await apiClient.post(`/api/scanner-access/operators/${id}/deactivate`)
  },

  // ── Venú Admin ────────────────────────────────────────────────
  getAdminRequests: async (params?: {
    status?: ScannerRequestStatus
    search?: string
  }): Promise<ScannerRequestDto[]> => {
    const res = await apiClient.get<ScannerRequestDto[]>('/api/scanner-access/admin/requests', {
      params,
    })
    return res.data
  },

  approveRequest: async (
    id: string,
    data: ApproveScannerRequestDto
  ): Promise<ApproveScannerRequestResultDto> => {
    const res = await apiClient.post<ApproveScannerRequestResultDto>(
      `/api/scanner-access/admin/requests/${id}/approve`,
      data
    )
    return res.data
  },

  rejectRequest: async (id: string, data: RejectScannerRequestDto): Promise<void> => {
    await apiClient.post(`/api/scanner-access/admin/requests/${id}/reject`, data)
  },

  getAdminOperators: async (params?: {
    search?: string
    isActive?: boolean
    eventId?: string
  }): Promise<ScannerOperatorDto[]> => {
    const res = await apiClient.get<ScannerOperatorDto[]>('/api/scanner-access/admin/operators', {
      params,
    })
    return res.data
  },

  setOperatorStatus: async (id: string, isActive: boolean): Promise<ScannerOperatorDto> => {
    const res = await apiClient.patch<ScannerOperatorDto>(
      `/api/scanner-access/admin/operators/${id}/status`,
      { isActive }
    )
    return res.data
  },

  resetOperatorPassword: async (id: string): Promise<GeneratedScannerCredentialDto> => {
    const res = await apiClient.post<GeneratedScannerCredentialDto>(
      `/api/scanner-access/admin/operators/${id}/reset-password`
    )
    return res.data
  },
}
