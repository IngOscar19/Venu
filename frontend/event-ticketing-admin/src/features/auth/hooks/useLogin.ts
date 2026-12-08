import { useMutation } from '@tanstack/react-query'
import { authService } from '../services/authService'
import { useAuthStore } from '@/store/authStore'
import type { LoginDto } from '@/types/api'

export function useLogin() {
  const setAuth = useAuthStore((state) => state.setAuth)
  const setError = useAuthStore((state) => state.setError)

  return useMutation({
    mutationFn: async (credentials: LoginDto) => {
      setError(null)
      const data = await authService.login(credentials)
      const role = String(data.role || '').toUpperCase()
      if (role === 'ACCESS_OPERATOR') {
        throw new Error(
          'Esta cuenta es exclusiva para la aplicación móvil Venu Scanner y no tiene acceso al panel web.'
        )
      }
      if (role !== 'ADMIN' && role !== 'ORGANIZER') {
        throw new Error('Esta cuenta no tiene permisos para ingresar al panel de Venú.')
      }
      setAuth(data)
      return data
    },
    onError: (err: any) => {
      setError(err.message || 'Error al iniciar sesión.')
    },
  })
}
