// WaitlistScreen — until LAUNCH_AT a finished Krossi profile is a lot in the krossi.app arvonta and
// this is the whole app for players (admins and the demo get in, see App.jsx Gate).
// "Olet mukana arvonnassa": my lots (krossi_waitlist_claim: 1 for my profile + 1 per friend who
// finished a profile with my link), the X/100 counter (krossi_waitlist_status, no names), my
// krossi.app/?ref=<code> invite link, the two pallomeri ticks and Muokkaa profiilia.
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/index.js';
import { WAITLIST_REF_KEY, authStore } from '../../app/App.jsx';
import { useAsync } from '../../app/hooks.js';
import { navigate } from '../../app/router.js';
import { INSTAGRAM_URL, LAUNCH_LABEL, WAITLIST_GOAL } from '../../lib/constants.js';
import { Button, Icon, ProgressBar, TennisBall, Toggle, copyText, useShare, useToast } from '../../ui/index.js';

const SHARE_TEXT = 'Liity Krossiin, löydetään tennisseuraa! Luo profiili, niin olet mukana arvonnassa. Krossi aukeaa Helsingissä 7.1.';

export function WaitlistScreen() {
  const toast = useToast();
  const shareLink = useShare();
  const status = useAsync(() => api.invites.waitlist(), []);
  const [lot, setLot] = useState(null); // { code, lots, adult, face }
  const [lotError, setLotError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef(null);
  const [signingOut, setSigningOut] = useState(false);
  const count = status.data ? status.data.inCity : null;

  // A player who made the profile before this screen existed (or whose claim failed after the
  // onboarding) gets the row and the lot here; the ref they came with still counts once.
  useEffect(() => {
    let alive = true;
    api.invites.claimWaitlist({ ref: authStore.get(WAITLIST_REF_KEY) })
      .then((res) => { if (!alive) return; authStore.remove(WAITLIST_REF_KEY); setLot(res); })
      .catch(() => alive && setLotError(true));
    return () => { alive = false; clearTimeout(copiedTimer.current); };
  }, []);

  const link = lot?.code ? `https://krossi.app/?ref=${encodeURIComponent(lot.code)}` : null;

  const setTicks = async (next) => {
    if (!lot || saving) return;
    const prev = lot;
    setLot({ ...lot, ...next, face: (next.adult ?? lot.adult) && (next.face ?? lot.face) });
    setSaving(true);
    try { setLot(await api.invites.claimWaitlist(next)); }
    catch (err) { setLot(prev); toast(err); }
    finally { setSaving(false); }
  };

  const copy = async () => {
    if (!link) return;
    const ok = await copyText(link);
    if (!ok) { toast('Kopiointi ei onnistunut. Paina linkkiä pitkään ja kopioi se.', { tone: 'error' }); return; }
    setCopied(true);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2200);
  };

  const signOut = async () => {
    setSigningOut(true);
    try { await api.auth.signOut(); } catch (err) { toast(err); setSigningOut(false); }
  };

  const lots = lot?.lots ?? null;

  return (
    <div className="wl on-dark">
      <div className="wl-inner">
        <div className="wl-brand"><TennisBall size={26} /><span>Krossi</span></div>

        <div className="wl-hero">
          <span className="wl-eyebrow">Olet mukana arvonnassa</span>
          {lots != null
            ? <div className="wl-number">{lots}<span className="wl-number-unit">{lots === 1 ? ' arpa' : ' arpaa'}</span></div>
            : <div className="wl-number wl-number-wait" aria-hidden="true">{lotError ? '!' : '…'}</div>}
          <p className="wl-lead">
            {lotError
              ? 'Arpasi tietoja ei saatu ladattua. Päivitä sivu hetken päästä.'
              : <>Profiilisi on valmis. Krossi aukeaa Helsingissä {LAUNCH_LABEL}, ja arvonta on samana päivänä.</>}
          </p>
        </div>

        <div className="wl-card">
          <div className="wl-count">
            <strong>{count == null ? '–' : count}</strong>
            <span>/ {WAITLIST_GOAL} pelaajaa mukana</span>
          </div>
          <ProgressBar value={count == null ? 0 : count / WAITLIST_GOAL} label="Pelaajia mukana" />
          <p className="wl-card-text"><strong>Kutsu kaveri:</strong> jokainen kaveri, joka tekee profiilin sinun linkilläsi, on sinulle yksi arpa lisää.</p>
          <Button variant="lime" size="lg" block icon="share" disabled={!link}
            onClick={() => shareLink({ title: 'Krossi', text: SHARE_TEXT, url: link })}>Kutsu kaveri</Button>
          <button type="button" className="wl-link" onClick={copy} disabled={!link}>
            <Icon name={copied ? 'check' : 'copy'} size={15} />
            <span className="truncate">{copied ? 'Linkki kopioitu!' : link ? link.replace(/^https:\/\//, '') : 'Ladataan linkkiä…'}</span>
          </button>
        </div>

        <div className="wl-card wl-card-light">
          <h2 className="wl-card-title">Pallomeri krossi.app-etusivulla</h2>
          <p className="wl-card-sub">Etusivulla näkyy pallo jokaisesta mukana olevasta pelaajasta. Ei nimeä, vain kuva tai alkukirjain. Pallomeri poistuu todennäköisesti, kun 100 pelaajaa on täynnä.</p>
          <Toggle
            checked={Boolean(lot?.adult)}
            disabled={!lot || saving}
            onChange={(v) => setTicks(v ? { adult: true } : { adult: false, face: false })}
            icon="check-circle"
            label="Olen täyttänyt 18 vuotta"
            hint="Vain 18 täyttäneet näkyvät etusivulla."
          />
          <Toggle
            checked={Boolean(lot?.adult && lot?.face)}
            disabled={!lot?.adult || saving}
            onChange={(v) => setTicks({ face: v })}
            icon="camera"
            label="Näytä kuvani etusivulla"
            hint={lot?.adult ? 'Ilman tätä pallossa on nimesi alkukirjain.' : 'Valittavissa, kun olet täyttänyt 18 vuotta.'}
          />
        </div>

        <div className="wl-card wl-card-light">
          <h2 className="wl-card-title">Seuraa miten Krossi etenee</h2>
          <p className="wl-card-sub">Instagramissa kerrotaan ensimmäisenä, kun Krossi aukeaa ja kuka voitti arvonnan.</p>
          <Button as="a" href={INSTAGRAM_URL} target="_blank" rel="noopener" variant="dark" size="lg" block icon="instagram">Seuraa @krossi.app</Button>
        </div>

        <Button variant="outline" size="lg" block icon="edit" className="wl-edit" onClick={() => navigate('/pelaa/profiili/muokkaa')}>Muokkaa profiilia</Button>

        <p className="wl-rules">
          <a href="/arvonta">Arvonnan säännöt</a>
          <a href="/tietosuoja">Tietosuoja</a>
        </p>

        <button type="button" className="wl-signout" onClick={signOut} disabled={signingOut}>{signingOut ? 'Kirjaudutaan ulos…' : 'Kirjaudu ulos'}</button>
      </div>
    </div>
  );
}
