import { useMemo } from 'react'
import { useCart } from '../store/useCart'
import { useCatalog } from '../store/useCatalog'
import { computeTotals } from './totals'

export function useTotals() {
  const { items, discountType, discountValue, customer, pointsRedeemed } = useCart()
  const settings = useCatalog((s) => s.settings)
  return useMemo(
    () => computeTotals({ items, discountType, discountValue, pointsRedeemed, customer, settings }),
    [items, discountType, discountValue, customer, pointsRedeemed, settings]
  )
}
