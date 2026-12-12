"use client"

import { useEffect, useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import {
  Settings,
  Shield,
  CreditCard,
  Bell,
  Store,
  CheckCircle2,
  Lock,
  Save
} from "lucide-react"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"

const DEFAULT_SETTINGS: PlatformSettings = {
  general: { platform_name: "KC and CO", logo_url: "/kc-and-co-logo.png", support_email: "", support_phone: "", default_currency: "INR", default_timezone: "Asia/Kolkata", maintenance_mode: false },
  registration: { allow_registration: true, require_manual_approval: true, auto_assign_trial: true, default_trial_days: 14 },
  subscription: { renewal_reminder_days: 7, retry_attempts: 3, grace_period_days: 7, auto_suspend_after_grace: false },
  notifications: { email_alerts: false, in_app_alerts: true, urgent_ticket_sms: false, payment_failure_alert: true },
  security: { session_timeout_minutes: 60, require_mfa_admins: false, max_login_attempts: 5, audit_retention_days: 365 },
}
import { PlatformSettings } from "@/types/platform"

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS)
  const { data: saved, loading, error } = usePlatformData<Partial<PlatformSettings> | null>("settings", null)

  useEffect(() => {
    if (saved) setSettings({ ...DEFAULT_SETTINGS, ...saved })
  }, [saved])
  const [isSaved, setIsSaved] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    if (await runAction("settings.save", { settings })) {
      setIsSaved(true)
      setTimeout(() => setIsSaved(false), 3000)
    }
    setIsSaving(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Platform Settings"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Settings" }
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Global Configuration & Policies
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Onboarding policies, recurring billing grace rules, notification channels, and security compliance
          </p>
        </div>
        {isSaved && (
          <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[10px] font-bold text-[#15803D] flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Saved & Audited Successfully
          </span>
        )}
      </div>

      <DataStatus loading={loading} error={error} />
      <p className="px-1 text-[11px] text-zinc-400">These values are saved to the database. The app does not enforce them yet.</p>

      <form onSubmit={handleSave} className="space-y-4">
        <Tabs defaultValue="general" className="w-full">
          <TabsList className="bg-white border border-zinc-100 p-1 rounded-full shadow-2xs h-auto flex flex-wrap gap-1">
            <TabsTrigger value="general" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
              General
            </TabsTrigger>
            <TabsTrigger value="registration" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
              Registration Policies
            </TabsTrigger>
            <TabsTrigger value="subscription" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
              Grace & Suspension
            </TabsTrigger>
            <TabsTrigger value="notifications" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
              Notifications
            </TabsTrigger>
            <TabsTrigger value="security" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
              Security Compliance
            </TabsTrigger>
          </TabsList>

          {/* 1. GENERAL */}
          <TabsContent value="general">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4 max-w-2xl mt-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">General Platform Attributes</h3>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Platform Name</label>
                  <input
                    value={settings.general.platform_name}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        general: { ...prev.general, platform_name: e.target.value }
                      }))
                    }
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Official Support Email</label>
                    <input
                      type="email"
                      value={settings.general.support_email}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          general: { ...prev.general, support_email: e.target.value }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Support Helpline</label>
                    <input
                      value={settings.general.support_phone}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          general: { ...prev.general, support_phone: e.target.value }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Default Currency</label>
                    <select
                      value={settings.general.default_currency}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          general: { ...prev.general, default_currency: e.target.value }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-2.5 bg-zinc-50/50 text-xs"
                    >
                      <option value="INR">INR (₹ Indian Rupee)</option>
                      <option value="USD">USD ($ US Dollar)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Timezone</label>
                    <select
                      value={settings.general.default_timezone}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          general: { ...prev.general, default_timezone: e.target.value }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-2.5 bg-zinc-50/50 text-xs"
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</option>
                      <option value="UTC">UTC (Coordinated Universal Time)</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl border border-zinc-100 bg-zinc-50/70 mt-2">
                  <div>
                    <p className="font-bold text-xs text-zinc-900">Maintenance Mode</p>
                    <p className="text-[10px] text-zinc-400">Halts diner ordering terminals with a maintenance banner</p>
                  </div>
                  <Switch
                    checked={settings.general.maintenance_mode}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        general: { ...prev.general, maintenance_mode: val }
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* 2. REGISTRATION */}
          <TabsContent value="registration">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4 max-w-2xl mt-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Registration Policy</h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 rounded-2xl border border-zinc-100 bg-zinc-50/70">
                  <div>
                    <p className="font-bold text-xs text-zinc-900">Allow Public Restaurant Registrations</p>
                    <p className="text-[10px] text-zinc-400">Permit restaurants to self-register online</p>
                  </div>
                  <Switch
                    checked={settings.registration.allow_registration}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        registration: { ...prev.registration, allow_registration: val }
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl border border-zinc-100 bg-zinc-50/70">
                  <div>
                    <p className="font-bold text-xs text-zinc-900">Require Manual Super Admin Approval</p>
                    <p className="text-[10px] text-zinc-400">Routes new registrations to Pending Approvals queue</p>
                  </div>
                  <Switch
                    checked={settings.registration.require_manual_approval}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        registration: { ...prev.registration, require_manual_approval: val }
                      }))
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Default Free Trial Duration (Days)</label>
                  <input
                    type="number"
                    value={settings.registration.default_trial_days}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        registration: { ...prev.registration, default_trial_days: Number(e.target.value) }
                      }))
                    }
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    min={0}
                    max={90}
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* 3. SUBSCRIPTION & GRACE */}
          <TabsContent value="subscription">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4 max-w-2xl mt-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Billing Retry & Grace Window</h3>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Renewal Alert (Days Before)</label>
                    <input
                      type="number"
                      value={settings.subscription.renewal_reminder_days}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          subscription: { ...prev.subscription, renewal_reminder_days: Number(e.target.value) }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Max Gateway Card Retries</label>
                    <input
                      type="number"
                      value={settings.subscription.retry_attempts}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          subscription: { ...prev.subscription, retry_attempts: Number(e.target.value) }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Grace Period Days (After Payment Decline)</label>
                  <input
                    type="number"
                    value={settings.subscription.grace_period_days}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        subscription: { ...prev.subscription, grace_period_days: Number(e.target.value) }
                      }))
                    }
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl border border-zinc-100 bg-zinc-50/70">
                  <div>
                    <p className="font-bold text-xs text-zinc-900">Auto-Suspend After Grace Expiration</p>
                    <p className="text-[10px] text-zinc-400">Suspends restaurant ordering if unpaid past the grace window</p>
                  </div>
                  <Switch
                    checked={settings.subscription.auto_suspend_after_grace}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        subscription: { ...prev.subscription, auto_suspend_after_grace: val }
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* 4. SECURITY */}
          <TabsContent value="security">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4 max-w-2xl mt-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Security & Audit Compliance</h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 rounded-2xl border border-emerald-100 bg-emerald-50/50">
                  <div>
                    <p className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-emerald-700" />
                      Enforce MFA for all Platform Staff
                    </p>
                    <p className="text-[10px] text-emerald-800">Requires 6-digit TOTP code validation on every login</p>
                  </div>
                  <Switch
                    checked={settings.security.require_mfa_admins}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        security: { ...prev.security, require_mfa_admins: val }
                      }))
                    }
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Inactivity Timeout (Minutes)</label>
                    <input
                      type="number"
                      value={settings.security.session_timeout_minutes}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          security: { ...prev.security, session_timeout_minutes: Number(e.target.value) }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700">Audit Retention (Days)</label>
                    <input
                      type="number"
                      value={settings.security.audit_retention_days}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          security: { ...prev.security, audit_retention_days: Number(e.target.value) }
                        }))
                      }
                      className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* 5. NOTIFICATIONS */}
          <TabsContent value="notifications">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4 max-w-2xl mt-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Outbound Alerts</h3>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-3 rounded-2xl border border-zinc-100 bg-zinc-50/70">
                  <div>
                    <p className="font-bold text-xs text-zinc-900">Email Alerts to Administrators</p>
                    <p className="text-[10px] text-zinc-400">Daily summary of new registrations and invoices</p>
                  </div>
                  <Switch
                    checked={settings.notifications.email_alerts}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, email_alerts: val }
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl border border-zinc-100 bg-zinc-50/70">
                  <div>
                    <p className="font-bold text-xs text-zinc-900">In-App Super Admin Alerts</p>
                    <p className="text-[10px] text-zinc-400">Realtime bell notifications in topbar</p>
                  </div>
                  <Switch
                    checked={settings.notifications.in_app_alerts}
                    onCheckedChange={(val) =>
                      setSettings((prev) => ({
                        ...prev,
                        notifications: { ...prev.notifications, in_app_alerts: val }
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSaving || loading || !!error}
            className="rounded-full bg-[#18181B] px-5 py-2 text-xs font-semibold text-white shadow-md shadow-[#18181B]/25 hover:bg-[#3F3F46] flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? "Saving..." : "Save Configuration"}
          </button>
        </div>
      </form>
    </div>
  )
}
