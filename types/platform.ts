// Platform TypeScript definitions strictly matching the Database Schema from Section 15

export type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED"
export type OperationalStatus = "ACTIVE" | "SUSPENDED" | "CLOSED"

export type SubscriptionStatus =
  | "TRIAL"
  | "ACTIVE"
  | "RENEWAL_DUE"
  | "PAYMENT_PENDING"
  | "PAST_DUE"
  | "GRACE_PERIOD"
  | "SUSPENDED"
  | "CANCELLED"
  | "EXPIRED"

export type PaymentStatus =
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED"

export type TicketCategory =
  | "Technical Issue"
  | "Payment Issue"
  | "Subscription Issue"
  | "QR Ordering Issue"
  | "Account Issue"
  | "Feature Request"
  | "Other"

export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT"

export type TicketStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "WAITING_FOR_CUSTOMER"
  | "RESOLVED"
  | "CLOSED"

export type PlatformRole = "Super Admin" | "Platform Support" | "Platform Finance"

export interface PlatformUser {
  id: string
  name: string
  email: string
  avatar?: string
  role: PlatformRole
  status: "ACTIVE" | "SUSPENDED"
  mfa_enabled: boolean
  last_login_at: string
  created_at: string
  updated_at: string
  permissions: string[]
}

export interface PlatformPermission {
  id: string
  permission_key: string
  description: string
  category: "dashboard" | "restaurants" | "subscriptions" | "payments" | "analytics" | "support" | "users" | "audit" | "settings"
}

export interface RestaurantBranch {
  id: string
  restaurant_id: string
  name: string
  address: string
  phone: string
  is_active: boolean
  tables_count: number
  created_at: string
}

export interface Restaurant {
  id: string
  name: string
  slug: string
  owner_name: string
  email: string
  phone: string
  business_address: string
  gst_number?: string
  fssai_license?: string
  registration_status: RegistrationStatus
  operational_status: OperationalStatus
  subscription_status: SubscriptionStatus | "NONE"
  plan_name: string
  plan_id: string
  branches_count: number
  tables_count: number
  staff_count: number
  orders_count: number
  total_revenue: number
  rejection_reason?: string
  suspension_reason?: string
  suspended_at?: string
  approved_at?: string
  created_at: string
  updated_at: string
  documents?: {
    name: string
    url: string
    type: string
  }[]
}

export interface SubscriptionPlan {
  id: string
  name: string
  description: string
  monthly_price: number
  currency: string
  max_branches: number
  max_staff: number
  max_tables: number
  features: string[]
  trial_days: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Subscription {
  id: string
  restaurant_id: string
  restaurant_name: string
  restaurant_owner: string
  plan_id: string
  plan_name: string
  status: SubscriptionStatus
  monthly_amount: number
  currency: string
  started_at: string
  current_period_start: string
  current_period_end: string
  next_renewal_at: string
  grace_period_end?: string
  cancelled_at?: string
  created_at: string
  updated_at: string
}

export interface SubscriptionPayment {
  id: string
  subscription_id: string
  restaurant_id: string
  restaurant_name: string
  plan_name: string
  amount: number
  currency: string
  provider: "RAZORPAY" | "STRIPE" | "MANUAL"
  provider_payment_id?: string
  provider_order_id?: string
  status: PaymentStatus
  failure_reason?: string
  paid_at?: string
  retry_count?: number
  next_retry_at?: string
  created_at: string
  updated_at: string
  refund_amount?: number
  refund_reason?: string
  refunded_at?: string
}

export interface SupportTicket {
  id: string
  restaurant_id: string
  restaurant_name: string
  created_by_name: string
  created_by_email: string
  assigned_to?: string
  assigned_admin_name?: string
  subject: string
  description: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  created_at: string
  updated_at: string
  messages_count: number
}

export interface SupportTicketMessage {
  id: string
  ticket_id: string
  sender_user_id: string
  sender_name: string
  sender_role: "SUPER_ADMIN" | "PLATFORM_SUPPORT" | "RESTAURANT_OWNER"
  message: string
  is_internal_note: boolean
  created_at: string
}

export interface PlatformNotification {
  id: string
  recipient_user_id?: string
  title: string
  message: string
  type: "REGISTRATION" | "APPROVAL" | "PAYMENT_SUCCESS" | "PAYMENT_FAILED" | "RENEWAL_DUE" | "TICKET_CREATED" | "SECURITY_ALERT"
  is_read: boolean
  link?: string
  created_at: string
}

export interface AuditLog {
  id: string
  actor_user_id: string
  actor_name: string
  actor_role: string
  restaurant_id?: string
  restaurant_name?: string
  action: string
  entity_type: "RESTAURANT" | "SUBSCRIPTION" | "PLAN" | "PAYMENT" | "USER" | "SETTING" | "SUPPORT"
  entity_id: string
  previous_state?: Record<string, any>
  new_state?: Record<string, any>
  reason?: string
  ip_address?: string
  created_at: string
}

export interface PlatformSettings {
  general: {
    platform_name: string
    logo_url: string
    support_email: string
    support_phone: string
    default_currency: string
    default_timezone: string
    maintenance_mode: boolean
  }
  registration: {
    allow_registration: boolean
    require_manual_approval: boolean
    auto_assign_trial: boolean
    default_trial_days: number
  }
  subscription: {
    renewal_reminder_days: number
    retry_attempts: number
    grace_period_days: number
    auto_suspend_after_grace: boolean
  }
  notifications: {
    email_alerts: boolean
    in_app_alerts: boolean
    urgent_ticket_sms: boolean
    payment_failure_alert: boolean
  }
  security: {
    session_timeout_minutes: number
    require_mfa_admins: boolean
    max_login_attempts: number
    audit_retention_days: number
  }
}
