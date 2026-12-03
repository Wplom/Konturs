import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import HomePage from './pages/HomePage.jsx'
import ModesPage from './pages/ModesPage.jsx'
import TrainingPage from './pages/TrainingPage.jsx'
import RegionsPage from './pages/RegionsPage.jsx'
import RegionPage from './pages/RegionPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import ResultsPage from './pages/ResultsPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="results" element={<ResultsPage/>} />
        <Route path="about" element={<AboutPage/>} />
        <Route path="play" element={<ModesPage />} />
        <Route path="play/:mode" element={<TrainingPage />} />
        <Route path="regions" element={<RegionsPage />} />
        <Route path="regions/:regionId" element={<RegionPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}