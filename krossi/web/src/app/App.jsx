// App.jsx — providers + the top-level gate: splash → auth → onboarding → app.
import { Component, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { api, isDemo } from '../api/index.js';
import { useLaunched } from './hooks.js';
import { WaitlistScreen } from '../screens/waitlist/WaitlistScreen.jsx';
import { ProfileEditScreen } from '../screens/profile/ProfileEditScreen.jsx';
import { ConfirmProvider, ErrorState, TennisBall, ToastProvider, confetti, useToast } from '../ui/index.js';
import { AuthScreen } from '../screens/auth/AuthScreen.jsx';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen.jsx';
import { InviteScreen } from '../screens/auth/InviteScreen.jsx';
import { PublicGameScreen } from '../screens/games/PublicGameScreen.jsx';
import { PublicLeagueScreen } from '../screens/leagues/PublicLeagueScreen.jsx';
import { SplitPayScreen } from '../screens/booking/SplitPayScreen.jsx';
import { PendingOutcomeCheck } from '../screens/home/PendingOutcomeCheck.jsx';
import { SetPasswordSheet } from '../screens/auth/SetPasswordSheet.jsx';
import { AppShell } from './AppShell.jsx';
import { SiteShell } from './SiteShell.jsx';
import { AFTER_PAYMENT_KEY } from './checkout.jsx';
import { peekBookingReturn, takeBookingReturn, useClaimVisitBookings } from './bookingAccount.js';
import { PaywallProvider, usePaywall } from './paywall.jsx';
import { configureRouter, navigate, useRoute } from './router.js';
import { SessionProvider, useSession } from './session.jsx';
import { hasLoginLinkMark, useLoginLinkReturn } from '../screens/profile/LoginRows.jsx';

// Where a logged-out visitor was heading (shared game link, invite) — reopened after sign-in.
export const AFTER_AUTH_KEY = 'krossi_after_auth';
// Invite code from /pelaa/kutsu/<code>, claimed once the new player has a profile.
export const INVITE_CODE_KEY = 'krossi_invite_code';
// krossi.app arvonta: the ?ref=<code> the visitor came with (written by the landing page, same origin)
// and the address typed on the landing (sessionStorage only), prefilled in Luo tili.
export const WAITLIST_REF_KEY = 'krossi_waitlist_ref';
export const LANDING_EMAIL_KEY = 'krossi_landing_email';

const store = {
  get: (k) => { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); localStorage.setItem(k, v); } catch { /* ignore */ } },
  remove: (k) => { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch { /* ignore */ } },
};
export { store as authStore };

// A remembered destination only counts for a while: a stale one would otherwise fire much later
// for whoever signs in next in this browser. Stored as "<ms>|<path>".
const AFTER_AUTH_TTL_MS = 2 * 60 * 60 * 1000;
export function rememberAfterAuth(path) { store.set(AFTER_AUTH_KEY, `${Date.now()}|${path}`); }
/** The remembered destination if it's still fresh (doesn't consume it). */
export function peekAfterAuth() {
  const [at, path] = String(store.get(AFTER_AUTH_KEY) || '').split('|');
  return path && Date.now() - Number(at) < AFTER_AUTH_TTL_MS ? path : null;
}
function takeAfterAuth() {
  const path = peekAfterAuth();
  store.remove(AFTER_AUTH_KEY);
  return path;
}

// Supabase sends failed email links (expired, already used — mail scanners prefetch them) back
// as /pelaa#error=…&error_code=otp_expired. Explain instead of silently showing the login.
const AUTH_LINK_ERRORS = {
  otp_expired: 'Linkki on vanhentunut tai jo käytetty. Pyydä uusi linkki ja avaa se heti.',
  access_denied: 'Linkki ei enää kelpaa. Pyydä uusi linkki.',
};
function useAuthLinkError() {
  const toast = useToast();
  useEffect(() => {
    if (hasLoginLinkMark()) return; // back from Asetukset → Liitä: useLoginLinkReturn says how it went
    const hash = window.location.hash.replace(/^#/, '');
    if (!/(^|&)error(_code|_description)?=/.test(hash)) return;
    const params = new URLSearchParams(hash);
    const code = params.get('error_code') || params.get('error');
    toast(AUTH_LINK_ERRORS[code] || 'Kirjautumislinkki ei toiminut. Yritä uudelleen.', { tone: 'error', duration: 7000 });
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, [toast]);
}

/** Last line of defence: a render error shows a friendly page instead of a blank screen. */
class AppErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('Krossi crashed', error, info?.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="gate-error">
        <ErrorState
          title="Hups, jokin meni rikki"
          error={{ userMessage: 'Sivu kaatui odottamattomasti. Lataa sivu uudelleen — tietosi ovat tallessa.' }}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }
}

export function Splash() {
  return (
    <div className="splash" aria-label="Ladataan Krossia">
      <TennisBall size={52} motion="bounce" shadow />
      <div className="splash-word">Krossi</div>
    </div>
  );
}

/**
 * Handles coming back from a payment that left the page: Stripe's hosted Checkout
 * (?stripe=success|cancel) or a redirect method in the in-app checkout, e.g. MobilePay
 * (?maksu=1&payment_intent=…&redirect_status=…). Either way the player lands back where they were
 * (AFTER_PAYMENT_KEY) and the client secret Stripe put in the URL is dropped right away.
 */
function useStripeReturn() {
  const route = useRoute();
  const { refreshProfile, user } = useSession();
  const { openPaywall } = usePaywall();
  const toast = useToast();
  const handled = useRef(false);
  useEffect(() => {
    const { stripe: hosted, payment_intent: intentId, redirect_status: redirectStatus } = route.query;
    // Court bookings come back with ?varaus=<id> and payment links to /pelaa/maksa/<token>:
    // BookingScreen and SplitPayScreen confirm those themselves.
    if ((!hosted && !intentId) || route.query.varaus || route.name === 'splitPay' || route.name === 'guestBooking' || !user || handled.current) return;
    handled.current = true;
    const unlocked = () => {
      toast('Krossi on nyt auki — pelit voi alkaa! 🎾', { icon: 'sparkles', duration: 4200 });
      confetti();
    };
    const slow = () => toast('Maksu vastaanotettu. Avaus voi viedä hetken — päivitä sivu, jos lukko ei aukea.', { tone: 'info', duration: 6000 });
    const failed = () => {
      toast('Maksu ei mennyt läpi — mitään ei veloitettu. Kokeile uudelleen tai valitse toinen maksutapa.', { tone: 'error', duration: 6000 });
      openPaywall();
    };

    if (hosted === 'success') {
      // The webhook may land a moment after the redirect — poll briefly until paid_at shows up.
      let tries = 0;
      const poll = async () => {
        const p = await refreshProfile();
        if (p?.paidAt) unlocked();
        else if (++tries < 6) setTimeout(poll, 1500);
        else slow();
      };
      poll();
    } else if (hosted === 'cancel') {
      toast('Maksu peruttiin — mitään ei veloitettu.', { tone: 'info' });
    } else if (redirectStatus === 'failed') {
      failed();
    } else {
      let tries = 0;
      const check = async () => {
        try {
          const result = await api.payments.verifyPayment(intentId);
          if (result.paid) { await refreshProfile(); unlocked(); return; }
          if (result.status !== 'processing') { failed(); return; }
          if (++tries < 8) setTimeout(check, 1500);
          else slow();
        } catch (err) {
          toast(err);
        }
      };
      check();
    }
    const back = store.get(AFTER_PAYMENT_KEY);
    store.remove(AFTER_PAYMENT_KEY);
    navigate(back && back.startsWith('/pelaa') ? back : route.path, { replace: true });
  }, [route.query.stripe, route.query.payment_intent, route.query.redirect_status, route.path, user, refreshProfile, toast, openPaywall]);
}

// The app's own booking pages that look like the booking site for somebody without a finished
// Krossi profile: a court can be booked with just an account (or none), onboarding comes with Peliseura.
const SITE_LOOK = new Set(['booking', 'bookingVenue']);

function Gate() {
  const session = useSession();
  const route = useRoute();
  useStripeReturn();
  useAuthLinkError();
  useLoginLinkReturn(session.loading ? null : session.user?.id);
  useClaimVisitBookings();
  const launched = useLaunched(); // flips at LAUNCH_AT in an open tab too

  // Back from Google / Apple to the booking page the sign-in started from (bookingAccount.js).
  const bookingReturn = session.user && !session.loading ? peekBookingReturn() : null;
  useEffect(() => {
    if (!bookingReturn) return;
    takeBookingReturn();
    if (bookingReturn !== route.path) navigate(bookingReturn, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingReturn]);

  // Remember shared-link destinations for after sign-in, and invite codes for after onboarding.
  useEffect(() => {
    if (session.user) return;
    if (route.name === 'game' || route.name === 'league') rememberAfterAuth(route.path);
    if (route.name === 'invite') store.set(INVITE_CODE_KEY, route.params.code);
  }, [session.user, route.name, route.path, route.params.code]);

  useEffect(() => {
    // Wait for a Krossi player profile: krossi_claim_invite needs tennis_preferences.
    if (!session.user || !session.profile || session.needsOnboarding) return;
    const code = store.get(INVITE_CODE_KEY);
    if (code) { store.remove(INVITE_CODE_KEY); api.invites.claim(code).catch(() => {}); }
    const next = takeAfterAuth();
    if (next) { if (next !== route.path) navigate(next, { replace: true }); }
    else if (route.name === 'invite' || route.name === 'join') navigate('/pelaa/koti', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.user, session.profile, session.needsOnboarding]);

  const siteLook = route.route?.type === 'site' || SITE_LOOK.has(route.name);
  // A sign-in on the booking site reloads the profile: the page (and its open booking sheet) stays.
  if (session.loading && !(session.ready && siteLook)) return <Splash />;
  if (bookingReturn && bookingReturn !== route.path) return <Splash />;
  // A court's payment link works without an account (and before onboarding).
  if (route.name === 'splitPay' && (!session.user || session.needsOnboarding)) {
    return <SplitPayScreen params={route.params} query={route.query} standalone />;
  }
  // The booking site and a guest's own booking page need no account (nor onboarding), and without a
  // finished profile the app's own booking page looks like the site: a court is booked with a name and
  // an email, or with a quick account (just a name) — and its Omat varaukset too. While a sign-in loads,
  // the site stays. SiteShell is always the fragment's first child, so it isn't remounted between these.
  if ((siteLook && (!session.user || session.needsOnboarding || session.loading))
    || (session.user && session.profile && session.needsOnboarding && route.name === 'myBookings')) {
    return <><SiteShell /></>;
  }
  if (!session.user) {
    if (route.name === 'game') return <PublicGameScreen params={route.params} query={route.query} />;
    if (route.name === 'league') return <PublicLeagueScreen params={route.params} />;
    if (route.name === 'invite') return <InviteScreen params={route.params} query={route.query} />;
    return <AuthScreen />;
  }
  if (session.profileError && !session.profile) {
    return (
      <div className="gate-error">
        <ErrorState error={session.profileError} title="Profiilia ei saatu ladattua" onRetry={() => session.refreshProfile()} />
      </div>
    );
  }
  if (session.needsOnboarding) return <OnboardingScreen />;
  // Before the launch the app is locked: a finished profile is a place in the queue. Admins and
  // the demo get in (session.isAdmin is null while it's still being checked).
  if (isDemo && /[?&]jono\b/.test(window.location.search)) return <WaitlistScreen />; // preview: /demo?jono
  if (!isDemo && !launched && session.isAdmin !== true) {
    if (session.isAdmin == null) return <Splash />;
    // the queue screen's Muokkaa profiilia: own profile can be edited before the opening too
    if (route.name === 'profileEdit') return <ProfileEditScreen />;
    return <WaitlistScreen />;
  }
  return (
    <>
      {route.route?.type === 'site' ? <SiteShell /> : <AppShell />}
      <PendingOutcomeCheck />
      <SetPasswordSheet />
    </>
  );
}

export function mountApp({ demo = false } = {}) {
  configureRouter({ demo });
  createRoot(document.getElementById('root')).render(
    <AppErrorBoundary>
    <ToastProvider>
      <ConfirmProvider>
        <SessionProvider>
          <PaywallProvider>
            <Gate />
          </PaywallProvider>
        </SessionProvider>
      </ConfirmProvider>
    </ToastProvider>
    </AppErrorBoundary>,
  );
}
