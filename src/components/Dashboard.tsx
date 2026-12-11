"use client"

import { useEffect, useState, useCallback } from "react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  ResponsiveContainer,
} from "recharts"
import ReceiptCard from "@/components/ReceiptCard"
import type {
  ExtractedReceipt,
  SpendingByCategory,
  SpendingByMonth,
  SpendingSummary,
} from "@/lib/interfaces"

// ─── Shared constants ──────────────────────────────────────────────────────────

const CHART_COLORS = [
  "#3b82f6",
  "#22c55e",
  "#f97316",
  "#a855f7",
  "#ec4899",
  "#14b8a6",
  "#f59e0b",
  "#6366f1",
]

function formatMonth(yyyyMM: string): string {
  const [year, m] = yyyyMM.split("-")
  const labels = [
    "Jan","Feb","Mar","Apr","May","Jun",
    "Jul","Aug","Sep","Oct","Nov","Dec",
  ]
  return `${labels[parseInt(m) - 1]} ${year}`
}

// ─── ChartWrapper — shared card container for all chart components ─────────────

interface ChartWrapperProps {
  title: string
  isEmpty: boolean
  emptyMessage: string
  children: React.ReactNode
}

function ChartWrapper({ title, isEmpty, emptyMessage, children }: ChartWrapperProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h3 className="text-base font-semibold text-gray-900 mb-4">{title}</h3>
      {isEmpty ? (
        <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
          {emptyMessage}
        </div>
      ) : (
        children
      )}
    </div>
  )
}

// ─── SpendingByCategoryChart ───────────────────────────────────────────────────

function SpendingByCategoryChart({ data }: { data: SpendingByCategory[] }) {
  const pieData = data.map((d) => ({ name: d.category, value: d.total }))

  return (
    <ChartWrapper
      title="Spending by Category"
      isEmpty={data.length === 0}
      emptyMessage="No spending data yet"
    >
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={pieData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={100}
          >
            {pieData.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) =>
              typeof value === "number"
                ? [`$${value.toFixed(2)}`, "Total"]
                : [String(value), "Total"]
            }
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </ChartWrapper>
  )
}

// ─── MonthlyTrendChart ─────────────────────────────────────────────────────────

function MonthlyTrendChart({ data }: { data: SpendingByMonth[] }) {
  const barData = data.map((d) => ({
    month: formatMonth(d.month),
    total: d.total,
  }))

  return (
    <ChartWrapper
      title="Monthly Spending Trend"
      isEmpty={data.length === 0}
      emptyMessage="No monthly data yet"
    >
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={barData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
          <YAxis
            tickFormatter={(v: number) => `$${v}`}
            tick={{ fontSize: 12 }}
          />
          <Tooltip
            formatter={(value) =>
              typeof value === "number"
                ? [`$${value.toFixed(2)}`, "Total Spent"]
                : [String(value), "Total Spent"]
            }
          />
          <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartWrapper>
  )
}

// ─── SummaryCard ───────────────────────────────────────────────────────────────

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1 truncate">{value}</p>
    </div>
  )
}

// ─── Dashboard ─────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [summary, setSummary] = useState<SpendingSummary | null>(null)
  const [receipts, setReceipts] = useState<
    Array<ExtractedReceipt & { id: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [summaryRes, receiptsRes] = await Promise.all([
        fetch("/api/receipts/summary", { cache: "no-store" }),
        fetch("/api/receipts", { cache: "no-store" }),
      ])
      if (!summaryRes.ok || !receiptsRes.ok)
        throw new Error("Failed to load data")
      const [summaryData, receiptsData] = await Promise.all([
        summaryRes.json() as Promise<SpendingSummary>,
        receiptsRes.json() as Promise<Array<ExtractedReceipt & { id: string }>>,
      ])
      setSummary(summaryData)
      setReceipts(receiptsData)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard"
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  function handleDelete(id: string) {
    setReceipts((prev) => prev.filter((r) => r.id !== id))
    setSummary((prev) =>
      prev ? { ...prev, totalReceipts: prev.totalReceipts - 1 } : prev
    )
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center py-20 gap-3 text-center">
        <p className="text-red-600 font-medium">{error}</p>
        <button
          onClick={fetchData}
          className="text-sm text-blue-600 underline hover:text-blue-800"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!summary || summary.totalReceipts === 0) {
    return (
      <div className="flex flex-col items-center py-20 gap-2 text-center">
        <svg
          className="w-12 h-12 text-gray-300"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        <p className="text-gray-500 font-medium">No receipts uploaded yet</p>
        <p className="text-sm text-gray-400">
          Upload your first receipt to see spending insights here.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Receipts"
          value={String(summary.totalReceipts)}
        />
        <SummaryCard
          label="Total Spent"
          value={`$${summary.totalSpent.toFixed(2)}`}
        />
        <SummaryCard
          label="Top Category"
          value={summary.topCategory ?? "—"}
        />
        <SummaryCard
          label="Avg Receipt"
          value={`$${summary.averageTotal.toFixed(2)}`}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SpendingByCategoryChart data={summary.byCategory} />
        <MonthlyTrendChart data={summary.byMonth} />
      </div>

      {/* Receipt list */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-base font-semibold text-gray-900 mb-4">
          All Receipts ({receipts.length})
        </h3>
        {receipts.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">
            No receipts to display.
          </p>
        ) : (
          <div className="space-y-2">
            {receipts.map((receipt) => (
              <ReceiptCard
                key={receipt.id}
                receipt={receipt}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
