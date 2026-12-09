import { App, Button, Form, InputNumber, Modal, Space, Spin, Typography } from 'antd'
import { useAppSettings, usePutAppSetting } from '@/hooks/useAppSettingQueries'
import { useServerFormValues } from '@/hooks/useServerFormValues'
import { errorMessage } from '@/lib/apiError'
import { settingValue } from '@/lib/appSetting'
import type { VipDeleteRewardSetting } from '@/types'
import {
  DEFAULT_VIP_DELETE_REWARD_SETTING,
  VIP_DELETE_REWARD_MAX_DAYS,
  VIP_DELETE_REWARD_SETTING_KEY,
} from './constants'

export function VipDeleteRewardSettingsModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  return (
    <Modal title="Cài đặt xoá VIP" open={open} width={520} onCancel={onClose} footer={null} destroyOnHidden>
      <VipDeleteRewardSettingsForm onClose={onClose} />
    </Modal>
  )
}

function VipDeleteRewardSettingsForm({ onClose }: { onClose: () => void }) {
  const { message } = App.useApp()
  const { data: settings, isLoading, isError } = useAppSettings()
  const putSetting = usePutAppSetting()
  const [form] = Form.useForm<VipDeleteRewardSetting>()
  const current = settingValue(settings, VIP_DELETE_REWARD_SETTING_KEY, DEFAULT_VIP_DELETE_REWARD_SETTING)
  useServerFormValues(form, current)

  async function save(values: VipDeleteRewardSetting) {
    try {
      await putSetting.mutateAsync({ key: VIP_DELETE_REWARD_SETTING_KEY, value: { days: values.days } })
      message.success('Đã lưu cài đặt xoá VIP')
      onClose()
    } catch (err) {
      message.error(errorMessage(err, 'Lưu thất bại'))
    }
  }

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
        <Spin />
      </div>
    )
  }

  if (isError) {
    return (
      <Typography.Text type="danger">
        Không tải được cấu hình hiện tại. Tải lại trang trước khi chỉnh sửa để tránh ghi đè nhầm.
      </Typography.Text>
    )
  }

  return (
    <>
      <Form<VipDeleteRewardSetting> form={form} layout="vertical" initialValues={current} onFinish={save}>
        <Form.Item
          name="days"
          label="Số NSD nhận được khi xoá 1 VIP vĩnh viễn"
          extra="Chỉ áp dụng khi người dùng tự xoá VIP vĩnh viễn (không có hạn). VIP có hạn và VIP do admin xoá không được cộng. Để 0 là tắt."
          rules={[{ required: true, message: 'Nhập số ngày' }]}
        >
          <InputNumber min={0} max={VIP_DELETE_REWARD_MAX_DAYS} precision={0} addonAfter="ngày" style={{ width: '100%' }} />
        </Form.Item>
      </Form>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Space>
          <Button onClick={onClose}>Huỷ</Button>
          <Button type="primary" loading={putSetting.isPending} onClick={() => form.submit()}>
            Lưu
          </Button>
        </Space>
      </div>
    </>
  )
}
