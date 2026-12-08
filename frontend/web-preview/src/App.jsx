import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import SimulationPage from './pages/SimulationPage';
import ObservabilityPage from './pages/ObservabilityPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SimulationPage />} />
      <Route path="/chat" element={<SimulationPage />} />
      <Route path="/admin/observability" element={<ObservabilityPage />} />
      <Route path="/observability" element={<ObservabilityPage />} />
      <Route path="/admin" element={<ObservabilityPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}