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

// Analitika ucitava biblioteku za grafike tek kad se otvori
const Analytics = lazy(() => import("./pages/Analytics.jsx"));

function App() {
  return (
    <div className="min-h-screen bg-[#20242B] text-slate-100">
      <Navbar />
      <Routes>
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<Login />} />
        <Route
          path="/daily-report/:idNaloga"
          element={<DailyReportPreview />}
        />
        {/* uklonjene stranice: stari linkovi vode na Analitiku */}
        <Route path="/daybefore-report" element={<Navigate to="/all-reports" replace />} />
        <Route path="/daily-reports" element={<DailyReports />} />
        <Route path="/weekly-reports" element={<Navigate to="/all-reports" replace />} />
        <Route path="/report-details" element={<ReportDetails />} />
        <Route
          path="/all-reports"
          element={
            <ProtectedRoute>
              <Suspense
                fallback={<div className="px-4 pt-20 text-sm text-white/60">Učitavam…</div>}
              >
                <Analytics />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route path="/clearing-snapshots" element={<CleaningSnapshotsForm />} />
      </Routes>
      <BottomNav />
    </div>
  );
}

export default App;
