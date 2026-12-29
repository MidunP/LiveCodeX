import { lazy, Suspense, useEffect } from "react";
import { useAuth, useUser } from "@clerk/clerk-react";
import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "react-hot-toast";
import { Loader2Icon } from "lucide-react";

import HomePage from "./pages/HomePage";
import ErrorBoundary from "./components/common/ErrorBoundary";
import axiosInstance from "./lib/axios";

// Route-level code splitting keeps heavy Monaco & Stream SDKs out of the initial landing bundle
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const ProblemsPage = lazy(() => import("./pages/ProblemsPage"));
const ProblemPage = lazy(() => import("./pages/ProblemPage"));
const SessionPage = lazy(() => import("./pages/SessionPage"));
const SessionSummaryPage = lazy(() => import("./pages/SessionSummaryPage"));

function PageLoader({ message = "Loading workspace..." }) {
  return (
    <div className="min-h-screen bg-base-200 text-base-content flex items-center justify-center gap-2.5 text-sm">
      <Loader2Icon className="size-5 animate-spin text-primary" />
      <span>{message}</span>
    </div>
  );
}

function ProtectedRoute({ isLoaded, isSignedIn, children }) {
  if (!isLoaded) return <PageLoader message="Verifying authentication..." />;
  return isSignedIn ? children : <Navigate to="/" replace />;
}

function App() {
  const { isSignedIn, isLoaded } = useUser();
  const { getToken } = useAuth();

  // Attach verified Clerk JWT to every Axios request (works for local & cross-origin Vercel -> Render)
  useEffect(() => {
    const interceptorId = axiosInstance.interceptors.request.use(async (config) => {
      try {
        const token = await getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch (err) {
        console.error("Failed to retrieve Clerk session token:", err);
      }
      return config;
    });

    return () => {
      axiosInstance.interceptors.request.eject(interceptorId);
    };
  }, [getToken]);

  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route
            path="/"
            element={isLoaded && isSignedIn ? <Navigate to="/dashboard" replace /> : <HomePage />}
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute isLoaded={isLoaded} isSignedIn={isSignedIn}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/problems"
            element={
              <ProtectedRoute isLoaded={isLoaded} isSignedIn={isSignedIn}>
                <ProblemsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/problem/:id"
            element={
              <ProtectedRoute isLoaded={isLoaded} isSignedIn={isSignedIn}>
                <ProblemPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/session/:id"
            element={
              <ProtectedRoute isLoaded={isLoaded} isSignedIn={isSignedIn}>
                <SessionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/session/:id/summary"
            element={
              <ProtectedRoute isLoaded={isLoaded} isSignedIn={isSignedIn}>
                <SessionSummaryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={<Navigate to={isLoaded && isSignedIn ? "/dashboard" : "/"} replace />}
          />
        </Routes>
      </Suspense>

      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: "var(--color-base-100)",
            color: "var(--color-base-content)",
            border: "1px solid var(--color-base-300)",
            fontSize: "13px",
          },
        }}
      />
    </ErrorBoundary>
  );
}

export default App;
