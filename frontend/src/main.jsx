import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/clerk-react";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.jsx";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const rootEl = document.getElementById("root");

if (!PUBLISHABLE_KEY) {
  createRoot(rootEl).render(
    <div className="min-h-screen bg-base-300 text-base-content flex items-center justify-center p-6">
      <div className="card bg-base-100 border-2 border-error/40 shadow-xl max-w-md w-full">
        <div className="card-body space-y-2">
          <h1 className="text-base font-bold text-error">Configuration Required</h1>
          <p className="text-sm text-base-content/75">
            Missing <code className="font-mono text-base-content">VITE_CLERK_PUBLISHABLE_KEY</code>.
            Copy <code className="font-mono text-base-content">frontend/.env.example</code> to{" "}
            <code className="font-mono text-base-content">frontend/.env</code> and restart the dev
            server.
          </p>
        </div>
      </div>
    </div>
  );
} else {
  createRoot(rootEl).render(
    <StrictMode>
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
            <App />
          </ClerkProvider>
        </QueryClientProvider>
      </BrowserRouter>
    </StrictMode>
  );
}
