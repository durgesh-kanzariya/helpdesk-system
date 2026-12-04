import { createBrowserRouter, Navigate } from 'react-router-dom';

// Layouts
import { EmployeeLayout } from '../components/layout/EmployeeLayout';
import { AdminLayout } from '../components/layout/AdminLayout';

// Auth Guards
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { PublicRoute } from '../components/auth/PublicRoute';

// Public & Auth Pages
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';

// Employee Pages
import { EmployeeDashboardPage } from '../pages/employee/EmployeeDashboardPage';
import { MyRequestsPage } from '../pages/employee/MyRequestsPage';
import { CreateTicketPage } from '../pages/employee/CreateTicketPage';
import { AssignedTicketsPage } from '../pages/employee/AssignedTicketsPage';
import { TicketDetailPage } from '../pages/employee/TicketDetailPage';

// Admin Pages
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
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

  // Employee Portal (Protected: Employee Only)
  {
    element: (
      <ProtectedRoute allowedRoles={['Employee']}>
        <EmployeeLayout />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/dashboard',
        element: <EmployeeDashboardPage />,
      },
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
        path: '/assigned',
        element: <AssignedTicketsPage />,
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
