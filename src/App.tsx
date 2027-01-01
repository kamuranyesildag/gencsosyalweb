import { ErrorBoundary } from "./components/ErrorBoundary";
import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from "react-router";
import { MotionConfig } from "motion/react";
import { AppLayout } from "./layouts/AppLayout";
import { AuthWrapper } from "./components/AuthWrapper";
import { useAuthStore } from "./context/useAuth";
import { useGShieldStore } from "./context/useGShieldStore";
import { ToastContainer } from "./components/ui/Toast";
import { ConfirmDialogContainer } from "./components/ui/ConfirmDialog";
import { SplashScreen } from "./components/ui/SplashScreen";
import { BrandGLogoAnimation, BrandGLogoLoader } from "./components/ui/BrandGLogoAnimation";
import { RouteLoadingBar } from "./components/ui/RouteLoadingBar";
import { FeatureTourProvider } from "./components/feature-tour/FeatureTourProvider";
import { useFeedMusicPlayer } from "./context/useFeedMusicPlayer";
import { routeLoaders } from "./lib/routePrefetch";

const BaseLayout = lazy(() =>
  import("./layouts/BaseLayout").then((m) => ({ default: m.BaseLayout }))
);
const AuthLayout = lazy(() =>
  import("./layouts/AuthLayout").then((m) => ({ default: m.AuthLayout }))
);
const GencAiStandaloneLayout = lazy(() =>
  import("./layouts/GencAiStandaloneLayout").then((m) => ({
    default: m.GencAiStandaloneLayout,
  }))
);
const GShieldGlobalHost = lazy(() =>
  import("./components/gshield/GShieldComponents").then((m) => ({
    default: m.GShieldGlobalHost,
  }))
);

function LazyGShieldHost() {
  const hasActiveGShield = useGShieldStore(
    (s) => Boolean(s.modalPayload || s.bannerPayload || s.appealOpen)
  );
  if (!hasActiveGShield) return null;
  return (
    <Suspense fallback={null}>
      <GShieldGlobalHost />
    </Suspense>
  );
}

const OfflineGlassOverlay = lazy(() =>
  import("./components/ui/OfflineGlassOverlay").then((m) => ({
    default: m.OfflineGlassOverlay,
  }))
);

// Route-level code splitting to keep initial bundle lean and fast
const Feed = lazy(() => routeLoaders.feed().then((m) => ({ default: m.Feed })));
const CreatePostPage = lazy(() => routeLoaders.create().then((m) => ({ default: m.CreatePostPage })));
const Explore = lazy(() => routeLoaders.explore().then((m) => ({ default: m.Explore })));
const ScrollFeed = lazy(() => routeLoaders.scroll().then((m) => ({ default: m.ScrollFeed })));
const Notifications = lazy(() => routeLoaders.notifications().then((m) => ({ default: m.Notifications })));
const Messages = lazy(() => routeLoaders.messages().then((m) => ({ default: m.Messages })));
const MessageDetail = lazy(() => import("./pages/MessageDetail").then((m) => ({ default: m.MessageDetail })));
const Bookmarks = lazy(() => routeLoaders.bookmarks().then((m) => ({ default: m.Bookmarks })));
const Communities = lazy(() => routeLoaders.communities().then((m) => ({ default: m.Communities })));
const CommunityDetail = lazy(() => import("./pages/CommunityDetail").then((m) => ({ default: m.CommunityDetail })));
const Profile = lazy(() => routeLoaders.profile().then((m) => ({ default: m.Profile })));
const PostDetail = lazy(() => import("./pages/PostDetail").then((m) => ({ default: m.PostDetail })));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail").then((m) => ({ default: m.ProjectDetail })));
const Projects = lazy(() => routeLoaders.projects().then((m) => ({ default: m.Projects })));
const HashtagDetail = lazy(() => import("./pages/HashtagDetail").then((m) => ({ default: m.HashtagDetail })));
const Settings = lazy(() => routeLoaders.settings().then((m) => ({ default: m.Settings })));
const Analytics = lazy(() => routeLoaders.analytics().then((m) => ({ default: m.Analytics })));
const SupportDetail = lazy(() => import("./pages/SupportDetail").then((m) => ({ default: m.SupportDetail })));
const NotFound = lazy(() => import("./pages/NotFound"));
const ServerErrorPage = lazy(() => import("./pages/ServerErrorPage").then((m) => ({ default: m.ServerErrorPage })));
const Admin = lazy(() => import("./pages/Admin").then((m) => ({ default: m.Admin })));
const Onboarding = lazy(() => import("./pages/Onboarding").then((m) => ({ default: m.Onboarding })));
const Login = lazy(() => import("./pages/Login").then((m) => ({ default: m.Login })));
const Register = lazy(() => import("./pages/Register").then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword").then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import("./pages/ResetPassword").then((m) => ({ default: m.ResetPassword })));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail").then((m) => ({ default: m.VerifyEmail })));
const Landing = lazy(() => import("./pages/Landing").then((m) => ({ default: m.Landing })));
const Privacy = lazy(() => import("./pages/Privacy").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./pages/Terms").then((m) => ({ default: m.Terms })));
const KvkkDisclosure = lazy(() => import("./pages/KvkkDisclosure").then((m) => ({ default: m.KvkkDisclosure })));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount").then((m) => ({ default: m.DeleteAccount })));
const ChildSafety = lazy(() => import("./pages/ChildSafety").then((m) => ({ default: m.ChildSafety })));
const AccountSuspended = lazy(() => import("./pages/AccountSuspended").then((m) => ({ default: m.AccountSuspended })));
const HtmlSitemap = lazy(() => import("./pages/HtmlSitemap").then((m) => ({ default: m.HtmlSitemap })));
const YouthLeague = lazy(() => routeLoaders.youthLeague());
const YouthLeagueMatch = lazy(() => import("./pages/YouthLeagueMatch"));
const YouthLeagueLeaderboard = lazy(() => import("./pages/YouthLeagueLeaderboard"));
const YouthLeagueArchive = lazy(() => import("./pages/YouthLeagueArchive"));
const GencQuiz = lazy(() => routeLoaders.quiz().then((m) => ({ default: m.GencQuiz })));
const QuizRoom = lazy(() => import("./pages/QuizRoom").then((m) => ({ default: m.QuizRoom })));
const Teknofest = lazy(() => routeLoaders.teknofest());
const Teams = lazy(() => routeLoaders.teams().then((m) => ({ default: m.Teams })));
const TeamDetail = lazy(() => import("./pages/TeamDetail").then((m) => ({ default: m.TeamDetail })));
const Guides = lazy(() => routeLoaders.guides().then((m) => ({ default: m.Guides })));
const GuideDetail = lazy(() => import("./pages/GuideDetail").then((m) => ({ default: m.GuideDetail })));
const GencAiPage = lazy(() => routeLoaders.ai().then((m) => ({ default: m.GencAiPage })));
const InviteFriends = lazy(() => import("./pages/InviteFriends").then((m) => ({ default: m.InviteFriends })));

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-8">
      <BrandGLogoAnimation size={48} mode="loop" showWordmark={false} />
    </div>
  );
}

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
  const aiSubdomain =
    typeof window !== "undefined" &&
    window.location.hostname.toLowerCase().startsWith("ai.");

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <RouteAudioStopper />
        <ErrorBoundary>
          <SplashScreen />
          <RouteLoadingBar />
          <Suspense fallback={null}>
            <OfflineGlassOverlay />
          </Suspense>
          <FeatureTourProvider>
            <AuthWrapper>
              <Suspense fallback={<RouteFallback />}>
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
                    <Route path="/delete-account" element={<DeleteAccount />} />
                    <Route path="/hesap-sil" element={<Navigate to="/delete-account" replace />} />
                    <Route path="/child-safety" element={<ChildSafety />} />
                    <Route path="/cocuk-guvenligi" element={<Navigate to="/child-safety" replace />} />
                    <Route path="/account-suspended" element={<AccountSuspended />} />
                  </Route>

                  {/* 4. Standalone Genç AI Product Layout */}
                  <Route element={<GencAiStandaloneLayout />}>
                    {aiSubdomain && <Route path="/" element={<GencAiPage />} />}
                    <Route path="/ai" element={<GencAiPage />} />
                    <Route path="/genai" element={<GencAiPage />} />
                    <Route path="/genc-ai" element={<Navigate to="/ai" replace />} />
                  </Route>

                  {/* Core Feed & Logged In Routes using AppLayout */}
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

                  {/* 5. Standalone Admin & Compliance Console */}
                  <Route path="/admin/*" element={<AdminRoute><Admin /></AdminRoute>} />
                  <Route path="/profile/customize" element={<Navigate to="/settings" replace />} />
                  <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
                  <Route path="/401" element={<ServerErrorPage code={401} />} />
                  <Route path="/403" element={<ServerErrorPage code={403} />} />
                  <Route path="/404" element={<ServerErrorPage code={404} />} />
                  <Route path="/429" element={<ServerErrorPage code={429} />} />
                  <Route path="/500" element={<ServerErrorPage code={500} />} />
                  <Route path="/503" element={<ServerErrorPage code={503} />} />
                  <Route
                    path="/offline"
                    element={
                      <ServerErrorPage
                        code={503}
                        reason="İnternet bağlantınız kesilmiş görünüyor. Bağlantınızı kontrol edip tekrar deneyin."
                      />
                    }
                  />
                  <Route path="/error/:code" element={<ServerErrorPage />} />
                  <Route path="*" element={<AtHandleOrNotFound />} />
                </Routes>
              </Suspense>
            </AuthWrapper>
          </FeatureTourProvider>
        </ErrorBoundary>
        <ToastContainer />
        <ConfirmDialogContainer />
        <LazyGShieldHost />
      </BrowserRouter>
    </MotionConfig>
  );
}
