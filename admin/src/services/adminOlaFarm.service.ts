import http from '@/api/http'
import type {
  ApiResponse,
  ListResult,
  OlaFarmAdjustRequest,
  OlaFarmDetail,
  OlaFarmExchange,
  OlaFarmListItem,
  OlaFarmListParams,
  OlaFarmOperation,
  OlaFarmOperationParams,
  OlaFarmPageParams,
  OlaFarmResetRequest,
  OlaFarmStats,
  OlaFarmStatsParams,
} from '@/types'

const BASE = '/admin/ola-farm'

export const AdminOlaFarmService = {
  async listFarms(params: OlaFarmListParams): Promise<ListResult<OlaFarmListItem>> {
    const { data } = await http.get<ApiResponse<ListResult<OlaFarmListItem>>>(`${BASE}/farms`, { params })
    return data.data
  },

  async getFarm(userId: string): Promise<OlaFarmDetail> {
    const { data } = await http.get<ApiResponse<OlaFarmDetail>>(`${BASE}/farms/${userId}`)
    return data.data
  },

  async listOperations(userId: string, params: OlaFarmOperationParams): Promise<ListResult<OlaFarmOperation>> {
    const { data } = await http.get<ApiResponse<ListResult<OlaFarmOperation>>>(
      `${BASE}/farms/${userId}/operations`,
      { params },
    )
    return data.data
  },

  async listExchanges(userId: string, params: OlaFarmPageParams): Promise<ListResult<OlaFarmExchange>> {
    const { data } = await http.get<ApiResponse<ListResult<OlaFarmExchange>>>(
      `${BASE}/farms/${userId}/exchanges`,
      { params },
    )
    return data.data
  },

  async getStats(params: OlaFarmStatsParams): Promise<OlaFarmStats> {
    const { data } = await http.get<ApiResponse<OlaFarmStats>>(`${BASE}/stats`, { params })
    return data.data
  },

  async adjust(userId: string, payload: OlaFarmAdjustRequest): Promise<OlaFarmDetail> {
    const { data } = await http.post<ApiResponse<OlaFarmDetail>>(`${BASE}/farms/${userId}/adjust`, payload)
    return data.data
  },

  async reset(userId: string, payload: OlaFarmResetRequest): Promise<OlaFarmDetail> {
    const { data } = await http.post<ApiResponse<OlaFarmDetail>>(`${BASE}/farms/${userId}/reset`, payload)
    return data.data
  },

  async block(userId: string, reason: string): Promise<OlaFarmDetail> {
    const { data } = await http.post<ApiResponse<OlaFarmDetail>>(`${BASE}/farms/${userId}/block`, { reason })
    return data.data
  },

  async unblock(userId: string): Promise<OlaFarmDetail> {
    const { data } = await http.delete<ApiResponse<OlaFarmDetail>>(`${BASE}/farms/${userId}/block`)
    return data.data
  },
}
