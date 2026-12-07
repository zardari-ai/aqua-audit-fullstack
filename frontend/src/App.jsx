import { useAuth, AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { DashboardProvider } from "./context/DashboardContext.jsx";
import BootScreen from "./components/BootScreen.jsx";
import Layout from "./components/Layout.jsx";
import LoginPage from "./pages/LoginPage.jsx";

function Shell() {
  const { user, loading } = useAuth();

  if (loading) return <BootScreen label="Checking your session…" />;
  if (!user) return <LoginPage />;

  return (
    <DashboardProvider>
      <Layout />
    </DashboardProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </ToastProvider>
  );
}
