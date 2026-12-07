import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api } from "../api/client.js";
import { useAuth } from "./AuthContext.jsx";

const DashboardContext = createContext(null);

export function DashboardProvider({ children }) {
  const { logout } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [province, setProvince] = useState("All provinces");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await api.get("/dashboard");
      setDashboard(payload.dashboard);
    } catch (err) {
      if (err.status === 401) {
        await logout();
        return;
      }
      setError(err.message || "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    load();
  }, [load]);

  const provinces = useMemo(
    () =>
      dashboard
        ? [...dashboard.provinces.map((row) => row.Province)].sort()
        : [],
    [dashboard]
  );

  const rows = useMemo(() => {
    if (!dashboard) return [];
    if (province === "All provinces") return dashboard.districts;
    return dashboard.districts.filter((row) => row.Province === province);
  }, [dashboard, province]);

  const provinceRows = useMemo(() => {
    if (!dashboard) return [];
    if (province === "All provinces") return dashboard.provinces;
    return dashboard.provinces.filter((row) => row.Province === province);
  }, [dashboard, province]);

  const value = useMemo(
    () => ({
      dashboard,
      rows,
      provinces,
      provinceRows,
      province,
      setProvince,
      loading,
      error,
      reload: load,
    }),
    [dashboard, rows, provinces, provinceRows, province, loading, error, load]
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error("useDashboard must be used inside DashboardProvider");
  return context;
}
