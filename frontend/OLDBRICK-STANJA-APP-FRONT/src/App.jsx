import { lazy, Suspense } from "react";
import "./App.css";
import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Navbar from "./components/Navbar.jsx";
import BottomNav from "./components/BottomNav.jsx";
import DailyReportPreview from "./components/DailyReportPreview.jsx";
import DailyReports from "./pages/DailyReports.jsx";
import ReportDetails from "./components/ReportDetails.jsx";
import CleaningSnapshotsForm from "./components/ClearingSnapshots.jsx";
import KonobarHome from "./pages/konobar/KonobarHome.jsx";
import KonobarScan from "./pages/konobar/KonobarScan.jsx";
import { ADMIN, USER } from "./utils/roles";

// Analitika ucitava biblioteku za grafike tek kad se otvori
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
// Ocitavanja konobara (task 037)
const Readings = lazy(() => import("./pages/Readings.jsx"));

// Admin stranice: konobar (USER) se vraca na /konobar (task 031)
function AdminOnly({ children }) {
  return <ProtectedRoute roles={[ADMIN]}>{children}</ProtectedRoute>;
}

function App() {
  return (
    <div className="min-h-screen bg-[#20242B] text-slate-100">
      <Navbar />
      <Routes>
        <Route
          path="/"
          element={
            <AdminOnly>
              <Home />
            </AdminOnly>
          }
        />
        <Route path="/login" element={<Login />} />
        <Route
          path="/daily-report/:idNaloga"
          element={
            <AdminOnly>
              <DailyReportPreview />
            </AdminOnly>
          }
        />
        {/* uklonjene stranice: stari linkovi vode na Analitiku */}
        <Route path="/daybefore-report" element={<Navigate to="/all-reports" replace />} />
        <Route
          path="/daily-reports"
          element={
            <AdminOnly>
              <DailyReports />
            </AdminOnly>
          }
        />
        <Route path="/weekly-reports" element={<Navigate to="/all-reports" replace />} />
        <Route
          path="/report-details"
          element={
            <AdminOnly>
              <ReportDetails />
            </AdminOnly>
          }
        />
        <Route
          path="/all-reports"
          element={
            <AdminOnly>
              <Suspense
                fallback={<div className="px-4 pt-20 text-sm text-white/60">Učitavam…</div>}
              >
                <Analytics />
              </Suspense>
            </AdminOnly>
          }
        />
        <Route
          path="/ocitavanja"
          element={
            <AdminOnly>
              <Suspense fallback={<div className="px-4 pt-20 text-sm text-white/60">Učitavam…</div>}>
                <Readings />
              </Suspense>
            </AdminOnly>
          }
        />
        <Route
          path="/clearing-snapshots"
          element={
            <AdminOnly>
              <CleaningSnapshotsForm />
            </AdminOnly>
          }
        />

        {/* Konobar (USER); admin moze da pogleda radi provere */}
        <Route
          path="/konobar"
          element={
            <ProtectedRoute roles={[USER, ADMIN]}>
              <KonobarHome />
            </ProtectedRoute>
          }
        />
        {/* Probni skener (task 032) */}
        <Route
          path="/konobar/skener"
          element={
            <ProtectedRoute roles={[USER, ADMIN]}>
              <KonobarScan />
            </ProtectedRoute>
          }
        />
      </Routes>
      <BottomNav />
    </div>
  );
}

export default App;
