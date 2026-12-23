import { App, Descriptions, Space, Spin, Switch, Typography } from 'antd'
import { useAppSettings, usePutAppSetting } from '@/hooks/useAppSettingQueries'
import { errorMessage } from '@/lib/apiError'
import type { OlaFarmSetting } from '@/types'
import { OLA_FARM_SETTING_KEY, OLA_FARM_SWITCHES } from './constants'
import { olaFarmSetting } from './utils'

export function OlaFarmSettingsTab() {
  const { message, modal } = App.useApp()
  const { data: settings, isLoading, isError } = useAppSettings()
  const putSetting = usePutAppSetting()

  if (isLoading) return <Spin />
  if (isError) {
    return (
      <Typography.Text type="danger">
        Không tải được cấu hình hiện tại. Tải lại trang trước khi chỉnh sửa để tránh ghi đè nhầm.
      </Typography.Text>
    )
  }

  const current = olaFarmSetting(settings)

  function change(name: keyof OlaFarmSetting, on: boolean) {
    const { onText, offText, label } = OLA_FARM_SWITCHES[name]
    modal.confirm({
      title: `${on ? 'Bật' : 'Tắt'}: ${label}?`,
      content: on ? onText : offText,
      okText: on ? 'Bật' : 'Tắt',
      okButtonProps: { danger: !on },
      cancelText: 'Huỷ',
      onOk: async () => {
        try {
          await putSetting.mutateAsync({ key: OLA_FARM_SETTING_KEY, value: { ...current, [name]: on } })
          message.success('Đã lưu')
        } catch (err) {
          message.error(errorMessage(err, 'Lưu thất bại'))
        }
      },
    })
  }

  return (
    <Descriptions
      bordered
      column={1}
      style={{ maxWidth: 820 }}
      items={(Object.keys(OLA_FARM_SWITCHES) as (keyof OlaFarmSetting)[]).map((name) => ({
        key: name,
        label: OLA_FARM_SWITCHES[name].label,
        children: (
          <Space orientation="vertical" size={4}>
            <Switch
              checked={current[name]}
              loading={putSetting.isPending}
              onChange={(on) => change(name, on)}
            />
            <Typography.Text type="secondary">{OLA_FARM_SWITCHES[name].hint}</Typography.Text>
          </Space>
        ),
      }))}
    />
  )
}
