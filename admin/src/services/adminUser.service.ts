import http from '@/api/http'
import type {
  ApiResponse,
  AddVipDaysRequest,
  AddVipDaysResult,
  AdminUserDetail,
  AdminUserListItem,
  AdminUserAvatarFrame,
  AdminUserAvatarFrameStore,
  AdminUserSession,
  AdminUserVipIcon,
  GrantUserAvatarFrameRequest,
  GrantVipRequest,
  UpdateItemGrantRequest,
  UpdateUserContactRequest,
  ListParams,
  ListResult,
  MessageResult,
  UserListParams,
  UsernameChangeItem,
  UsernameChangeListParams,
  UserViolationSummary,
} from '@/types'

export const AdminUserService = {
  async listUsernameChanges(
    params: UsernameChangeListParams = {},
  ): Promise<ListResult<UsernameChangeItem>> {
    const { data } = await http.get<ApiResponse<ListResult<UsernameChangeItem>>>(
      '/admin/username-changes',
      { params },
    )
    return data.data
  },

  async list(params: UserListParams = {}): Promise<ListResult<AdminUserListItem>> {
    const { data } = await http.get<ApiResponse<ListResult<AdminUserListItem>>>(
      '/admin/users',
      { params },
    )
    return data.data
  },

  async get(id: string): Promise<AdminUserDetail> {
    const { data } = await http.get<ApiResponse<AdminUserDetail>>(`/admin/users/${id}`)
    return data.data
  },

  async listVips(id: string, params: ListParams = {}): Promise<ListResult<AdminUserVipIcon>> {
    const { data } = await http.get<ApiResponse<ListResult<AdminUserVipIcon>>>(
      `/admin/users/${id}/vips`,
      { params },
    )
    return data.data
  },

  async listSessions(id: string, params: ListParams = {}): Promise<ListResult<AdminUserSession>> {
    const { data } = await http.get<ApiResponse<ListResult<AdminUserSession>>>(
      `/admin/users/${id}/sessions`,
      { params },
    )
    return data.data
  },

  async listViolations(id: string): Promise<UserViolationSummary> {
    const { data } = await http.get<ApiResponse<UserViolationSummary>>(
      `/admin/users/${id}/violations`,
    )
    return data.data
  },

  async clearViolations(id: string): Promise<UserViolationSummary> {
    const { data } = await http.delete<ApiResponse<UserViolationSummary>>(`/admin/users/${id}/violations`)
    return data.data
  },

  async revokeViolation(id: string, violationId: string): Promise<UserViolationSummary> {
    const { data } = await http.delete<ApiResponse<UserViolationSummary>>(
      `/admin/users/${id}/violations/${violationId}`,
    )
    return data.data
  },

  async listAvatarFrames(id: string, params: ListParams = {}): Promise<AdminUserAvatarFrameStore> {
    const { data } = await http.get<ApiResponse<AdminUserAvatarFrameStore>>(
      `/admin/users/${id}/avatar-frames`,
      { params },
    )
    return data.data
  },

  async grantAvatarFrame(id: string, payload: GrantUserAvatarFrameRequest): Promise<void> {
    await http.post(`/admin/users/${id}/avatar-frames`, payload)
  },

  async updateAvatarFrame(id: string, frameRef: string, payload: UpdateItemGrantRequest): Promise<AdminUserAvatarFrame> {
    const { data } = await http.patch<ApiResponse<AdminUserAvatarFrame>>(
      `/admin/users/${id}/avatar-frames/${encodeURIComponent(frameRef)}`,
      payload,
    )
    return data.data
  },

  async revokeAvatarFrame(id: string, frameRef: string): Promise<void> {
    await http.delete(`/admin/users/${id}/avatar-frames/${encodeURIComponent(frameRef)}`)
  },

  async grantVip(id: string, payload: GrantVipRequest): Promise<AdminUserVipIcon> {
    const { data } = await http.post<ApiResponse<AdminUserVipIcon>>(
      `/admin/users/${id}/vips`,
      payload,
    )
    return data.data
  },

  async updateVip(id: string, instanceId: string, payload: UpdateItemGrantRequest): Promise<AdminUserVipIcon> {
    const { data } = await http.patch<ApiResponse<AdminUserVipIcon>>(
      `/admin/users/${id}/vips/${instanceId}`,
      payload,
    )
    return data.data
  },

  async deleteVip(id: string, instanceId: string): Promise<void> {
    await http.delete(`/admin/users/${id}/vips/${instanceId}`)
  },

  async addVipDays(id: string, payload: AddVipDaysRequest): Promise<AddVipDaysResult> {
    const { data } = await http.post<ApiResponse<AddVipDaysResult>>(
      `/admin/users/${id}/vip-days`,
      payload,
    )
    return data.data
  },

  async updateStatus(id: string, isActive: boolean): Promise<AdminUserDetail> {
    const { data } = await http.patch<ApiResponse<AdminUserDetail>>(
      `/admin/users/${id}/status`,
      { isActive },
    )
    return data.data
  },

  async updateUsername(id: string, username: string): Promise<AdminUserDetail> {
    const { data } = await http.patch<ApiResponse<AdminUserDetail>>(
      `/admin/users/${id}/username`,
      { username },
    )
    return data.data
  },

  async updateContact(id: string, payload: UpdateUserContactRequest): Promise<AdminUserDetail> {
    const { data } = await http.patch<ApiResponse<AdminUserDetail>>(
      `/admin/users/${id}/contact`,
      payload,
    )
    return data.data
  },

  async resetPassword(id: string, password: string): Promise<MessageResult> {
    const { data } = await http.patch<ApiResponse<MessageResult>>(
      `/admin/users/${id}/password`,
      { password },
    )
    return data.data
  },

  async remove(id: string): Promise<MessageResult> {
    const { data } = await http.delete<ApiResponse<MessageResult>>(`/admin/users/${id}`)
    return data.data
  },
}
