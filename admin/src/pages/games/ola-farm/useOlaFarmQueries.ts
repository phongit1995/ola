import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AdminOlaFarmService } from '@/services/adminOlaFarm.service'
import type {
  OlaFarmAdjustRequest,
  OlaFarmListParams,
  OlaFarmOperationParams,
  OlaFarmPageParams,
  OlaFarmResetRequest,
  OlaFarmStatsParams,
} from '@/types'

const OLA_FARM_KEY = 'admin-ola-farm'
const FARMS_KEY = [OLA_FARM_KEY, 'farms']
const STATS_KEY = [OLA_FARM_KEY, 'stats']

const farmKey = (userId: string) => [OLA_FARM_KEY, 'farm', userId]

export function useOlaFarms(params: OlaFarmListParams) {
  return useQuery({
    queryKey: [...FARMS_KEY, params],
    queryFn: () => AdminOlaFarmService.listFarms(params),
    placeholderData: keepPreviousData,
  })
}

export function useOlaFarm(userId: string | null) {
  return useQuery({
    queryKey: farmKey(userId ?? ''),
    queryFn: () => AdminOlaFarmService.getFarm(userId!),
    enabled: !!userId,
  })
}

export function useOlaFarmOperations(userId: string, params: OlaFarmOperationParams) {
  return useQuery({
    queryKey: [...farmKey(userId), 'operations', params],
    queryFn: () => AdminOlaFarmService.listOperations(userId, params),
    placeholderData: keepPreviousData,
  })
}

export function useOlaFarmExchanges(userId: string, params: OlaFarmPageParams) {
  return useQuery({
    queryKey: [...farmKey(userId), 'exchanges', params],
    queryFn: () => AdminOlaFarmService.listExchanges(userId, params),
    placeholderData: keepPreviousData,
  })
}

export function useOlaFarmStats(params: OlaFarmStatsParams) {
  return useQuery({
    queryKey: [...STATS_KEY, params],
    queryFn: () => AdminOlaFarmService.getStats(params),
  })
}

function useFarmMutation<T>(run: (userId: string, payload: T) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: T }) => run(userId, payload),
    onSuccess: (_, { userId }) => {
      client.invalidateQueries({ queryKey: farmKey(userId) })
      client.invalidateQueries({ queryKey: FARMS_KEY })
      client.invalidateQueries({ queryKey: STATS_KEY })
    },
  })
}

export function useAdjustOlaFarm() {
  return useFarmMutation<OlaFarmAdjustRequest>(AdminOlaFarmService.adjust)
}

export function useResetOlaFarm() {
  return useFarmMutation<OlaFarmResetRequest>(AdminOlaFarmService.reset)
}

export function useBlockOlaFarm() {
  return useFarmMutation<string | null>((userId, reason) =>
    reason === null ? AdminOlaFarmService.unblock(userId) : AdminOlaFarmService.block(userId, reason),
  )
}
