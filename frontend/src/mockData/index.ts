import { TicketResponse, AuthUserResponse, AdminUserResponse, TicketPriority } from '../types';

// ==========================================
// 1. Legacy Preview Users (Deprecated)
// Authenticated user identity is strictly provided by AuthContext.
// These models are retained only for isolated unit tests / stories.
// ==========================================

/** @deprecated Use useAuth().user instead */
export const mockCurrentUserEmployee: AuthUserResponse = {
  id: 102,
  name: "Sarah Jenkins",
  email: "sarah.jenkins@company.test",
  role: "Requester",
};

/** @deprecated Use useAuth().user instead */
export const mockCurrentUserAdmin: AuthUserResponse = {
  id: 1,
  name: "Durgesh Kanzariya",
  email: "admin@helpdesk.com",
  role: "Admin",
};

export const mockUsers: AdminUserResponse[] = [
  {
    id: 1,
    name: 'Durgesh Kanzariya',
    email: 'admin@helpdesk.com',
    role: 'Admin',
    isActive: true,
    activeAssignments: 2,
    openAssignedTicketsCount: 2,
  },
  {
    id: 88,
    name: 'Alex Rivera',
    email: 'alex.rivera@company.test',
    role: 'Assignee',
    isActive: true,
    activeAssignments: 2,
    openAssignedTicketsCount: 2,
  },
  {
    id: 102,
    name: 'Sarah Jenkins',
    email: 'sarah.jenkins@company.test',
    role: 'Assignee',
    isActive: true,
    activeAssignments: 2,
    openAssignedTicketsCount: 2,
  },
  {
    id: 105,
    name: 'Marcus Vance',
    email: 'marcus.v@company.test',
    role: 'Requester',
    isActive: false,
    activeAssignments: 0,
    openAssignedTicketsCount: 0,
  },
];

// ==========================================
// 2. Centralized Mock Service Catalog
// ==========================================

export interface MockSubCategory {
  id: number;
  categoryId: number;
  name: string;
  defaultPriority: TicketPriority;
  isActive: boolean;
}

export interface MockCategory {
  id: number;
  name: string;
  isActive: boolean;
  subcategories: MockSubCategory[];
}

export const mockCategories: MockCategory[] = [
  {
    id: 1,
    name: 'Hardware & Equipment',
    isActive: true,
    subcategories: [
      { id: 1, categoryId: 1, name: 'Laptops & Desktops', defaultPriority: 'High', isActive: true },
      { id: 2, categoryId: 1, name: 'Monitors & Displays', defaultPriority: 'Medium', isActive: true },
      { id: 3, categoryId: 1, name: 'Peripherals & Accessories', defaultPriority: 'Low', isActive: true },
    ],
  },
  {
    id: 2,
    name: 'Software & SaaS Tools',
    isActive: true,
    subcategories: [
      { id: 4, categoryId: 2, name: 'Operating System Issues', defaultPriority: 'High', isActive: true },
      { id: 5, categoryId: 2, name: 'Design & UX Tools', defaultPriority: 'Medium', isActive: true },
      { id: 6, categoryId: 2, name: 'Development Toolchains', defaultPriority: 'High', isActive: true },
    ],
  },
  {
    id: 3,
    name: 'Network & VPN',
    isActive: true,
    subcategories: [
      { id: 7, categoryId: 3, name: 'Remote Access (VPN)', defaultPriority: 'High', isActive: true },
      { id: 8, categoryId: 3, name: 'Office Wi-Fi Connectivity', defaultPriority: 'Medium', isActive: true },
    ],
  },
  {
    id: 4,
    name: 'Access Permissions & Accounts',
    isActive: true,
    subcategories: [
      { id: 9, categoryId: 4, name: 'Email & Calendar Access', defaultPriority: 'Medium', isActive: true },
      { id: 10, categoryId: 4, name: 'Cloud Infrastructure Access', defaultPriority: 'High', isActive: true },
    ],
  },
];

// ==========================================
// 3. Normalized Mock Tickets
// ==========================================

// Tickets submitted by current employee (Sarah Jenkins, ID: 102)
export const mockMyRequests: TicketResponse[] = [
  {
    id: 1042,
    title: "Dual monitor HDMI connection flickering on docking station",
    description: "My external monitor keeps turning off intermittently when connected via the Dell dock USB-C hub.",
    createdByUserId: 102,
    createdByName: "Sarah Jenkins",
    assignedUserId: 88,
    assignedUserName: "Alex Rivera",
    categoryId: 1,
    categoryName: "Hardware & Equipment",
    subCategoryId: 2,
    subCategoryName: "Monitors & Displays",
    status: "InProgress",
    priority: "High",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-26T09:30:00Z",
    updatedAtUtc: "2026-11-26T14:15:00Z",
    archivedAtUtc: null,
  },
  {
    id: 1038,
    title: "Need license access for Figma Enterprise workspace",
    description: "Requesting Figma editor seat license for Q4 product redesign requirements.",
    createdByUserId: 102,
    createdByName: "Sarah Jenkins",
    assignedUserId: 1,
    assignedUserName: "Durgesh Kanzariya",
    categoryId: 2,
    categoryName: "Software & SaaS Tools",
    subCategoryId: 5,
    subCategoryName: "Design & UX Tools",
    status: "Blocked",
    priority: "Medium",
    blockingReason: "WaitingForApproval",
    blockingNote: "Awaiting department head budget sign-off.",
    createdAtUtc: "2026-11-25T11:00:00Z",
    updatedAtUtc: "2026-11-25T16:00:00Z",
    archivedAtUtc: null,
  },
  {
    id: 1029,
    title: "VPN disconnecting every 20 minutes on home Wi-Fi",
    description: "GlobalProtect client terminates connection with error code 502 repeatedly.",
    createdByUserId: 102,
    createdByName: "Sarah Jenkins",
    assignedUserId: 88,
    assignedUserName: "Alex Rivera",
    categoryId: 3,
    categoryName: "Network & VPN",
    subCategoryId: 7,
    subCategoryName: "Remote Access (VPN)",
    status: "Resolved",
    priority: "High",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-22T08:15:00Z",
    updatedAtUtc: "2026-11-23T10:45:00Z",
    archivedAtUtc: null,
  },
  {
    id: 1015,
    title: "Request for wireless ergonomic vertical mouse",
    description: "Experiencing repetitive strain injury; requesting an ergonomic vertical mouse.",
    createdByUserId: 102,
    createdByName: "Sarah Jenkins",
    assignedUserId: null,
    assignedUserName: null,
    categoryId: 1,
    categoryName: "Hardware & Equipment",
    subCategoryId: 3,
    subCategoryName: "Peripherals & Accessories",
    status: "New",
    priority: "Low",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-27T08:00:00Z",
    updatedAtUtc: "2026-11-27T08:00:00Z",
    archivedAtUtc: null,
  },
];

// Tickets assigned to current employee (Sarah Jenkins, ID: 102)
export const mockAssignedToMeTickets: TicketResponse[] = [
  {
    id: 1047,
    title: "Need assistance setting up new engineering development environment",
    description: "New hire requires configuration of PostgreSQL local docker container, node toolchains, and VPN profiles.",
    createdByUserId: 45,
    createdByName: "Michael Chen",
    assignedUserId: 102,
    assignedUserName: "Sarah Jenkins",
    categoryId: 2,
    categoryName: "Software & SaaS Tools",
    subCategoryId: 6,
    subCategoryName: "Development Toolchains",
    status: "InProgress",
    priority: "High",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-27T08:30:00Z",
    updatedAtUtc: "2026-11-27T11:00:00Z",
    archivedAtUtc: null,
  },
  {
    id: 1040,
    title: "Standing desk motorized height adjustment unresponsive",
    description: "The digital height controller on workstation 3B displays error E08 and fails to elevate.",
    createdByUserId: 12,
    createdByName: "Emily Watson",
    assignedUserId: 102,
    assignedUserName: "Sarah Jenkins",
    categoryId: 1,
    categoryName: "Hardware & Equipment",
    subCategoryId: 3,
    subCategoryName: "Peripherals & Accessories",
    status: "New",
    priority: "Low",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-26T11:00:00Z",
    updatedAtUtc: "2026-11-26T11:00:00Z",
    archivedAtUtc: null,
  },
  {
    id: 1033,
    title: "Outlook calendar sync failure on corporate mobile device",
    description: "Exchange ActiveSync profile reports sync timeout after latest iOS update.",
    createdByUserId: 95,
    createdByName: "David Miller",
    assignedUserId: 102,
    assignedUserName: "Sarah Jenkins",
    categoryId: 4,
    categoryName: "Access Permissions & Accounts",
    subCategoryId: 9,
    subCategoryName: "Email & Calendar Access",
    status: "Resolved",
    priority: "Medium",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-24T14:20:00Z",
    updatedAtUtc: "2026-11-25T09:15:00Z",
    archivedAtUtc: null,
  },
];

// Organization-wide tickets (Admin View)
export const mockAdminTickets: TicketResponse[] = [
  {
    id: 1045,
    title: "Urgent: Production PostgreSQL read-replica latency spike",
    description: "Database replication lag exceeded 15 seconds during automated reporting batch.",
    createdByUserId: 45,
    createdByName: "Michael Chen",
    assignedUserId: 1,
    assignedUserName: "Durgesh Kanzariya",
    categoryId: 4,
    categoryName: "Access Permissions & Accounts",
    subCategoryId: 10,
    subCategoryName: "Cloud Infrastructure Access",
    status: "InProgress",
    priority: "Critical",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-27T10:00:00Z",
    updatedAtUtc: "2026-11-27T10:30:00Z",
    archivedAtUtc: null,
  },
  {
    id: 1044,
    title: "New Employee Onboarding - Developer Workstation Setup",
    description: "Setup MacBook Pro M3 with developer toolchains, Docker, and GitHub enterprise organization invitation.",
    createdByUserId: 12,
    createdByName: "Emily Watson",
    assignedUserId: 88,
    assignedUserName: "Alex Rivera",
    categoryId: 1,
    categoryName: "Hardware & Equipment",
    subCategoryId: 1,
    subCategoryName: "Laptops & Desktops",
    status: "New",
    priority: "High",
    blockingReason: null,
    blockingNote: null,
    createdAtUtc: "2026-11-27T09:10:00Z",
    updatedAtUtc: "2026-11-27T09:10:00Z",
    archivedAtUtc: null,
  },
  ...mockAssignedToMeTickets,
  ...mockMyRequests,
];

// Unified Lookup Map for Ticket Detail Pages (finds any ticket by ID)
export const mockAllTicketsLookup: TicketResponse[] = [
  ...mockAdminTickets,
];

// Backward-compatible alias for existing imports
export const mockEmployeeTickets = mockMyRequests;

// ==========================================
// 4. Dashboard Metrics
// ==========================================

export const mockEmployeeDashboardStats = {
  totalRequests: 4,
  openRequests: 1,
  inProgress: 1,
  resolved: 1,
};

export const mockAdminDashboardStats = {
  totalTickets: mockAdminTickets.length,
  newTickets: mockAdminTickets.filter((t) => t.status === 'New').length,
  inProgressTickets: mockAdminTickets.filter((t) => t.status === 'InProgress').length,
  blockedTickets: mockAdminTickets.filter((t) => t.status === 'Blocked').length,
  resolvedTickets: mockAdminTickets.filter((t) => t.status === 'Resolved').length,
};

export const mockStatusDistribution = [
  {
    status: 'New',
    count: mockAdminDashboardStats.newTickets,
    percentage: Math.round((mockAdminDashboardStats.newTickets / mockAdminTickets.length) * 100),
    color: 'bg-blue-500',
  },
  {
    status: 'In Progress',
    count: mockAdminDashboardStats.inProgressTickets,
    percentage: Math.round((mockAdminDashboardStats.inProgressTickets / mockAdminTickets.length) * 100),
    color: 'bg-amber-500',
  },
  {
    status: 'Blocked',
    count: mockAdminDashboardStats.blockedTickets,
    percentage: Math.round((mockAdminDashboardStats.blockedTickets / mockAdminTickets.length) * 100),
    color: 'bg-rose-500',
  },
  {
    status: 'Resolved',
    count: mockAdminDashboardStats.resolvedTickets,
    percentage: Math.round((mockAdminDashboardStats.resolvedTickets / mockAdminTickets.length) * 100),
    color: 'bg-emerald-500',
  },
];
