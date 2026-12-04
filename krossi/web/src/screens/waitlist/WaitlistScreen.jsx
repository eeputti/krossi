// WaitlistScreen — the launch queue. Until LAUNCH_AT a finished Krossi profile is a place in the
// queue, and this is the whole app for players (admins and the demo get in, see App.jsx Gate).
// Counts come from krossi_waitlist_status (no names). Kutsu kaveri = the personal invite link.
import { useState } from 'react';
import { api } from '../../api/index.js';
import { useAsync } from '../../app/hooks.js';
import { useSession } from '../../app/session.jsx';
import { LAUNCH_AT, LAUNCH_CITY, LAUNCH_LABEL, WAITLIST_GOAL } from '../../lib/constants.js';
import { Button, Icon, ProgressBar, TennisBall, useToast } from '../../ui/index.js';
import { InviteSheet } from '../shared/InviteSheet.jsx';

function daysLeft(now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(LAUNCH_AT) - now) / 86400000));
}

export function WaitlistScreen() {
  const { profile } = useSession();
  const toast = useToast();
  const status = useAsync(() => api.invites.waitlist(), []);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const firstName = String(profile?.name || '').trim().split(' ')[0];
  const s = status.data;
  const inLaunchCity = (profile?.areas || []).includes(LAUNCH_CITY);
  const count = s ? (inLaunchCity ? s.inCity : s.total) : null;
  const days = daysLeft();

  const signOut = async () => {
    setSigningOut(true);
    try { await api.auth.signOut(); } catch (err) { toast(err); setSigningOut(false); }
  };

  return (
    <div className="wl on-dark">
      <div className="wl-inner">
        <div className="wl-brand"><TennisBall size={26} /><span>Krossi</span></div>

        <div className="wl-hero">
          <span className="wl-eyebrow">{firstName ? `${firstName}, olet jonossa` : 'Olet jonossa'}</span>
          {s?.myNumber ? <div className="wl-number">#{s.myNumber}</div> : <div className="wl-number wl-number-wait" aria-hidden="true">#</div>}
          <p className="wl-lead">
            Krossi aukeaa {LAUNCH_LABEL}
            {days > 0 ? <> eli <strong>{days === 1 ? 'huomenna' : `${days} päivän päästä`}</strong>.</> : '.'}
            {' '}Saat sähköpostin, kun pääset pelaamaan.
          </p>
        </div>

        <div className="wl-card">
          <div className="wl-count">
            <strong>{count == null ? '–' : count}</strong>
            <span>/ {WAITLIST_GOAL} {inLaunchCity ? 'helsinkiläistä' : 'pelaajaa'} mukana</span>
          </div>
          <ProgressBar value={count == null ? 0 : count / WAITLIST_GOAL} label="Jonon tilanne" />
          <p className="wl-card-text">Mitä enemmän pelaajia avauspäivänä, sitä helpommin löydät oman tasoisesi pelikaverin heti ensimmäisellä viikolla.</p>
          <Button variant="lime" size="lg" block icon="share" onClick={() => setInviteOpen(true)}>Kutsu kaveri jonoon</Button>
        </div>

        <ul className="wl-points">
          <li><Icon name="check" size={16} /><span><strong>Perustajajäsen:</strong> pelaat Krossissa ilmaiseksi.</span></li>
          <li><Icon name="check" size={16} /><span>Profiilisi on valmis, joten avauspäivänä näet heti sopivat pelaajat.</span></li>
          <li><Icon name="check" size={16} /><span>Pelaajat oman tasosi mukaan, pelit sovittu muutamalla napautuksella.</span></li>
        </ul>

        <button type="button" className="wl-signout" onClick={signOut} disabled={signingOut}>{signingOut ? 'Kirjaudutaan ulos…' : 'Kirjaudu ulos'}</button>
      </div>
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  );
}
