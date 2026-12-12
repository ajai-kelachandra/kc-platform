import {
  Restaurant,
  SubscriptionPlan,
  Subscription,
  SubscriptionPayment,
  SupportTicket,
  SupportTicketMessage,
  PlatformNotification,
  AuditLog,
  PlatformUser,
  PlatformSettings,
  RestaurantBranch
} from "@/types/platform"

export const INITIAL_PLANS: SubscriptionPlan[] = [
  {
    id: "plan-starter",
    name: "Starter",
    description: "Ideal for small cafes, kiosks and standalone single-outlet eateries.",
    monthly_price: 5000,
    currency: "INR",
    max_branches: 1,
    max_staff: 5,
    max_tables: 20,
    features: [
      "QR Code Digital Menu",
      "Table-side QR Ordering",
      "Counter & UPI Payments",
      "Basic Kitchen Display Screen (KDS)",
      "Daily Sales Summary Email"
    ],
    trial_days: 14,
    is_active: true,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z"
  },
  {
    id: "plan-business",
    name: "Business",
    description: "Designed for busy dine-in restaurants, multi-waiter workflows, and high volume.",
    monthly_price: 7500,
    currency: "INR",
    max_branches: 3,
    max_staff: 20,
    max_tables: 60,
    features: [
      "Everything in Starter",
      "Online Gateway & UPI Payments",
      "Waiter Staff App & Assigning",
      "Multi-station Kitchen Management",
      "Live Inventory & Stock Alerts",
      "Advanced Revenue & Item Analytics",
      "Customer Feedback & Ratings"
    ],
    trial_days: 14,
    is_active: true,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z"
  },
  {
    id: "plan-enterprise",
    name: "Enterprise",
    description: "Tailored for restaurant chains, franchises, and luxury multi-branch operations.",
    monthly_price: 12000,
    currency: "INR",
    max_branches: 10,
    max_staff: 100,
    max_tables: 300,
    features: [
      "Everything in Business",
      "Unlimited Branches & Central Menu",
      "Franchise Royalty & Branch Comparison",
      "Custom Domain & White-label Branding",
      "Dedicated Account Manager",
      "24/7 Priority Support & SLA",
      "Custom Webhooks & Accounting Sync"
    ],
    trial_days: 30,
    is_active: true,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z"
  }
]

export const INITIAL_RESTAURANTS: Restaurant[] = [
  {
    id: "rest-001",
    name: "Spice Symphony Bistro",
    slug: "spice-symphony-bistro",
    owner_name: "Vikram Malhotra",
    email: "vikram@spicesymphony.in",
    phone: "+91 98201 12345",
    business_address: "Shop 12-14, Galleria Market, DLF Phase 4, Gurugram, Haryana",
    gst_number: "06AAACP1234P1Z1",
    fssai_license: "10821005000214",
    registration_status: "APPROVED",
    operational_status: "ACTIVE",
    subscription_status: "ACTIVE",
    plan_name: "Business",
    plan_id: "plan-business",
    branches_count: 2,
    tables_count: 36,
    staff_count: 14,
    orders_count: 4280,
    total_revenue: 1845000,
    approved_at: "2024-01-15T10:00:00Z",
    created_at: "2024-01-10T14:20:00Z",
    updated_at: "2024-03-01T12:00:00Z",
    documents: [
      { name: "FSSAI_Certificate.pdf", url: "#", type: "pdf" },
      { name: "GST_Registration.pdf", url: "#", type: "pdf" }
    ]
  },
  {
    id: "rest-002",
    name: "The Urban Oven Artisan Pizzeria",
    slug: "urban-oven-pizzeria",
    owner_name: "Pooja Sharma",
    email: "pooja@theurbanoven.com",
    phone: "+91 98450 98765",
    business_address: "80 Feet Road, Indiranagar, Bengaluru, Karnataka",
    gst_number: "29AABCT5678Q1Z3",
    fssai_license: "11222334000892",
    registration_status: "APPROVED",
    operational_status: "ACTIVE",
    subscription_status: "ACTIVE",
    plan_name: "Enterprise",
    plan_id: "plan-enterprise",
    branches_count: 4,
    tables_count: 85,
    staff_count: 38,
    orders_count: 9140,
    total_revenue: 4320000,
    approved_at: "2024-01-20T11:30:00Z",
    created_at: "2024-01-18T09:15:00Z",
    updated_at: "2024-03-02T16:45:00Z",
    documents: [
      { name: "FSSAI_License.pdf", url: "#", type: "pdf" },
      { name: "Trade_License.pdf", url: "#", type: "pdf" }
    ]
  },
  {
    id: "rest-003",
    name: "Tandoor & Twig Grill",
    slug: "tandoor-twig",
    owner_name: "Rajeshwar Rao",
    email: "contact@tandoortwig.in",
    phone: "+91 97110 54321",
    business_address: "Jubilee Hills, Road No. 36, Hyderabad, Telangana",
    gst_number: "36AADCT9876L1Z5",
    fssai_license: "13621012000551",
    registration_status: "PENDING",
    operational_status: "ACTIVE",
    subscription_status: "TRIAL",
    plan_name: "Starter",
    plan_id: "plan-starter",
    branches_count: 1,
    tables_count: 18,
    staff_count: 6,
    orders_count: 0,
    total_revenue: 0,
    created_at: "2024-03-08T09:00:00Z",
    updated_at: "2024-03-08T09:00:00Z",
    documents: [
      { name: "FSSAI_Certificate.pdf", url: "#", type: "pdf" },
      { name: "PAN_Card.pdf", url: "#", type: "pdf" }
    ]
  },
  {
    id: "rest-004",
    name: "Coastal Bay Seafood Co.",
    slug: "coastal-bay-seafood",
    owner_name: "Arun Nayak",
    email: "arun@coastalbay.co.in",
    phone: "+91 98840 22334",
    business_address: "Marine Drive, Fort Kochi, Kochi, Kerala",
    gst_number: "32AAACR4432K1Z9",
    fssai_license: "11320008000412",
    registration_status: "PENDING",
    operational_status: "ACTIVE",
    subscription_status: "TRIAL",
    plan_name: "Business",
    plan_id: "plan-business",
    branches_count: 1,
    tables_count: 24,
    staff_count: 8,
    orders_count: 0,
    total_revenue: 0,
    created_at: "2024-03-09T14:30:00Z",
    updated_at: "2024-03-09T14:30:00Z",
    documents: [
      { name: "FSSAI_Kerala.pdf", url: "#", type: "pdf" }
    ]
  },
  {
    id: "rest-005",
    name: "Golden Wok Express",
    slug: "golden-wok-express",
    owner_name: "Sunil Chettiar",
    email: "sunil@goldenwok.com",
    phone: "+91 97910 88776",
    business_address: "Phoenix Marketcity, Kurla West, Mumbai, Maharashtra",
    gst_number: "27AABCG6677H1Z4",
    fssai_license: "11521024000388",
    registration_status: "APPROVED",
    operational_status: "SUSPENDED",
    subscription_status: "PAST_DUE",
    plan_name: "Starter",
    plan_id: "plan-starter",
    branches_count: 1,
    tables_count: 16,
    staff_count: 5,
    orders_count: 1250,
    total_revenue: 540000,
    suspended_at: "2024-03-01T08:00:00Z",
    suspension_reason: "Consecutive renewal payment failures exceeding grace period policy (14 days past due).",
    approved_at: "2024-01-05T10:00:00Z",
    created_at: "2024-01-02T11:00:00Z",
    updated_at: "2024-03-01T08:00:00Z"
  },
  {
    id: "rest-006",
    name: "Olive & Basil Trattoria",
    slug: "olive-basil-trattoria",
    owner_name: "Meera Sen",
    email: "meera@olivebasil.in",
    phone: "+91 98300 45678",
    business_address: "Park Street, Kolkata, West Bengal",
    gst_number: "19AABCO9988J1Z0",
    fssai_license: "12822001000765",
    registration_status: "APPROVED",
    operational_status: "ACTIVE",
    subscription_status: "RENEWAL_DUE",
    plan_name: "Business",
    plan_id: "plan-business",
    branches_count: 2,
    tables_count: 42,
    staff_count: 16,
    orders_count: 5670,
    total_revenue: 2890000,
    approved_at: "2024-01-12T15:00:00Z",
    created_at: "2024-01-08T10:20:00Z",
    updated_at: "2024-03-05T11:00:00Z"
  },
  {
    id: "rest-007",
    name: "Cafe Mocha Latte & Roastery",
    slug: "cafe-mocha-latte",
    owner_name: "Anand Verma",
    email: "anand@cafemocha.in",
    phone: "+91 99001 77665",
    business_address: "Koregaon Park, Lane 7, Pune, Maharashtra",
    registration_status: "REJECTED",
    operational_status: "CLOSED",
    subscription_status: "CANCELLED",
    plan_name: "Starter",
    plan_id: "plan-starter",
    branches_count: 1,
    tables_count: 12,
    staff_count: 4,
    orders_count: 0,
    total_revenue: 0,
    rejection_reason: "Invalid FSSAI documentation provided; address verification mismatch with municipal trade license.",
    created_at: "2024-02-15T12:00:00Z",
    updated_at: "2024-02-16T14:30:00Z"
  }
]

export const INITIAL_BRANCHES: Record<string, RestaurantBranch[]> = {
  "rest-001": [
    {
      id: "br-001",
      restaurant_id: "rest-001",
      name: "Spice Symphony - Galleria DLF",
      address: "Shop 12-14, Galleria Market, DLF Phase 4, Gurugram",
      phone: "+91 98201 12345",
      is_active: true,
      tables_count: 20,
      created_at: "2024-01-15T10:00:00Z"
    },
    {
      id: "br-002",
      restaurant_id: "rest-001",
      name: "Spice Symphony - Cyber Hub",
      address: "Unit 3B, Ground Floor, DLF Cyber Hub, Gurugram",
      phone: "+91 98201 12346",
      is_active: true,
      tables_count: 16,
      created_at: "2024-02-01T10:00:00Z"
    }
  ],
  "rest-002": [
    {
      id: "br-003",
      restaurant_id: "rest-002",
      name: "Urban Oven - Indiranagar Flagship",
      address: "80 Feet Road, Indiranagar, Bengaluru",
      phone: "+91 98450 98765",
      is_active: true,
      tables_count: 30,
      created_at: "2024-01-20T11:30:00Z"
    },
    {
      id: "br-004",
      restaurant_id: "rest-002",
      name: "Urban Oven - Koramangala 4th Block",
      address: "100 Feet Intermediate Ring Road, Koramangala, Bengaluru",
      phone: "+91 98450 98766",
      is_active: true,
      tables_count: 25,
      created_at: "2024-02-10T11:30:00Z"
    },
    {
      id: "br-005",
      restaurant_id: "rest-002",
      name: "Urban Oven - Whitefield",
      address: "ITPL Main Road, Whitefield, Bengaluru",
      phone: "+91 98450 98767",
      is_active: true,
      tables_count: 18,
      created_at: "2024-02-25T11:30:00Z"
    },
    {
      id: "br-006",
      restaurant_id: "rest-002",
      name: "Urban Oven - HSR Layout",
      address: "27th Main, Sector 1, HSR Layout, Bengaluru",
      phone: "+91 98450 98768",
      is_active: true,
      tables_count: 12,
      created_at: "2024-03-01T11:30:00Z"
    }
  ]
}

export const INITIAL_SUBSCRIPTIONS: Subscription[] = [
  {
    id: "sub-001",
    restaurant_id: "rest-001",
    restaurant_name: "Spice Symphony Bistro",
    restaurant_owner: "Vikram Malhotra",
    plan_id: "plan-business",
    plan_name: "Business",
    status: "ACTIVE",
    monthly_amount: 7500,
    currency: "INR",
    started_at: "2024-01-15T00:00:00Z",
    current_period_start: "2024-02-15T00:00:00Z",
    current_period_end: "2024-03-15T00:00:00Z",
    next_renewal_at: "2024-03-15T00:00:00Z",
    created_at: "2024-01-15T00:00:00Z",
    updated_at: "2024-02-15T00:00:00Z"
  },
  {
    id: "sub-002",
    restaurant_id: "rest-002",
    restaurant_name: "The Urban Oven Artisan Pizzeria",
    restaurant_owner: "Pooja Sharma",
    plan_id: "plan-enterprise",
    plan_name: "Enterprise",
    status: "ACTIVE",
    monthly_amount: 12000,
    currency: "INR",
    started_at: "2024-01-20T00:00:00Z",
    current_period_start: "2024-02-20T00:00:00Z",
    current_period_end: "2024-03-20T00:00:00Z",
    next_renewal_at: "2024-03-20T00:00:00Z",
    created_at: "2024-01-20T00:00:00Z",
    updated_at: "2024-02-20T00:00:00Z"
  },
  {
    id: "sub-003",
    restaurant_id: "rest-003",
    restaurant_name: "Tandoor & Twig Grill",
    restaurant_owner: "Rajeshwar Rao",
    plan_id: "plan-starter",
    plan_name: "Starter",
    status: "TRIAL",
    monthly_amount: 5000,
    currency: "INR",
    started_at: "2024-03-08T00:00:00Z",
    current_period_start: "2024-03-08T00:00:00Z",
    current_period_end: "2024-03-22T00:00:00Z",
    next_renewal_at: "2024-03-22T00:00:00Z",
    created_at: "2024-03-08T00:00:00Z",
    updated_at: "2024-03-08T00:00:00Z"
  },
  {
    id: "sub-004",
    restaurant_id: "rest-005",
    restaurant_name: "Golden Wok Express",
    restaurant_owner: "Sunil Chettiar",
    plan_id: "plan-starter",
    plan_name: "Starter",
    status: "PAST_DUE",
    monthly_amount: 5000,
    currency: "INR",
    started_at: "2024-01-05T00:00:00Z",
    current_period_start: "2024-02-05T00:00:00Z",
    current_period_end: "2024-03-05T00:00:00Z",
    next_renewal_at: "2024-03-05T00:00:00Z",
    grace_period_end: "2024-03-12T00:00:00Z",
    created_at: "2024-01-05T00:00:00Z",
    updated_at: "2024-03-05T00:00:00Z"
  },
  {
    id: "sub-005",
    restaurant_id: "rest-006",
    restaurant_name: "Olive & Basil Trattoria",
    restaurant_owner: "Meera Sen",
    plan_id: "plan-business",
    plan_name: "Business",
    status: "RENEWAL_DUE",
    monthly_amount: 7500,
    currency: "INR",
    started_at: "2024-01-12T00:00:00Z",
    current_period_start: "2024-02-12T00:00:00Z",
    current_period_end: "2024-03-12T00:00:00Z",
    next_renewal_at: "2024-03-12T00:00:00Z",
    created_at: "2024-01-12T00:00:00Z",
    updated_at: "2024-02-12T00:00:00Z"
  }
]

export const INITIAL_PAYMENTS: SubscriptionPayment[] = [
  {
    id: "pay-101",
    subscription_id: "sub-002",
    restaurant_id: "rest-002",
    restaurant_name: "The Urban Oven Artisan Pizzeria",
    plan_name: "Enterprise",
    amount: 12000,
    currency: "INR",
    provider: "RAZORPAY",
    provider_payment_id: "pay_N9k8xLq1029",
    provider_order_id: "order_N9k7pZm4410",
    status: "SUCCESS",
    paid_at: "2024-02-20T10:14:22Z",
    created_at: "2024-02-20T10:14:00Z",
    updated_at: "2024-02-20T10:14:22Z"
  },
  {
    id: "pay-102",
    subscription_id: "sub-001",
    restaurant_id: "rest-001",
    restaurant_name: "Spice Symphony Bistro",
    plan_name: "Business",
    amount: 7500,
    currency: "INR",
    provider: "RAZORPAY",
    provider_payment_id: "pay_M8j7wKp0019",
    provider_order_id: "order_M8j6oYl3309",
    status: "SUCCESS",
    paid_at: "2024-02-15T09:22:15Z",
    created_at: "2024-02-15T09:22:00Z",
    updated_at: "2024-02-15T09:22:15Z"
  },
  {
    id: "pay-103",
    subscription_id: "sub-004",
    restaurant_id: "rest-005",
    restaurant_name: "Golden Wok Express",
    plan_name: "Starter",
    amount: 5000,
    currency: "INR",
    provider: "RAZORPAY",
    provider_order_id: "order_K6h4mWj1188",
    status: "FAILED",
    failure_reason: "Card expired or insufficient balance on recurring mandate",
    retry_count: 2,
    next_retry_at: "2024-03-11T09:00:00Z",
    created_at: "2024-03-05T00:05:00Z",
    updated_at: "2024-03-07T09:00:00Z"
  },
  {
    id: "pay-104",
    subscription_id: "sub-006",
    restaurant_id: "rest-001",
    restaurant_name: "Spice Symphony Bistro",
    plan_name: "Business",
    amount: 7500,
    currency: "INR",
    provider: "RAZORPAY",
    provider_payment_id: "pay_L7i6vNo9928",
    provider_order_id: "order_L7i5nTk2298",
    status: "REFUNDED",
    paid_at: "2024-01-15T10:00:00Z",
    refund_amount: 7500,
    refund_reason: "Charged twice due to gateway retry race condition. Refund processed.",
    refunded_at: "2024-01-16T14:20:00Z",
    created_at: "2024-01-15T10:00:00Z",
    updated_at: "2024-01-16T14:20:00Z"
  }
]

export const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: "tkt-001",
    restaurant_id: "rest-001",
    restaurant_name: "Spice Symphony Bistro",
    created_by_name: "Vikram Malhotra",
    created_by_email: "vikram@spicesymphony.in",
    assigned_to: "usr-02",
    assigned_admin_name: "Sarah Jenkins (Support)",
    subject: "KDS order audio chime not playing on Chrome kiosk",
    description: "Our kitchen display screen in the Cyber Hub branch doesn't make the notification sound when a new customer table order arrives. Screen updates fine visually.",
    category: "Technical Issue",
    priority: "HIGH",
    status: "IN_PROGRESS",
    created_at: "2024-03-09T10:15:00Z",
    updated_at: "2024-03-09T11:45:00Z",
    messages_count: 4
  },
  {
    id: "tkt-002",
    restaurant_id: "rest-002",
    restaurant_name: "The Urban Oven Artisan Pizzeria",
    created_by_name: "Pooja Sharma",
    created_by_email: "pooja@theurbanoven.com",
    assigned_to: "usr-01",
    assigned_admin_name: "Super Admin",
    subject: "Requesting custom domain configuration for our brand QR menu",
    description: "We are on the Enterprise plan and would like our digital menu URLs to resolve under menu.theurbanoven.com instead of the default subdomain.",
    category: "Feature Request",
    priority: "MEDIUM",
    status: "OPEN",
    created_at: "2024-03-09T14:20:00Z",
    updated_at: "2024-03-09T14:20:00Z",
    messages_count: 1
  },
  {
    id: "tkt-003",
    restaurant_id: "rest-005",
    restaurant_name: "Golden Wok Express",
    created_by_name: "Sunil Chettiar",
    created_by_email: "sunil@goldenwok.com",
    subject: "Subscription payment retry with new corporate debit card",
    description: "Our old card was blocked by the bank. We have added a new card and want to settle the outstanding subscription invoice to restore operational status.",
    category: "Payment Issue",
    priority: "URGENT",
    status: "OPEN",
    created_at: "2024-03-08T16:00:00Z",
    updated_at: "2024-03-08T16:00:00Z",
    messages_count: 1
  }
]

export const INITIAL_TICKET_MESSAGES: Record<string, SupportTicketMessage[]> = {
  "tkt-001": [
    {
      id: "msg-001",
      ticket_id: "tkt-001",
      sender_user_id: "owner-001",
      sender_name: "Vikram Malhotra",
      sender_role: "RESTAURANT_OWNER",
      message: "Our kitchen display screen in the Cyber Hub branch doesn't make the notification sound when a new customer table order arrives. Screen updates fine visually.",
      is_internal_note: false,
      created_at: "2024-03-09T10:15:00Z"
    },
    {
      id: "msg-002",
      ticket_id: "tkt-001",
      sender_user_id: "usr-02",
      sender_name: "Sarah Jenkins (Support)",
      sender_role: "PLATFORM_SUPPORT",
      message: "INTERNAL NOTE: Chrome autoplay policy often mutes audio context until user interacts with the page. Asked kitchen team to click screen once on boot.",
      is_internal_note: true,
      created_at: "2024-03-09T10:30:00Z"
    },
    {
      id: "msg-003",
      ticket_id: "tkt-001",
      sender_user_id: "usr-02",
      sender_name: "Sarah Jenkins (Support)",
      sender_role: "PLATFORM_SUPPORT",
      message: "Hi Vikram! Modern browsers like Chrome require an explicit user tap/click on the tab once after launching to authorize HTML5 audio playback. Could you check if clicking the 'Audio Unmute' banner at the top of the KDS solves this?",
      is_internal_note: false,
      created_at: "2024-03-09T10:35:00Z"
    },
    {
      id: "msg-004",
      ticket_id: "tkt-001",
      sender_user_id: "owner-001",
      sender_name: "Vikram Malhotra",
      sender_role: "RESTAURANT_OWNER",
      message: "Thanks Sarah, that fixed it! The staff was restarting the tablet without touching the banner.",
      is_internal_note: false,
      created_at: "2024-03-09T11:45:00Z"
    }
  ]
}

export const INITIAL_USERS: PlatformUser[] = [
  {
    id: "usr-01",
    name: "Alex Vance",
    email: "alex.admin@restaurant-saas.com",
    role: "Super Admin",
    status: "ACTIVE",
    mfa_enabled: true,
    last_login_at: "2024-03-10T08:30:00Z",
    created_at: "2023-11-01T00:00:00Z",
    updated_at: "2024-03-10T08:30:00Z",
    permissions: [
      "platform.dashboard.view",
      "platform.restaurants.view",
      "platform.restaurants.approve",
      "platform.restaurants.suspend",
      "platform.subscriptions.view",
      "platform.subscriptions.manage",
      "platform.payments.view",
      "platform.payments.refund",
      "platform.analytics.view",
      "platform.support.manage",
      "platform.users.manage",
      "platform.audit.view",
      "platform.settings.manage"
    ]
  },
  {
    id: "usr-02",
    name: "Sarah Jenkins",
    email: "sarah.support@restaurant-saas.com",
    role: "Platform Support",
    status: "ACTIVE",
    mfa_enabled: true,
    last_login_at: "2024-03-10T07:15:00Z",
    created_at: "2024-01-10T00:00:00Z",
    updated_at: "2024-03-10T07:15:00Z",
    permissions: [
      "platform.dashboard.view",
      "platform.restaurants.view",
      "platform.subscriptions.view",
      "platform.support.manage",
      "platform.audit.view"
    ]
  },
  {
    id: "usr-03",
    name: "David Chen",
    email: "david.finance@restaurant-saas.com",
    role: "Platform Finance",
    status: "ACTIVE",
    mfa_enabled: true,
    last_login_at: "2024-03-09T16:40:00Z",
    created_at: "2024-01-15T00:00:00Z",
    updated_at: "2024-03-09T16:40:00Z",
    permissions: [
      "platform.dashboard.view",
      "platform.subscriptions.view",
      "platform.payments.view",
      "platform.payments.refund",
      "platform.analytics.view",
      "platform.audit.view"
    ]
  }
]

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: "aud-001",
    actor_user_id: "usr-01",
    actor_name: "Alex Vance",
    actor_role: "Super Admin",
    restaurant_id: "rest-005",
    restaurant_name: "Golden Wok Express",
    action: "RESTAURANT_SUSPENDED",
    entity_type: "RESTAURANT",
    entity_id: "rest-005",
    previous_state: { operational_status: "ACTIVE" },
    new_state: { operational_status: "SUSPENDED" },
    reason: "Past-due subscription grace period expired after 14 days without payment.",
    ip_address: "103.21.244.12",
    created_at: "2024-03-01T08:00:00Z"
  },
  {
    id: "aud-002",
    actor_user_id: "usr-01",
    actor_name: "Alex Vance",
    actor_role: "Super Admin",
    restaurant_id: "rest-002",
    restaurant_name: "The Urban Oven Artisan Pizzeria",
    action: "RESTAURANT_APPROVED",
    entity_type: "RESTAURANT",
    entity_id: "rest-002",
    previous_state: { registration_status: "PENDING" },
    new_state: { registration_status: "APPROVED" },
    reason: "All verified FSSAI and commercial documents verified successfully.",
    ip_address: "103.21.244.12",
    created_at: "2024-01-20T11:30:00Z"
  },
  {
    id: "aud-003",
    actor_user_id: "usr-03",
    actor_name: "David Chen",
    actor_role: "Platform Finance",
    restaurant_id: "rest-001",
    restaurant_name: "Spice Symphony Bistro",
    action: "PAYMENT_REFUNDED",
    entity_type: "PAYMENT",
    entity_id: "pay-104",
    previous_state: { status: "SUCCESS" },
    new_state: { status: "REFUNDED", amount: 7500 },
    reason: "Duplicate charge refund requested by customer bank.",
    ip_address: "49.207.180.55",
    created_at: "2024-01-16T14:20:00Z"
  },
  {
    id: "aud-004",
    actor_user_id: "usr-01",
    actor_name: "Alex Vance",
    actor_role: "Super Admin",
    restaurant_id: "rest-007",
    restaurant_name: "Cafe Mocha Latte & Roastery",
    action: "RESTAURANT_REJECTED",
    entity_type: "RESTAURANT",
    entity_id: "rest-007",
    previous_state: { registration_status: "PENDING" },
    new_state: { registration_status: "REJECTED" },
    reason: "Invalid FSSAI documentation provided; address verification mismatch.",
    ip_address: "103.21.244.12",
    created_at: "2024-02-16T14:30:00Z"
  }
]

export const INITIAL_NOTIFICATIONS: PlatformNotification[] = [
  {
    id: "notif-001",
    title: "New Restaurant Awaiting Approval",
    message: "Tandoor & Twig Grill has registered and submitted FSSAI documents for review.",
    type: "REGISTRATION",
    is_read: false,
    link: "/super-admin/restaurants/pending",
    created_at: "2024-03-08T09:00:00Z"
  },
  {
    id: "notif-002",
    title: "Subscription Renewal Failed",
    message: "Renewal payment for Golden Wok Express (₹5,000) failed recurring mandate.",
    type: "PAYMENT_FAILED",
    is_read: false,
    link: "/super-admin/payments/failed",
    created_at: "2024-03-05T00:05:00Z"
  },
  {
    id: "notif-003",
    title: "Urgent Support Ticket",
    message: "Golden Wok Express submitted an urgent payment restoration request.",
    type: "TICKET_CREATED",
    is_read: false,
    link: "/super-admin/support/tkt-003",
    created_at: "2024-03-08T16:00:00Z"
  },
  {
    id: "notif-004",
    title: "Successful Subscription Payment",
    message: "The Urban Oven Artisan Pizzeria paid ₹12,000 for Enterprise plan.",
    type: "PAYMENT_SUCCESS",
    is_read: true,
    link: "/super-admin/payments/transactions",
    created_at: "2024-02-20T10:14:22Z"
  }
]

export const INITIAL_SETTINGS: PlatformSettings = {
  general: {
    platform_name: "KC and CO Control Center",
    logo_url: "/logo.svg",
    support_email: "support@restaurant-saas.com",
    support_phone: "+91 80 4000 9000",
    default_currency: "INR",
    default_timezone: "Asia/Kolkata",
    maintenance_mode: false
  },
  registration: {
    allow_registration: true,
    require_manual_approval: true,
    auto_assign_trial: true,
    default_trial_days: 14
  },
  subscription: {
    renewal_reminder_days: 7,
    retry_attempts: 3,
    grace_period_days: 7,
    auto_suspend_after_grace: true
  },
  notifications: {
    email_alerts: true,
    in_app_alerts: true,
    urgent_ticket_sms: false,
    payment_failure_alert: true
  },
  security: {
    session_timeout_minutes: 60,
    require_mfa_admins: true,
    max_login_attempts: 5,
    audit_retention_days: 365
  }
}
