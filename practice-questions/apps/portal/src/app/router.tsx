import { Routes, Route, Navigate } from 'react-router-dom';
import { usePortalAuth } from './providers/PortalAuthProvider';
import { PortalLayout } from './layouts/PortalLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { AcceptInvitePage } from '@/features/auth/pages/AcceptInvitePage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { DocumentsPage } from '@/features/documents/pages/DocumentsPage';
import { InvoicesPage } from '@/features/invoices/pages/InvoicesPage';
import { InvoiceDetailPage } from '@/features/invoices/pages/InvoiceDetailPage';
import { TasksPage } from '@/features/tasks/pages/TasksPage';
import { MessagesPage } from '@/features/messages/pages/MessagesPage';
import { Spinner } from '@canopy/ui';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = usePortalAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export const PortalRouter = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <PortalLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="invoices/:id" element={<InvoiceDetailPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="messages" element={<MessagesPage />} />
      </Route>
    </Routes>
  );
};
