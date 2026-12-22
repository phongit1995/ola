import { App, Checkbox, Form, Input, InputNumber, Modal, Typography } from 'antd'
import { errorMessage } from '@/lib/apiError'
import { formatCount } from '@/lib/format'
import type { OlaFarmListItem } from '@/types'
import { useAdjustOlaFarm, useBlockOlaFarm, useResetOlaFarm } from './useOlaFarmQueries'

export type OlaFarmAction = 'adjust' | 'reset' | 'block'

interface ActionValues {
  coins?: number
  diamonds?: number
  keepDiamonds?: boolean
  note: string
}

const TITLES: Record<OlaFarmAction, string> = {
  adjust: 'Cộng/trừ xu và kim cương',
  reset: 'Đặt lại nông trại',
  block: 'Chặn chơi nông trại',
}

const OK_TEXT: Record<OlaFarmAction, string> = {
  adjust: 'Lưu',
  reset: 'Đặt lại',
  block: 'Chặn',
}

interface OlaFarmActionModalProps {
  action: OlaFarmAction | null
  farm: OlaFarmListItem
  onClose: () => void
}

export function OlaFarmActionModal({ action, farm, onClose }: OlaFarmActionModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<ActionValues>()
  const adjust = useAdjustOlaFarm()
  const reset = useResetOlaFarm()
  const block = useBlockOlaFarm()
  const pending = adjust.isPending || reset.isPending || block.isPending
  const userId = farm.user.id

  async function submit(values: ActionValues) {
    if (action === 'adjust' && !values.coins && !values.diamonds) {
      message.error('Nhập số xu hoặc kim cương cần đổi')
      return
    }
    try {
      if (action === 'adjust') {
        await adjust.mutateAsync({
          userId,
          payload: { coins: values.coins ?? 0, diamonds: values.diamonds ?? 0, note: values.note.trim() },
        })
      } else if (action === 'reset') {
        await reset.mutateAsync({
          userId,
          payload: { keepDiamonds: values.keepDiamonds ?? true, note: values.note.trim() },
        })
      } else if (action === 'block') {
        await block.mutateAsync({ userId, payload: values.note.trim() })
      }
      message.success('Đã lưu')
      onClose()
    } catch (err) {
      message.error(errorMessage(err, 'Lưu thất bại'))
    }
  }

  return (
    <Modal
      open={action !== null}
      title={action ? TITLES[action] : ''}
      okText={action ? OK_TEXT[action] : ''}
      okButtonProps={{ danger: action !== 'adjust', loading: pending }}
      cancelText="Huỷ"
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form<ActionValues>
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={{ keepDiamonds: true }}
        onFinish={submit}
      >
        {action === 'adjust' && (
          <>
            <Typography.Paragraph type="secondary">
              Hiện có {formatCount(farm.coins)} xu và {formatCount(farm.diamonds)} kim cương. Nhập số dương để cộng,
              số âm để trừ.
            </Typography.Paragraph>
            <Form.Item
              name="coins"
              label="Xu"
              rules={[
                {
                  validator: (_, value?: number) =>
                    (value ?? 0) + farm.coins < 0
                      ? Promise.reject(new Error('Không trừ quá số xu đang có'))
                      : Promise.resolve(),
                },
              ]}
            >
              <InputNumber style={{ width: '100%' }} precision={0} min={-1_000_000_000} max={1_000_000_000} />
            </Form.Item>
            <Form.Item
              name="diamonds"
              label="Kim cương"
              rules={[
                {
                  validator: (_, value?: number) =>
                    (value ?? 0) + farm.diamonds < 0
                      ? Promise.reject(new Error('Không trừ quá số kim cương đang có'))
                      : Promise.resolve(),
                },
              ]}
            >
              <InputNumber style={{ width: '100%' }} precision={0} min={-1_000_000} max={1_000_000} />
            </Form.Item>
          </>
        )}
        {action === 'reset' && (
          <>
            <Typography.Paragraph type="warning">
              Nông trại về lại lúc mới bắt đầu: mất hết đất, máy, chuồng, hàng trong kho, xu và level. Không hoàn tác
              được. Thưởng lên level đã nhận sẽ không được nhận lại.
            </Typography.Paragraph>
            <Form.Item name="keepDiamonds" valuePropName="checked">
              <Checkbox>Giữ {formatCount(farm.diamonds)} kim cương hiện có</Checkbox>
            </Form.Item>
          </>
        )}
        {action === 'block' && (
          <Typography.Paragraph type="secondary">
            Người chơi sẽ thấy thông báo tài khoản bị tạm khoá nông trại ở lần thao tác tiếp theo. Tiến độ vẫn được giữ,
            bỏ chặn là chơi lại được ngay.
          </Typography.Paragraph>
        )}
        <Form.Item
          name="note"
          label="Lý do"
          rules={[
            { required: true, whitespace: true, message: 'Nhập lý do' },
            { min: 3, max: 255, message: 'Lý do dài từ 3 tới 255 ký tự' },
          ]}
        >
          <Input.TextArea rows={2} maxLength={255} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}
