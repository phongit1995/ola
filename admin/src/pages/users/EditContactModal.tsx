import { useEffect } from 'react'
import { Alert, App, DatePicker, Form, Input, Modal } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { useUpdateUserContact } from '@/hooks/useUserQueries'
import { ApiError, errorMessage } from '@/lib/apiError'
import type { AdminUserDetail } from '@/types'
import { CONTACT_DATE_FORMAT, CONTACT_DATE_VALUE_FORMAT, CONTACT_PHONE_MAX_LENGTH } from './constants'

interface EditContactFormValues {
  email: string
  phone: string
  dateOfBirth: Dayjs | null
}

interface EditContactModalProps {
  open: boolean
  user?: AdminUserDetail
  onClose: () => void
}

function contactErrorText(err: unknown): string {
  if (err instanceof ApiError && err.status === 409) {
    return 'Email này đã được tài khoản khác xác thực'
  }
  return errorMessage(err, 'Cập nhật thông tin liên hệ thất bại')
}

export function EditContactModal({ open, user, onClose }: EditContactModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<EditContactFormValues>()
  const { mutateAsync, isPending } = useUpdateUserContact()

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        email: user?.email ?? '',
        phone: user?.phone ?? '',
        dateOfBirth: user?.dateOfBirth ? dayjs(user.dateOfBirth, CONTACT_DATE_VALUE_FORMAT) : null,
      })
    }
  }, [open, user, form])

  async function onOk() {
    if (!user) return
    const values = await form.validateFields()
    const email = values.email.trim()
    try {
      await mutateAsync({
        id: user.id,
        payload: {
          ...(email !== (user.email ?? '') && { email }),
          phone: values.phone.trim(),
          dateOfBirth: values.dateOfBirth ? values.dateOfBirth.format(CONTACT_DATE_VALUE_FORMAT) : '',
        },
      })
      message.success('Đã cập nhật thông tin liên hệ')
      onClose()
    } catch (err) {
      message.error(contactErrorText(err))
    }
  }

  return (
    <Modal
      title="Sửa thông tin liên hệ"
      open={open}
      onOk={onOk}
      onCancel={onClose}
      okText="Lưu"
      cancelText="Huỷ"
      confirmLoading={isPending}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Email lưu ở đây được tính là đã xác thực. Để trống ô email để xoá email của người dùng."
      />
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="email"
          label="Email"
          rules={[{ type: 'email', message: 'Email không hợp lệ' }]}
        >
          <Input autoComplete="off" placeholder="user@gmail.com" />
        </Form.Item>
        <Form.Item
          name="phone"
          label="Số điện thoại"
          rules={[{ max: CONTACT_PHONE_MAX_LENGTH, message: `Tối đa ${CONTACT_PHONE_MAX_LENGTH} ký tự` }]}
        >
          <Input autoComplete="off" />
        </Form.Item>
        <Form.Item name="dateOfBirth" label="Ngày sinh">
          <DatePicker
            format={CONTACT_DATE_FORMAT}
            placeholder="Chọn ngày sinh"
            style={{ width: '100%' }}
            disabledDate={(d) => d.isAfter(dayjs(), 'day')}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
