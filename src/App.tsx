import { HashRouter, Route, Routes } from 'react-router'
import { Layout } from './ui/Layout'
import { useTheme } from './lib/theme'
import { TodayPage } from './features/today/TodayPage'
import { AthletePage } from './features/coach/AthletePage'
import { AthletePlanPage } from './features/coach/AthletePlanPage'
import { AthletesPage } from './features/coach/AthletesPage'
import { JoinPage } from './features/coach/JoinPage'
import { ActivatePage } from './features/venta/ActivatePage'
import { CancelPage } from './features/venta/CancelPage'
import { PanelPage } from './features/venta/PanelPage'
import { TermsPage } from './features/venta/TermsPage'
import { VENTA } from './venta/config'
import { NotFound } from './features/NotFound'
import { SettingsPage } from './features/settings/SettingsPage'
import { SessionPage } from './features/session/SessionPage'
import { ExercisePage } from './features/session/ExercisePage'
import { SummaryPage } from './features/session/SummaryPage'
import { HistoryPage } from './features/history/HistoryPage'
import { ExerciseHistoryPage } from './features/history/ExerciseHistoryPage'
import { VolumePage } from './features/volume/VolumePage'
import { ExtraSessionPage } from './features/extra/ExtraSessionPage'
import { PlanPage } from './features/plan/PlanPage'
import { WeeklyReviewPage } from './features/progress/WeeklyReviewPage'
import { ProgressPage } from './features/progress/ProgressPage'
import { AddDayPage } from './features/plan/AddDayPage'
import { SplitPage } from './features/plan/SplitPage'
import { PlanBuilderPage } from './features/plan/PlanBuilderPage'
import { NextBlockPage } from './features/plan/NextBlockPage'
import { CalibrationPage } from './features/calibration/CalibrationPage'
import { PeriodSummaryPage } from './features/summary/PeriodSummaryPage'
import { ReviewPage } from './features/plan/ReviewPage'
import { ExercisesPage } from './features/exercises/ExercisesPage'
import { ExerciseEditPage } from './features/exercises/ExerciseEditPage'
import { DiagnosticPage } from './features/diagnostic/DiagnosticPage'
import { NewExercisePage } from './features/exercises/NewExercisePage'
import { MacrosPage } from './features/body/MacrosPage'
import { BodyweightPage } from './features/body/BodyweightPage'

export function App() {
  useTheme()
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<TodayPage />} />
          <Route path="sesion/:id" element={<SessionPage />} />
          <Route path="sesion/:id/resumen" element={<SummaryPage />} />
          <Route path="sesion/:id/:idx" element={<ExercisePage />} />
          <Route path="historial" element={<HistoryPage />} />
          <Route path="historial/ej/:exId" element={<ExerciseHistoryPage />} />
          <Route path="volumen" element={<VolumePage />} />
          <Route path="resumen" element={<PeriodSummaryPage />} />
          <Route path="calibracion" element={<CalibrationPage />} />
          <Route path="extra" element={<ExtraSessionPage />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="plan/revision" element={<ReviewPage />} />
          <Route path="semana" element={<WeeklyReviewPage />} />
          <Route path="progreso" element={<ProgressPage />} />
          <Route path="plan/armar" element={<PlanBuilderPage />} />
          <Route path="plan/armar/:splitId" element={<SplitPage />} />
          <Route path="plan/dia" element={<AddDayPage />} />
          <Route path="plan/siguiente" element={<NextBlockPage />} />
          <Route path="ejercicios" element={<ExercisesPage />} />
          <Route path="ejercicios/:exId" element={<ExerciseEditPage />} />
          <Route path="ejercicio-nuevo" element={<NewExercisePage />} />
          <Route path="peso" element={<BodyweightPage />} />
          <Route path="diagnostico" element={<DiagnosticPage />} />
          <Route path="ajustes" element={<SettingsPage />} />
          {VENTA ? (
            <>
              <Route path="activar" element={<ActivatePage />} />
              <Route path="activar/:code" element={<ActivatePage />} />
              <Route path="baja" element={<CancelPage key="baja" kind="baja" />} />
              <Route path="arrepentimiento" element={<CancelPage key="arrepentimiento" kind="arrepentimiento" />} />
              <Route path="condiciones" element={<TermsPage />} />
              <Route path="panel" element={<PanelPage />} />
            </>
          ) : (
            <>
              <Route path="comida" element={<MacrosPage />} />
              <Route path="unirme" element={<JoinPage />} />
              <Route path="unirme/:code" element={<JoinPage />} />
              <Route path="alumnos" element={<AthletesPage />} />
              <Route path="alumnos/:id" element={<AthletePage />} />
              <Route path="alumnos/:id/plan" element={<AthletePlanPage />} />
            </>
          )}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
