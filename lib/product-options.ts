export type ProductOptionGroup = {
  id: string
  product_id: string
  name_it: string
  name_en: string
  required: boolean
  sort_order: number
}

export type ProductVariant = {
  id: string
  product_id: string
  option_group_id: string
  name_it: string
  name_en: string
  price_delta_eur: number
  stock: number
  active: boolean
  sort_order: number
}

export type SelectedProductOption = {
  group_it: string
  group_en: string
  value_it: string
  value_en: string
  price_delta_eur: number
}
