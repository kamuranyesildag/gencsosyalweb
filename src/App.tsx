import { ErrorBoundary } from "./components/ErrorBoundary";
import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from "react-router";
import { MotionConfig } from "motion/react";
import { AppLayout } from "./layouts/AppLayout";
import { Feed } from "./pages/Feed";
import { CreatePostPage } from "./pages/CreatePostPage";
import { Explore } from "./pages/Explore";
import { ScrollFeed } from "./pages/ScrollFeed";
import { Notifications } from "./pages/Notifications";
import { Messages } from "./pages/Messages";
import { MessageDetail } from "./pages/MessageDetail";
import { Bookmarks } from "./pages/Bookmarks";
import { Communities } from "./pages/Communities";
import { CommunityDetail } from "./pages/CommunityDetail";
import { Profile } from "./pages/Profile";
import { PostDetail } from "./pages/PostDetail";
import { ProjectDetail } from "./pages/ProjectDetail";
import { Projects } from "./pages/Projects";
import { HashtagDetail } from "./pages/HashtagDetail";
import { Settings } from "./pages/Settings";
import { Analytics } from "./pages/Analytics";
import { SupportDetail } from "./pages/SupportDetail";
import NotFound from "./pages/NotFound";
import { ServerErrorPage } from "./pages/ServerErrorPage";
import { Admin } from "./pages/Admin";
import { Onboarding } from "./pages/Onboarding";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPassword } from "./pages/ResetPassword";
import { VerifyEmail } from "./pages/VerifyEmail";
import { Landing } from "./pages/Landing";
import { Privacy } from "./pages/Privacy";
import { Terms } from "./pages/Terms";
import { KvkkDisclosure } from "./pages/KvkkDisclosure";
import { AccountSuspended } from "./pages/AccountSuspended";
import { HtmlSitemap } from "./pages/HtmlSitemap";
import YouthLeague from "./pages/YouthLeague";
import YouthLeagueMatch from "./pages/YouthLeagueMatch";
import YouthLeagueLeaderboard from "./pages/YouthLeagueLeaderboard";
import YouthLeagueArchive from "./pages/YouthLeagueArchive";
import { GencQuiz } from "./pages/GencQuiz";
import { QuizRoom } from "./pages/QuizRoom";
import Teknofest from "./pages/Teknofest";
import { Teams } from "./pages/Teams";
import { TeamDetail } from "./pages/TeamDetail";
import { Guides } from "./pages/Guides";
import { GuideDetail } from "./pages/GuideDetail";
import { AuthWrapper } from "./components/AuthWrapper";
import { useAuthStore } from "./context/useAuth";
import { BaseLayout } from "./layouts/BaseLayout";
import { AuthLayout } from "./layouts/AuthLayout";
import { GencAiStandaloneLayout, isGenAiSubdomain } from "./layouts/GencAiStandaloneLayout";
import { GencAiPage } from "./pages/GencAiPage";
import { InviteFriends } from "./pages/InviteFriends";
import { ToastContainer } from "./components/ui/Toast";
import { ConfirmDialogContainer } from "./components/ui/ConfirmDialog"; // for logged out
import { SplashScreen } from "./components/ui/SplashScreen";
import { BrandGLogoLoader } from "./components/ui/BrandGLogoAnimation";
import { RouteLoadingBar } from "./components/ui/RouteLoadingBar";
import { FeatureTourProvider } from "./components/feature-tour/FeatureTourProvider";
import { useFeedMusicPlayer } from "./context/useFeedMusicPlayer";

function RouteAudioStopper() {
  const { pathname } = useLocation();
  useEffect(() => {
    useFeedMusicPlayer.getState().stop();
  }, [pathname]);
  return null;
}

const HashtagLegacyRedirect = () => {
  const { name } = useParams<{ name: string }>();
  return <Navigate to={name ? `/hashtags/${encodeURIComponent(name)}` : "/explore"} replace />;
};

const AtHandleOrNotFound = () => {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/@([a-zA-Z0-9_]{2,40})$/);
  if (match) {
    return <Navigate to={`/profile/${encodeURIComponent(match[1])}`} replace />;
  }
  return <NotFound />;
};

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuthStore();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (
    user.role !== "admin" &&
    user.role !== "superadmin" &&
    user.role !== "ADMIN" &&
    user.role !== "SUPERADMIN"
  ) {
    return (
      <ServerErrorPage
        code={403}
        reason="Bu yönetim alanı yalnızca yetkili hesaplara açıktır."
      />
    );
  }
  return <>{children}</>;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return null;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const HomeEntry = () => {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return <BrandGLogoLoader fullPage />;
  if (!isAuthenticated) return <Landing />;
  return (
    <AppLayout>
      <Feed />
    </AppLayout>
  );
};

export default function App() {
  const aiSubdomain = isGenAiSubdomain();

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <RouteAudioStopper />
        <ErrorBoundary>
          <SplashScreen />
          <RouteLoadingBar />
          <FeatureTourProvider>
            <AuthWrapper>
              <Routes>
              {/* 1. Dedicated Split-Screen Modern AuthLayout */}
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
                <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
              </Route>

              {/* 2. Standalone Modern Landing Page (Also activated on / for logged-out visitors) */}
              {!aiSubdomain && <Route path="/" element={<HomeEntry />} />}
              <Route path="/welcome" element={<Landing />} />
              <Route path="/landing" element={<Navigate to="/welcome" replace />} />

              {/* 3. General Informational Pages using BaseLayout */}
              <Route element={<BaseLayout />}>
                <Route path="/verify-email" element={<PublicRoute><VerifyEmail /></PublicRoute>} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/kvkk" element={<KvkkDisclosure />} />
                <Route path="/aydinlatma-metni" element={<Navigate to="/kvkk" replace />} />
                <Route path="/account-suspended" element={<AccountSuspended />} />
              </Route>

              {/* 4. Standalone Genç AI Product Layout (Completely Detached from Social AppLayout) */}
              <Route element={<GencAiStandaloneLayout />}>
                {aiSubdomain && <Route path="/" element={<GencAiPage />} />}
                <Route path="/ai" element={<GencAiPage />} />
                <Route path="/genai" element={<GencAiPage />} />
                <Route path="/genc-ai" element={<Navigate to="/ai" replace />} />
              </Route>

              {/* Core Feed & Logged In Routes using AppLayout (Sidebars) */}
              <Route element={<AppLayout />}>
                <Route path="/feed" element={<Feed />} />
                <Route path="/home" element={<Navigate to="/" replace />} />
                <Route path="/create" element={<ProtectedRoute><CreatePostPage /></ProtectedRoute>} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/scroll" element={<ScrollFeed />} />
                <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
                <Route path="/messages/:id" element={<ProtectedRoute><MessageDetail /></ProtectedRoute>} />
                <Route path="/bookmarks" element={<ProtectedRoute><Bookmarks /></ProtectedRoute>} />
                <Route path="/communities" element={<Communities />} />
                <Route path="/communities/:slug" element={<CommunityDetail />} />
                <Route path="/teams" element={<Teams />} />
                <Route path="/teams/:slug" element={<TeamDetail />} />
                <Route path="/takimlar" element={<Navigate to="/teams" replace />} />
                <Route path="/youth-league" element={<YouthLeague />} />
                <Route path="/genc-lig" element={<Navigate to="/youth-league" replace />} />
                <Route path="/youth-league/match/:id" element={<ProtectedRoute><YouthLeagueMatch /></ProtectedRoute>} />
                <Route path="/youth-league/leaderboard" element={<YouthLeagueLeaderboard />} />
                <Route path="/youth-league/archive" element={<YouthLeagueArchive />} />
                <Route path="/teknofest" element={<Teknofest />} />
                <Route path="/teknofest/:slug" element={<Teknofest />} />
                <Route path="/teknofest-kosesi" element={<Navigate to="/teknofest" replace />} />
                <Route path="/quiz" element={<GencQuiz />} />
                <Route path="/genc-quiz" element={<Navigate to="/quiz" replace />} />
                <Route path="/quiz/room/:code" element={<QuizRoom />} />
                <Route path="/profile/:username" element={<Profile />} />
                <Route path="/post/:id" element={<PostDetail />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/projects/:id" element={<ProjectDetail />} />
                <Route path="/hashtags/:name" element={<HashtagDetail />} />
                <Route path="/hashtag/:name" element={<HashtagLegacyRedirect />} />
                <Route path="/rehber" element={<Guides />} />
                <Route path="/rehber/:slug" element={<GuideDetail />} />
                <Route path="/sitemap" element={<HtmlSitemap />} />
                <Route path="/invite" element={<ProtectedRoute><InviteFriends /></ProtectedRoute>} />
                <Route path="/davet" element={<Navigate to="/invite" replace />} />
                <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
                <Route path="/analizler" element={<Navigate to="/analytics" replace />} />
                <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
                <Route path="/support/:id" element={<ProtectedRoute><SupportDetail /></ProtectedRoute>} />
              </Route>

              {/* 5. Standalone Material Design 3 Expressive Admin & Compliance Console */}
              <Route path="/admin/*" element={<AdminRoute><Admin /></AdminRoute>} />
              <Route path="/profile/customize" element={<Navigate to="/settings" replace />} />
              <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
              <Route path="/401" element={<ServerErrorPage code={401} />} />
              <Route path="/403" element={<ServerErrorPage code={403} />} />
              <Route path="/404" element={<ServerErrorPage code={404} />} />
              <Route path="/429" element={<ServerErrorPage code={429} />} />
              <Route path="/500" element={<ServerErrorPage code={500} />} />
              <Route path="/503" element={<ServerErrorPage code={503} />} />
              <Route path="/error/:code" element={<ServerErrorPage />} />
              <Route path="*" element={<AtHandleOrNotFound />} />
            </Routes>
            </AuthWrapper>
          </FeatureTourProvider>
        </ErrorBoundary>
        <ToastContainer />
        <ConfirmDialogContainer />
      </BrowserRouter>
    </MotionConfig>
  );
}
