"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import {
  Plus,
  Edit,
  Check,
  CreditCard,
  Building,
  Users,
  Store,
  Sparkles,
  ShieldCheck,
  ArrowRight
} from "lucide-react"
import { formatCurrency, formatDate } from "@/lib/utils"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SubscriptionPlan } from "@/types/platform"

const ALL_AVAILABLE_FEATURES = [
  "QR Code Digital Menu",
  "Table-side QR Ordering",
  "Online Gateway & UPI Payments",
  "Counter & UPI Payments",
  "Basic Kitchen Display Screen (KDS)",
  "Multi-station Kitchen Management",
  "Waiter Staff App & Assigning",
  "Live Inventory & Stock Alerts",
  "Advanced Revenue & Item Analytics",
  "Multiple Branches & Central Menu",
  "Customer Feedback & Ratings",
  "Custom Domain & White-label Branding",
  "Dedicated Account Manager",
  "24/7 Priority Support & SLA",
  "Custom Webhooks & Accounting Sync"
]

export default function SubscriptionPlansPage() {
  const { data: plans, loading, error, reload } = usePlatformData<SubscriptionPlan[]>("plans", [])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null)

  // Form states
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [monthlyPrice, setMonthlyPrice] = useState(5000)
  const [maxBranches, setMaxBranches] = useState(1)
  const [maxStaff, setMaxStaff] = useState(5)
  const [maxTables, setMaxTables] = useState(20)
  const [trialDays, setTrialDays] = useState(14)
  const [isActive, setIsActive] = useState(true)
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  const openCreateModal = () => {
    setEditingPlan(null)
    setName("")
    setDescription("")
    setMonthlyPrice(5000)
    setMaxBranches(1)
    setMaxStaff(5)
    setMaxTables(20)
    setTrialDays(14)
    setIsActive(true)
    setSelectedFeatures([
      "QR Code Digital Menu",
      "Table-side QR Ordering",
      "Counter & UPI Payments",
      "Basic Kitchen Display Screen (KDS)"
    ])
    setIsModalOpen(true)
  }

  const openEditModal = (plan: SubscriptionPlan) => {
    setEditingPlan(plan)
    setName(plan.name)
    setDescription(plan.description)
    setMonthlyPrice(plan.monthly_price)
    setMaxBranches(plan.max_branches)
    setMaxStaff(plan.max_staff)
    setMaxTables(plan.max_tables)
    setTrialDays(plan.trial_days)
    setIsActive(plan.is_active)
    setSelectedFeatures(plan.features)
    setIsModalOpen(true)
  }

  const toggleFeature = (feature: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feature) ? prev.filter((f) => f !== feature) : [...prev, feature]
    )
  }

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    const ok = await runAction("plan.save", {
      id: editingPlan?.id,
      name,
      description,
      monthly_price: monthlyPrice,
      max_branches: maxBranches,
      max_staff: maxStaff,
      max_tables: maxTables,
      trial_days: trialDays,
      is_active: isActive,
      features: selectedFeatures,
    })
    if (ok) {
      await reload()
      setIsModalOpen(false)
    }
    setIsSubmitting(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Subscription Plans"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Subscriptions", href: "/super-admin/subscriptions" },
          { label: "Plans" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Database-Driven Subscription Tiers
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Configure monthly prices, feature access flags, and quotas for each plan
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="rounded-full bg-[#18181B] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#18181B]/25 hover:bg-[#3F3F46] flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          Create New Plan
        </button>
      </div>

      {/* Plan Cards Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isHighlight = plan.name === "Business"

          return (
            <div
              key={plan.id}
              className={`rounded-3xl p-6 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border flex flex-col justify-between transition-all ${
                isHighlight
                  ? "bg-[#18181B] text-white border-transparent shadow-lg shadow-[#18181B]/20"
                  : "bg-white text-zinc-900 border-zinc-100/80"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className={`text-base font-bold ${isHighlight ? "text-white" : "text-zinc-900"}`}>
                    {plan.name}
                  </h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                      isHighlight
                        ? "bg-[#4ADE80] text-[#064E3B]"
                        : plan.is_active
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : "bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {isHighlight ? "Popular" : plan.is_active ? "Active" : "Archived"}
                  </span>
                </div>

                <p className={`text-[11px] mt-1.5 min-h-[30px] ${isHighlight ? "text-white/80" : "text-zinc-400"}`}>
                  {plan.description}
                </p>

                <div className="pt-3 pb-3 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black tracking-tight">
                      {formatCurrency(plan.monthly_price)}
                    </span>
                    <span className={`text-[10px] font-medium ${isHighlight ? "text-white/80" : "text-zinc-400"}`}>
                      / month
                    </span>
                  </div>
                  <p className={`text-[10px] mt-0.5 ${isHighlight ? "text-white/70" : "text-zinc-400"}`}>
                    {plan.trial_days}-day trial • Monthly billing
                  </p>
                </div>

                {/* Quotas */}
                <div className="grid grid-cols-3 gap-2 py-3 text-center text-xs border-b border-black/5 dark:border-white/10">
                  <div>
                    <span className={`text-[9px] font-bold uppercase ${isHighlight ? "text-white/70" : "text-zinc-400"}`}>
                      Branches
                    </span>
                    <p className="font-extrabold text-xs mt-0.5">{plan.max_branches}</p>
                  </div>
                  <div>
                    <span className={`text-[9px] font-bold uppercase ${isHighlight ? "text-white/70" : "text-zinc-400"}`}>
                      Staff
                    </span>
                    <p className="font-extrabold text-xs mt-0.5">{plan.max_staff}</p>
                  </div>
                  <div>
                    <span className={`text-[9px] font-bold uppercase ${isHighlight ? "text-white/70" : "text-zinc-400"}`}>
                      Tables
                    </span>
                    <p className="font-extrabold text-xs mt-0.5">{plan.max_tables}</p>
                  </div>
                </div>

                {/* Entitlements */}
                <div className="pt-3 space-y-2">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${isHighlight ? "text-white/80" : "text-zinc-400"}`}>
                    Features Included
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${isHighlight ? "text-emerald-300" : "text-[#18181B]"}`} />
                        <span className={`text-[11px] leading-snug ${isHighlight ? "text-white/90" : "text-zinc-700"}`}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Edit button */}
              <div className="pt-4 mt-4 border-t border-black/5 dark:border-white/10">
                <button
                  onClick={() => openEditModal(plan)}
                  className={`w-full rounded-xl py-2 text-center text-xs font-semibold transition-all ${
                    isHighlight
                      ? "bg-white text-[#18181B] hover:bg-zinc-100 shadow-xs"
                      : "bg-zinc-50 border border-zinc-200/80 text-zinc-700 hover:bg-zinc-100"
                  }`}
                >
                  Configure Tier
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Create / Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl p-6 border-zinc-100 max-h-[85vh] overflow-y-auto">
          <form onSubmit={handleSavePlan} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-zinc-900">
                {editingPlan ? `Edit ${editingPlan.name} Tier` : "Create New Pricing Plan"}
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 mt-1">
                Set the price, limits and features for this plan.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Plan Name</label>
                  <input
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Monthly Price (INR)</label>
                  <input
                    type="number"
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-700">Short Description</label>
                <input
                  className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-4 gap-2 p-3 bg-zinc-50 rounded-2xl border border-zinc-100">
                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-zinc-400 uppercase">Branches</span>
                  <input
                    type="number"
                    value={maxBranches}
                    onChange={(e) => setMaxBranches(Number(e.target.value))}
                    className="w-full h-7 rounded-lg border border-zinc-200 bg-white text-center text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-zinc-400 uppercase">Staff</span>
                  <input
                    type="number"
                    value={maxStaff}
                    onChange={(e) => setMaxStaff(Number(e.target.value))}
                    className="w-full h-7 rounded-lg border border-zinc-200 bg-white text-center text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-zinc-400 uppercase">Tables</span>
                  <input
                    type="number"
                    value={maxTables}
                    onChange={(e) => setMaxTables(Number(e.target.value))}
                    className="w-full h-7 rounded-lg border border-zinc-200 bg-white text-center text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-zinc-400 uppercase">Trial Days</span>
                  <input
                    type="number"
                    value={trialDays}
                    onChange={(e) => setTrialDays(Number(e.target.value))}
                    className="w-full h-7 rounded-lg border border-zinc-200 bg-white text-center text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2">
                <span className="text-[11px] font-semibold text-zinc-700">Plan is active</span>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </label>

              {/* Feature checkboxes */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-zinc-700">Feature Entitlements</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 bg-zinc-50 rounded-2xl border border-zinc-100">
                  {Array.from(new Set([...ALL_AVAILABLE_FEATURES, ...selectedFeatures])).map((feat) => {
                    const checked = selectedFeatures.includes(feat)
                    return (
                      <button
                        type="button"
                        key={feat}
                        onClick={() => toggleFeature(feat)}
                        className={`p-2 rounded-xl text-left text-[10px] font-medium transition-all flex items-center gap-1.5 ${
                          checked
                            ? "bg-[#18181B] text-white shadow-xs font-semibold"
                            : "bg-white text-zinc-700 border border-zinc-200/60"
                        }`}
                      >
                        <Check className={`h-3 w-3 shrink-0 ${checked ? "text-white" : "text-transparent"}`} />
                        <span className="truncate">{feat}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#3F3F46] shadow-xs"
              >
                {isSubmitting ? "Saving..." : "Save Pricing Plan"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
