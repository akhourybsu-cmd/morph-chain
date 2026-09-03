import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ThemeProvider } from "@/components/ThemeProvider";
import GameSelector from "./pages/GameSelector";
import { useVersionCheck } from "./hooks/useVersionCheck";
import { SnowfallOverlay } from "./components/seasonal/SnowfallOverlay";
import { PageTransition } from "./components/PageTransition";

const queryClient = new QueryClient();

const Index = lazy(() => import("./pages/Index"));
const ChainArchive = lazy(() => import("./pages/ChainArchive"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Login = lazy(() => import("./pages/Login"));
const SignUp = lazy(() => import("./pages/SignUp"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const MorphRush = lazy(() => import("./pages/MorphRush"));
const GridArchive = lazy(() => import("./pages/GridArchive"));
const MorphGrid = lazy(() => import("./pages/MorphGrid"));
const MorphAlibi = lazy(() => import("./pages/MorphAlibi"));
const Measured = lazy(() => import("./pages/Measured"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const PuzzleCenter = lazy(() => import("./pages/admin/PuzzleCenter"));
const PuzzleVault = lazy(() => import("./pages/admin/PuzzleVault"));
const PuzzleValidator = lazy(() => import("./pages/admin/PuzzleValidator"));
const Dictionary = lazy(() => import("./pages/admin/Dictionary"));
const WordFeedback = lazy(() => import("./pages/admin/WordFeedback"));
const PlayerSessions = lazy(() => import("./pages/admin/PlayerSessions"));
const Analytics = lazy(() => import("./pages/admin/Analytics"));
const MorphArchive = lazy(() => import("./pages/admin/MorphArchive"));
const MeasuredIntake = lazy(() => import("./pages/admin/MeasuredIntake"));
const MeasuredFactBank = lazy(() => import("./pages/admin/MeasuredFactBank"));
const MeasuredPuzzles = lazy(() => import("./pages/admin/MeasuredPuzzles"));
const MeasuredReview = lazy(() => import("./pages/admin/MeasuredReview"));
const MeasuredBatchReview = lazy(() => import("./pages/admin/MeasuredBatchReview"));
const Rules = lazy(() => import("./pages/Rules"));
const Kids = lazy(() => import("./pages/Kids"));
const Press = lazy(() => import("./pages/Press"));
const Privacy = lazy(() => import("./pages/Privacy"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const MorphCode = lazy(() => import("./pages/MorphCode"));
const MorphClash = lazy(() => import("./pages/MorphClash"));
const WhatsNew = lazy(() => import("./pages/WhatsNew"));

const RouteFallback = () => (
  <div className="min-h-svh flex items-center justify-center bg-background text-muted-foreground">
    Loading game…
  </div>
);

const App = () => {
  useVersionCheck();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="morph-ui-theme">
        <TooltipProvider>
          <SnowfallOverlay />
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
              <Route path="/" element={<GameSelector />} />
              <Route path="/chain" element={<PageTransition><Index /></PageTransition>} />
              <Route path="/chain/archive" element={<PageTransition><ChainArchive /></PageTransition>} />
              <Route path="/grid" element={<PageTransition><MorphGrid /></PageTransition>} />
              <Route path="/grid/archive" element={<PageTransition><GridArchive /></PageTransition>} />
              <Route path="/rush" element={<PageTransition><MorphRush /></PageTransition>} />
              <Route path="/alibi" element={<PageTransition><MorphAlibi /></PageTransition>} />
              <Route path="/measured" element={<PageTransition><Measured /></PageTransition>} />
              <Route path="/morphcode" element={<PageTransition><MorphCode /></PageTransition>} />
              <Route path="/clash" element={<PageTransition><MorphClash /></PageTransition>} />
              <Route path="/rules" element={<Rules />} />
              <Route path="/kids" element={<Kids />} />
              <Route path="/press" element={<Press />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/whats-new" element={<WhatsNew />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="puzzles" element={<PuzzleCenter />} />
                <Route path="vault" element={<PuzzleVault />} />
                <Route path="validator" element={<PuzzleValidator />} />
                <Route path="dictionary" element={<Dictionary />} />
                <Route path="feedback" element={<WordFeedback />} />
                <Route path="sessions" element={<PlayerSessions />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="archive" element={<MorphArchive />} />
                <Route path="measured-intake" element={<MeasuredIntake />} />
                <Route path="measured-facts" element={<MeasuredFactBank />} />
                <Route path="measured-puzzles" element={<MeasuredPuzzles />} />
                <Route path="measured-review" element={<MeasuredReview />} />
                <Route path="measured-batch" element={<MeasuredBatchReview />} />
              </Route>
              <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
