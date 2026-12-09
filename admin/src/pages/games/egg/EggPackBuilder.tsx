import { useState } from 'react'
import { Button, Empty, InputNumber, Slider, Space, Switch, Tag, Typography } from 'antd'
import { CloseOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { avatarFrameById, avatarFrameLabel } from '@ola/shared/lib/avatarFrame'
import { vipIconUrl, vipName } from '@/lib/vipCatalog'
import { EggOddsSunburst } from './EggOddsSunburst'
import { CATEGORY_COLORS, CATEGORY_TEMPLATES } from './constants'
import { byPercentDesc, categoryTemplate, formatPercent, percent, sortByFrozen, sumActiveWeight } from './utils'
import type { EggCategory, EggCategoryType, EggReward } from './types'
import { formatCount } from '@/lib/format'

interface EggPackBuilderProps {
  categories: EggCategory[]
  rewards: EggReward[]
  onAddCategory: (type: EggCategoryType) => void
  onUpdateCategory: (id: string, patch: Partial<EggCategory>) => void
  onRemoveCategory: (category: EggCategory) => void
  onAddItem: (categoryId: string) => void
  onEditItem: (reward: EggReward) => void
  onUpdateReward: (id: string, patch: Partial<EggReward>) => void
  onRemoveItem: (reward: EggReward) => void
  onRebalanceCategory: (categoryId: string, percent: number) => void
  onRebalanceItem: (categoryId: string, itemId: string, percent: number) => void
}

function rewardDetail(category: EggCategory, reward: EggReward) {
  if (category.type === 'vip_icon' && reward.vipTypeId != null) {
    return (
      <Space>
        <img src={vipIconUrl(reward.vipTypeId)} alt="" width={28} height={28} style={{ objectFit: 'contain' }} />
        <Typography.Text strong>{reward.label || vipName(reward.vipTypeId)}</Typography.Text>
      </Space>
    )
  }
  if (category.type === 'avatar_frame' && reward.frameId) {
    const url = avatarFrameById(reward.frameId)?.url
    return (
      <Space>
        {url ? <img src={url} alt="" width={32} height={32} style={{ objectFit: 'contain' }} /> : null}
        <Typography.Text strong>{reward.label || avatarFrameLabel(reward.frameId)}</Typography.Text>
      </Space>
    )
  }
  const suffix =
    category.type === 'ken'
      ? `${formatCount(reward.kenAmount ?? 0)} Ken`
      : `${reward.vipDays ?? 0} ngày VIP`
  return (
    <Space>
      <Typography.Text strong>{reward.label}</Typography.Text>
      <Typography.Text type="secondary">({suffix})</Typography.Text>
    </Space>
  )
}

function PaletteChip({
  type,
  label,
  disabled,
  onAdd,
}: {
  type: EggCategoryType
  label: string
  disabled: boolean
  onAdd: (type: EggCategoryType) => void
}) {
  const color = CATEGORY_COLORS[type]
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onAdd(type)}
      title={disabled ? 'Đã có trong gói' : 'Bấm để thêm vào gói'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 14px',
        borderRadius: 999,
        border: `1.5px solid ${color}`,
        background: disabled ? '#f5f5f5' : '#fff',
        color: disabled ? '#bfbfbf' : color,
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontWeight: 600,
        fontSize: 14,
        opacity: disabled ? 0.6 : 1,
        userSelect: 'none',
      }}
    >
      <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, display: 'inline-block' }} />
      {label}
      {disabled ? ' ✓' : ' +'}
    </button>
  )
}

interface ItemRowProps {
  category: EggCategory
  reward: EggReward
  color: string
  itemPct: number
  totalPct: number
  onEdit: () => void
  onUpdate: (patch: Partial<EggReward>) => void
  onRebalance: (percent: number) => void
  onRemove: () => void
  onInteract: () => void
  onSettle: () => void
}

function ItemRow({
  category,
  reward,
  color,
  itemPct,
  totalPct,
  onEdit,
  onUpdate,
  onRebalance,
  onRemove,
  onInteract,
  onSettle,
}: ItemRowProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 10px',
        borderRadius: 8,
        background: '#fafafa',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ flex: '1 1 180px', minWidth: 140, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {rewardDetail(category, reward)}
        {reward.isSuperLucky && (
          <Tag color="magenta" style={{ margin: 0 }}>
            ⭐ Siêu may mắn
          </Tag>
        )}
      </div>
      <div style={{ flex: '1 1 220px', minWidth: 200, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Slider
          min={0}
          max={100}
          step={0.01}
          value={Math.round(itemPct * 100) / 100}
          disabled={!reward.isActive}
          onChange={(value) => {
            onInteract()
            onRebalance(value)
          }}
          onChangeComplete={onSettle}
          tooltip={{ formatter: (v) => `${v}%` }}
          style={{ flex: 1 }}
        />
        <InputNumber
          size="small"
          min={0}
          max={100}
          step={0.01}
          addonAfter="%"
          value={Math.round(itemPct * 100) / 100}
          disabled={!reward.isActive}
          onFocus={onInteract}
          onBlur={onSettle}
          onChange={(value) => onRebalance(value ?? 0)}
          style={{ width: 110 }}
        />
      </div>
      <Tag color={color} style={{ margin: 0 }}>{formatPercent(itemPct)} trong nhóm</Tag>
      <Tag color="gold" style={{ margin: 0 }}>{formatPercent(totalPct)} tổng</Tag>
      <Switch size="small" checked={reward.isActive} onChange={(value) => onUpdate({ isActive: value })} />
      <Button size="small" type="text" icon={<EditOutlined />} onClick={onEdit} />
      <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={onRemove} />
    </div>
  )
}

export function EggPackBuilder({
  categories,
  rewards,
  onAddCategory,
  onUpdateCategory,
  onRemoveCategory,
  onAddItem,
  onEditItem,
  onUpdateReward,
  onRemoveItem,
  onRebalanceCategory,
  onRebalanceItem,
}: EggPackBuilderProps) {
  const [frozenOrder, setFrozenOrder] = useState<string[] | null>(null)

  const totalCategoryWeight = sumActiveWeight(categories)
  const usedTypes = new Set(categories.map((c) => c.type))

  function categoryPercent(category: EggCategory): number {
    return category.isActive ? percent(category.weight, totalCategoryWeight) : 0
  }

  function itemsOf(categoryId: string): EggReward[] {
    const items = rewards.filter((r) => r.categoryId === categoryId)
    return frozenOrder ? sortByFrozen(items, frozenOrder) : [...items].sort(byPercentDesc)
  }

  function freezeOrder() {
    setFrozenOrder((prev) => prev ?? categories.flatMap((c) => itemsOf(c.id).map((r) => r.id)))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          background: 'linear-gradient(135deg,#fff7e6,#fffbe6)',
          border: '1px solid #ffe7ba',
          borderRadius: 12,
          padding: 16,
        }}
      >
        <EggOddsSunburst categories={categories} rewards={rewards} />
      </div>

      <div>
        <Typography.Text type="secondary">Bấm loại thưởng để thêm vào gói:</Typography.Text>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
          {CATEGORY_TEMPLATES.map((tpl) => (
            <PaletteChip
              key={tpl.type}
              type={tpl.type}
              label={tpl.label}
              disabled={usedTypes.has(tpl.type)}
              onAdd={onAddCategory}
            />
          ))}
        </div>
      </div>

      <div
        style={{
          border: '2px dashed #d9d9d9',
          borderRadius: 12,
          padding: 16,
          minHeight: 120,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {categories.length === 0 && (
          <Empty description="Chưa có loại thưởng — bấm Không trúng / VIP / Ken / Ngày VIP / Khung ở trên để thêm" />
        )}

        {categories.map((category) => {
          const tpl = categoryTemplate(category.type)
          const color = CATEGORY_COLORS[category.type]
          const items = itemsOf(category.id)
          const sumItems = sumActiveWeight(items)
          const catPct = categoryPercent(category)

          return (
            <div
              key={category.id}
              style={{
                borderLeft: `5px solid ${color}`,
                borderRadius: 10,
                background: '#fff',
                boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
                padding: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <Tag color={color} style={{ fontSize: 14, padding: '2px 10px', margin: 0 }}>
                  {category.label}
                </Tag>
                <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Slider
                    min={0}
                    max={100}
                    step={0.01}
                    value={Math.round(catPct * 100) / 100}
                    disabled={!category.isActive}
                    onChange={(value) => onRebalanceCategory(category.id, value)}
                    tooltip={{ formatter: (v) => `${v}%` }}
                    style={{ flex: 1 }}
                  />
                  <InputNumber
                    size="small"
                    min={0}
                    max={100}
                    step={0.01}
                    addonAfter="%"
                    value={Math.round(catPct * 100) / 100}
                    disabled={!category.isActive}
                    onChange={(value) => onRebalanceCategory(category.id, value ?? 0)}
                    style={{ width: 110 }}
                  />
                </div>
                <Switch
                  checked={category.isActive}
                  onChange={(value) => onUpdateCategory(category.id, { isActive: value })}
                />
                <Button size="small" type="text" danger icon={<CloseOutlined />} onClick={() => onRemoveCategory(category)} />
              </div>

              {tpl.hasItems ? (
                <div style={{ marginTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Typography.Text type="secondary">Phần thưởng trong nhóm (xếp theo % cao → thấp)</Typography.Text>
                    <Button size="small" type="primary" ghost icon={<PlusOutlined />} onClick={() => onAddItem(category.id)}>
                      Thêm phần thưởng
                    </Button>
                  </div>

                  {items.length === 0 ? (
                    <Typography.Text type="secondary" italic>
                      Chưa có phần thưởng — bấm "Thêm phần thưởng".
                    </Typography.Text>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {items.map((reward) => {
                        const itemPct = reward.isActive ? percent(reward.weight, sumItems) : 0
                        const totalPct = reward.isActive && sumItems > 0 ? catPct * (reward.weight / sumItems) : 0
                        return (
                          <ItemRow
                            key={reward.id}
                            category={category}
                            reward={reward}
                            color={color}
                            itemPct={itemPct}
                            totalPct={totalPct}
                            onEdit={() => onEditItem(reward)}
                            onUpdate={(patch) => onUpdateReward(reward.id, patch)}
                            onRebalance={(pct) => onRebalanceItem(category.id, reward.id, pct)}
                            onRemove={() => onRemoveItem(reward)}
                            onInteract={freezeOrder}
                            onSettle={() => setFrozenOrder(null)}
                          />
                        )
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <Typography.Text type="secondary" style={{ display: 'block', marginTop: 10 }}>
                  Nhóm này không trao thưởng (trúng = mất lượt).
                </Typography.Text>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
