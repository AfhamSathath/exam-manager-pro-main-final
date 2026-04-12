// frontend/src/App.tsx
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import VerifyOTP from "./pages/VerifyOTP";
import Dashboard from "./pages/Dashboard";
import CreatePaper from "./pages/CreatePaper";
import MyPapers from "./pages/MyPapers";
import PaperDetail from "./pages/PaperDetail";
import PendingReview from "./pages/PendingReview";
import UnderSupervision from "./pages/UnderSupervision";
import Notifications from "./pages/Notifications";
import ReviewPaper from "./pages/ReviewPaper";
import ModeratedPapers from "./pages/ModeratedPapers";
import PendingApproval from "./pages/PendingApproval";
import ApprovePaper from "./pages/ApprovePaper";
import ApprovedPapers from "./pages/ApprovedPapers";
import Repository from "./pages/Repository";
import ForgotPassword from "./pages/ForgotPassword";
 import ResetPassword from "./pages/ResetPassword";
import RoleSelection from "./pages/RoleSelection";
import NotFound from "./pages/NotFound";
import { useLocation } from "react-router-dom";

const queryClient = new QueryClient();

/**
 * ProtectedRoute waits for auth to restore before rendering
 */
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (user === undefined) return <div>Loading...</div>; // optional spinner

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (user && user.roles.length > 1 && !user.currentRole && location.pathname !== "/role-selection") {
    return <Navigate to="/role-selection" replace />;
  }

  return <>{children}</>;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/verify-otp" element={<VerifyOTP />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/role-selection" element={<ProtectedRoute><RoleSelection /></ProtectedRoute>} />

    <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
    <Route path="/dashboard/create-paper" element={<ProtectedRoute><CreatePaper /></ProtectedRoute>} />
    <Route path="/dashboard/papers" element={<ProtectedRoute><MyPapers /></ProtectedRoute>} />
    <Route path="/dashboard/papers/:id" element={<ProtectedRoute><PaperDetail /></ProtectedRoute>} />
    <Route path="/dashboard/review" element={<ProtectedRoute><PendingReview /></ProtectedRoute>} />
    <Route path="/dashboard/under-supervision" element={<ProtectedRoute><UnderSupervision /></ProtectedRoute>} />
    <Route path="/dashboard/review/:id" element={<ProtectedRoute><ReviewPaper /></ProtectedRoute>} />
    <Route path="/dashboard/moderated" element={<ProtectedRoute><ModeratedPapers /></ProtectedRoute>} />
    <Route path="/dashboard/approval" element={<ProtectedRoute><PendingApproval /></ProtectedRoute>} />
    <Route path="/dashboard/approval/:id" element={<ProtectedRoute><ApprovePaper /></ProtectedRoute>} />
    <Route path="/dashboard/approved" element={<ProtectedRoute><ApprovedPapers /></ProtectedRoute>} />
    <Route path="/dashboard/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
    <Route path="/dashboard/repository" element={<ProtectedRoute><Repository /></ProtectedRoute>} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <TooltipProvider>
            <div className="min-h-screen bg-background font-sans antialiased">
              <AppRoutes />
              <Toaster />
              <Sonner />
            </div>
          </TooltipProvider>
        </Router>
      </AuthProvider>
  </QueryClientProvider>
);

export default App;
