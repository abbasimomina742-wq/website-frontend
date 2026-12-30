import './App.css';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import StartedScreen from './component/StartedScreen';
import LoginScreen from './component/LoginScreen';
import SignUpScreen from './component/SignUpScreen';
import AddPatientPage from './component/AddPatientPage';
import HomeScreen from './component/HomeScreen';
import PatientsListScreen from './component/PatientsListScreen';
import PatientHubScreen from './component/PatientHubScreen';
import PersonalPhotosScreen from './component/PersonalPhotosScreen';
import QuizPoolScreen from './component/QuizPoolScreen';
import DefinedQuizBuilderScreen from './component/DefinedQuizBuilderScreen';
import SettingsScreen from './component/SettingsScreen';
import PatientLibraryScreen from './component/PatientLibraryScreen';
import VideoMemory from './component/VideoMemory';
import AITraining from './component/AITraining';
import PatientDashboard from './component/PatientDashboard';
import PatientWellnessIntro from './component/PatientWellnessIntro';
import PatientSessionCheckIn from './component/PatientSessionCheckIn';
import TestMemory from './component/TestMemory';
import PatientTraining from './component/PatientTraining';
import PatientQuiz from './component/PatientQuiz';
import LibraryCatalog from './component/LibraryCatalog';
import AdminConsole from './component/AdminConsole';
import ComfortSafetyFlagsScreen from './component/ComfortSafetyFlagsScreen';
import PatientSharingScreen from './component/PatientSharingScreen';
import ContributeMemoryScreen from './component/ContributeMemoryScreen';
import quizmodel  from './component/quizmodel';

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<quizscreen/>}/>
          <Route path="/" element={<StartedScreen />} />
          <Route path="/contribute" element={<ContributeMemoryScreen />} />
          <Route path="/login" element={<LoginScreen />} />
          <Route path="/signup" element={<SignUpScreen />} />

          <Route path="/home" element={<HomeScreen />} />
          <Route path="/patients" element={<PatientsListScreen />} />
          <Route path="/patient-sharing" element={<PatientSharingScreen />} />
          <Route path="/patient/:patientId/hub" element={<PatientHubScreen />} />
          <Route path="/patient/:patientId/photos" element={<PersonalPhotosScreen />} />
          <Route path="/patient/:patientId/quiz-pool" element={<QuizPoolScreen />} />
          <Route path="/patient/:patientId/ten-question-quiz" element={<DefinedQuizBuilderScreen />} />
          <Route path="/add-patient" element={<AddPatientPage />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/patient-library" element={<PatientLibraryScreen />} />
          <Route path="/ai-training" element={<AITraining />} />

          <Route path="/patient-wellness-intro" element={<PatientWellnessIntro />} />
          <Route path="/patient-check-in" element={<PatientSessionCheckIn />} />
          <Route path="/patient-dashboard" element={<PatientDashboard />} />
          <Route path="/test-memory" element={<TestMemory />} />
          <Route path="/video-memory" element={<VideoMemory />} />
          <Route path="/patient-training" element={<PatientTraining />} />
          <Route path="/patient-quiz" element={<PatientQuiz />} />
          <Route path="/library-catalog" element={<LibraryCatalog />} />
          <Route path="/library-catalog/:topicSlug" element={<LibraryCatalog />} />
          <Route path="/admin" element={<AdminConsole />} />
          <Route path="/comfort-safety-flags" element={<ComfortSafetyFlagsScreen />} />

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
