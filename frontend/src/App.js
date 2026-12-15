import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Show, SignIn, SignUp } from "@clerk/react";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { MeProvider, useMe } from "@/context/MeContext";
import AppShell, { Crest } from "@/components/AppShell";
import Landing from "@/pages/Landing";
import Onboarding from "@/pages/Onboarding";
import Hub from "@/pages/Hub";
import VedicLab from "@/pages/VedicLab";
import Ladder from "@/pages/Ladder";
import RdwMat from "@/pages/RdwMat";
import Seminar from "@/pages/Seminar";
import TeacherBoard from "@/pages/TeacherBoard";
import TeacherImport from "@/pages/TeacherImport";
import PrintView from "@/pages/PrintView";
import Library from "@/pages/Library";
import LessonPage from "@/pages/LessonPage";
import { Loading } from "@/components/ui-kit";

const AuthPage = ({ children }) => (
  <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-4 py-10">
    <Crest />
    {children}
  </div>
);

const TeacherOnly = ({ children }) => {
  const { me } = useMe();
  return me?.role === "teacher" ? children : <Navigate to="/hub" replace />;
};

function Gate() {
  const { me, error, refresh } = useMe();
  if (error) return <div className="p-10 text-center">Could not load your profile. <button className="underline" onClick={refresh}>Try again</button></div>;
  if (!me) return <Loading />;
  if (!me.role) return <Onboarding />;
  const home = me.role === "teacher" ? "/teacher" : "/hub";
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/hub" element={<Hub />} />
        <Route path="/library" element={<Library />} />
        <Route path="/lesson/:rid" element={<LessonPage />} />
        <Route path="/vedic" element={<VedicLab />} />
        <Route path="/ladder" element={<Ladder />} />
        <Route path="/rdw" element={<RdwMat />} />
        <Route path="/seminar" element={<Seminar />} />
        <Route path="/print" element={<PrintView />} />
        <Route path="/teacher" element={<TeacherOnly><TeacherBoard /></TeacherOnly>} />
        <Route path="/teacher/import" element={<TeacherOnly><TeacherImport /></TeacherOnly>} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  );
}

const Root = () => (
  <>
    <Show when="signed-out">
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="*" element={<Navigate to="/sign-in" replace />} />
      </Routes>
    </Show>
    <Show when="signed-in">
      <MeProvider><Gate /></MeProvider>
    </Show>
  </>
);

export default function App() {
  return (
    <BrowserRouter>
      <ClerkAuthProvider>
        <Routes>
          <Route path="/sign-in/*" element={<AuthPage><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></AuthPage>} />
          <Route path="/sign-up/*" element={<AuthPage><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></AuthPage>} />
          <Route path="/*" element={<Root />} />
        </Routes>
        <Toaster position="top-center" richColors />
      </ClerkAuthProvider>
    </BrowserRouter>
  );
}
