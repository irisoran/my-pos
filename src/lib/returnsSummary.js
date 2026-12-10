const n = (v) => Number(v) || 0

/** يحوّل ناتج report_sales_summary إلى أرقام جاهزة للعرض (كل الفواتير / الفعلية / المسترجعة) */
export function buildReturnsSummary(s) {
  const methods = (s.methods || []).map((m) => ({
    method: m.method,
    allCount: n(m.all_count), allValue: n(m.all_value),
    salesCount: n(m.sales_count), salesValue: n(m.sales_value),
    fullCount: n(m.full_count), fullValue: n(m.full_value),
    partialCount: n(m.partial_count), partialValue: n(m.partial_value),
  }))
  const sum = (k) => methods.reduce((t, m) => t + m[k], 0)
  const retTotal = n(s.returns_full) + n(s.returns_partial)
  return {
    gross: n(s.gross),
    invoicesTotal: n(s.invoices_total),
    invoicesNet: n(s.invoices_net),
    invoicesRefunded: n(s.invoices_refunded),
    invoicesPartial: n(s.invoices_partial),
    returnsFull: n(s.returns_full),
    returnsPartial: n(s.returns_partial),
    retTotal,
    retCount: n(s.invoices_refunded) + n(s.invoices_partial),
    net: n(s.gross) - retTotal,
    methods,
    totals: {
      allCount: sum('allCount'), allValue: sum('allValue'),
      salesCount: sum('salesCount'), salesValue: sum('salesValue'),
      fullCount: sum('fullCount'), fullValue: sum('fullValue'),
      partialCount: sum('partialCount'), partialValue: sum('partialValue'),
    },
  }
}
