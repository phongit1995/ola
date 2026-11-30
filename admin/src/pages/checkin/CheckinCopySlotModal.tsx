import { useState } from 'react'
import { Alert, App, Button, Checkbox, Modal, Space, Typography } from 'antd'
import { errorMessage } from '@/lib/apiError'
import type { CheckinMonthDetail } from '@/types'
import { CHECKIN_GRID_COLUMNS } from './constants'
import { useSaveCheckinSlots } from './useCheckinQueries'
import { copySlot, slotBox, slotSummary } from './utils'

const MODAL_WIDTH = 720

interface CheckinCopySlotModalProps {
  detail: CheckinMonthDetail
  slot: number
  lockedThrough: number
  onClose: () => void
}

export function CheckinCopySlotModal({ detail, slot, lockedThrough, onClose }: CheckinCopySlotModalProps) {
  const { message } = App.useApp()
  const saveSlots = useSaveCheckinSlots()
  const [targets, setTargets] = useState<number[]>([])
  const source = detail.slots[slot - 1]
  const open = detail.slots.filter((item) => item.slot > lockedThrough && item.slot !== slot)
  const empty = open.filter((item) => slotBox(item) === 'none').map((item) => item.slot)
  const overwrites = targets.filter((target) => slotBox(detail.slots[target - 1]) !== 'none')

  async function submit() {
    if (targets.length === 0) return
    try {
      const slots = targets.map((target) => copySlot(source, detail.slots[target - 1]))
      await saveSlots.mutateAsync({ month: detail.month, slots })
      message.success(`Đã chép ô ${slot} sang ${targets.length} ô`)
      onClose()
    } catch (err) {
      message.error(errorMessage(err, 'Chép ô thất bại'))
    }
  }

  return (
    <Modal
      open
      title={`Chép ô ${slot} sang ô khác`}
      width={MODAL_WIDTH}
      onCancel={onClose}
      onOk={submit}
      okText={targets.length > 0 ? `Chép sang ${targets.length} ô` : 'Chép'}
      okButtonProps={{ disabled: targets.length === 0 }}
      cancelText="Huỷ"
      confirmLoading={saveSlots.isPending}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        Chép bản đã lưu của ô {slot} ({slotSummary(source)}): quà, nhiệm vụ, Hộp đặc biệt và Có VIP để mở. Ô được chọn sẽ bị thay toàn bộ nội
        dung cũ.
      </Typography.Paragraph>
      <Space size={8} style={{ marginBottom: 12 }} wrap>
        <Button size="small" onClick={() => setTargets(empty)} disabled={empty.length === 0}>
          Chọn các ô chỉ điểm danh ({empty.length})
        </Button>
        <Button size="small" onClick={() => setTargets(open.map((item) => item.slot))}>
          Chọn hết
        </Button>
        <Button size="small" onClick={() => setTargets([])} disabled={targets.length === 0}>
          Bỏ chọn
        </Button>
      </Space>
      <Checkbox.Group value={targets} onChange={(value) => setTargets([...value].sort((a, b) => a - b))} style={{ width: '100%' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${CHECKIN_GRID_COLUMNS}, minmax(0, 1fr))`, gap: 6, width: '100%' }}>
          {detail.slots.map((item) => {
            const disabled = item.slot === slot || item.slot <= lockedThrough
            return (
              <Checkbox key={item.slot} value={item.slot} disabled={disabled} style={{ alignItems: 'flex-start' }}>
                <div style={{ lineHeight: 1.3 }}>
                  <Typography.Text strong={item.slot === slot} disabled={disabled}>
                    Ô {item.slot}
                  </Typography.Text>
                  <div>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                      {item.slot === slot ? 'Ô gốc' : item.slot <= lockedThrough ? 'Đã khoá' : slotSummary(item)}
                    </Typography.Text>
                  </div>
                </div>
              </Checkbox>
            )
          })}
        </div>
      </Checkbox.Group>
      {overwrites.length > 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          title={`Ô ${overwrites.join(', ')} đang có quà, chép xong quà cũ của các ô này sẽ mất.`}
        />
      ) : null}
    </Modal>
  )
}
