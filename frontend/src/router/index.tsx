import { createBrowserRouter, Navigate } from 'react-router-dom';

// Layouts
import { RolePortalLayout } from '../components/layout/RolePortalLayout';
import { RequesterLayout } from '../components/layout/RequesterLayout';
import { AssigneeLayout } from '../components/layout/AssigneeLayout';
import { AdminLayout } from '../components/layout/AdminLayout';

// Auth Guards
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { PublicRoute } from '../components/auth/PublicRoute';

// Public & Auth Pages
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';

// Employee / Requester / Assignee Pages
import { EmployeeDashboardPage } from '../pages/employee/EmployeeDashboardPage';
import { AssigneeDashboardPage } from '../pages/employee/AssigneeDashboardPage';
import { MyRequestsPage } from '../pages/employee/MyRequestsPage';
import { CreateTicketPage } from '../pages/employee/CreateTicketPage';
import { AssistantPage } from '../pages/employee/AssistantPage';
import { AssignedTicketsPage } from '../pages/employee/AssignedTicketsPage';
import { TicketDetailPage } from '../pages/shared/TicketDetailPage';
import { ProfilePage } from '../pages/shared/ProfilePage';

// Admin Pages
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminAnalyticsPage } from '../pages/admin/AdminAnalyticsPage';
import { AllTicketsPage } from '../pages/admin/AllTicketsPage';
import { ArchivedTicketsPage } from '../pages/admin/ArchivedTicketsPage';
import { CategoriesCatalogPage } from '../pages/admin/CategoriesCatalogPage';
import { UserManagementPage } from '../pages/admin/UserManagementPage';

// Error Pages & Boundaries
import { ForbiddenPage } from '../pages/errors/ForbiddenPage';
import { NotFoundPage } from '../pages/errors/NotFoundPage';
import { RouteErrorBoundary } from '../components/common/RouteErrorBoundary';

export const router = createBrowserRouter([
  // Root Redirect: PublicRoute directs authenticated users to their dashboard,
  // and unauthenticated users to /login
  {
    path: '/',
    element: (
      <PublicRoute>
        <Navigate to="/login" replace />
      </PublicRoute>
    ),
  },

  // Public Authentication Routes
  {
    path: '/login',
    element: (
      <PublicRoute>
        <LoginPage />
      </PublicRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <PublicRoute>
        <RegisterPage />
      </PublicRoute>
    ),
  },
  {
    path: '/forgot-password',
    element: (
      <PublicRoute>
        <ForgotPasswordPage />
      </PublicRoute>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <PublicRoute>
        <ResetPasswordPage />
      </PublicRoute>
    ),
  },

  // Requester Portal (Protected: Requester Only)
  {
    element: (
      <ProtectedRoute allowedRoles={['Requester']}>
        <RequesterLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/requester',
        element: <EmployeeDashboardPage />,
      },
      {
        path: '/dashboard',
        element: <Navigate to="/requester" replace />,
      },
    ],
  },

  // Assignee Portal (Protected: Assignee Only)
  {
    element: (
      <ProtectedRoute allowedRoles={['Assignee']}>
        <AssigneeLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/assignee',
        element: <AssigneeDashboardPage />,
      },
      {
        path: '/assigned',
        element: <AssignedTicketsPage />,
      },
    ],
  },

  // Shared Ticket Request Routes (Protected: Requester or Assignee)
  {
    element: (
      <ProtectedRoute allowedRoles={['Requester', 'Assignee']}>
        <RolePortalLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/requests',
        element: <MyRequestsPage />,
      },
      {
        path: '/requests/new',
        element: <CreateTicketPage />,
      },
      {
        path: '/requests/:id',
        element: <TicketDetailPage portal="employee" />,
      },
      {
        path: '/assistant',
        element: <AssistantPage />,
      },
    ],
  },

  // Shared Account Profile Route (Protected: All Authenticated Roles)
  {
    element: (
      <ProtectedRoute allowedRoles={['Requester', 'Assignee', 'Admin']}>
        <RolePortalLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/profile',
        element: <ProfilePage />,
      },
    ],
  },

  // Admin Console (Protected: Admin Only)
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedRoles={['Admin']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        index: true,
        element: <AdminDashboardPage />,
      },
      {
        path: 'analytics',
        element: <AdminAnalyticsPage />,
      },
      {
        path: 'tickets',
        element: <AllTicketsPage />,
      },
      {
        path: 'tickets/:id',
        element: <TicketDetailPage portal="admin" />,
      },
      {
        path: 'tickets/archived',
        element: <ArchivedTicketsPage />,
      },
      {
        path: 'catalog',
        element: <CategoriesCatalogPage />,
      },
      {
        path: 'users',
        element: <UserManagementPage />,
      },
    ],
  },

  // Error Pages
  {
    path: '/403',
    element: <ForbiddenPage />,
  },
  {
    path: '/404',
    element: <NotFoundPage />,
  },
  {
    path: '*',
    element: <Navigate to="/404" replace />,
  },
]);
