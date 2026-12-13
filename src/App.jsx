import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import ModesPage from './pages/ModesPage';
import TrainingPage from './pages/TrainingPage';
import ResultsPage from './pages/ResultsPage';
import RegionsPage from './pages/RegionsPage';
import RegionPage from './pages/RegionPage';
import LocalMapPage from './pages/LocalMapPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import AboutPage from './pages/AboutPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="play" element={<ModesPage />} />
        <Route path="play/:mode" element={<TrainingPage />} />
        <Route path="results" element={<ResultsPage />} />
        <Route path="regions" element={<RegionsPage />} />
        <Route path="regions/:regionId" element={<RegionPage />} />
        <Route path="regions/:regionId/map" element={<LocalMapPage />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
