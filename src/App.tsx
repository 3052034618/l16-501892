import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import TraceList from "@/pages/TraceList";
import TraceDetail from "@/pages/TraceDetail";
import Topology from "@/pages/Topology";
import AlertConfig from "@/pages/AlertConfig";
import DataManagement from "@/pages/DataManagement";

export default function App() {
  return (
    <Router>
      <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/traces" element={<TraceList />} />
        <Route path="/traces/:traceId" element={<TraceDetail />} />
        <Route path="/topology" element={<Topology />} />
        <Route path="/alerts" element={<AlertConfig />} />
        <Route path="/data" element={<DataManagement />} />
      </Routes>
      </Layout>
    </Router>
  );
}
