// OnboardingScreen — shown after the first sign-in until a Krossi player profile exists (also for
// accounts Krossi Koutsi created: they share the profiles row but have no Krossi player data).
// One progressive scroll:
// photo + name, age, home city, level (+ competition classes), play styles. The rest is filled
// later from the profile. Sticky "Aloitetaan! 🎾" saves, celebrates and drops the player in the app.
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api/index.js';
import { INVITE_CODE_KEY, WAITLIST_REF_KEY, authStore } from '../../app/App.jsx';
import { useBusy, useIsDesktop, useLaunched } from '../../app/hooks.js';
import { useSession } from '../../app/session.jsx';
import { AGE_RANGES, CITIES, CITIES_LAUNCH_FIRST, COMPETITION_CLASSES, LAUNCH_CITY, PLAY_STYLES, SKILL_LEVELS, isLaunched } from '../../lib/constants.js';
import { firstName } from '../../lib/format.js';
import { Avatar, Button, ChipSelect, Icon, Input, ProgressBar, Spinner, Toggle, confetti, useToast } from '../../ui/index.js';
import { EmailSheet } from '../profile/EmailSheet.jsx';
import { useInviter } from './useInviter.js';

const cx = (...c) => c.filter(Boolean).join(' ');

// The launch city first; 'Helsinki' covers the whole capital area (Espoo and Vantaa too).
// Before the opening Krossi starts in Helsinki only (krossi.app arvonta), so that is the one choice;
// after it Helsinki is first and preselected, other cities can still be picked. Decided at render
// (useLaunched), not at module load: a tab opened before 7.1. 07:00 switches by itself.
const cityOptions = (preLaunch) => (preLaunch ? [LAUNCH_CITY] : CITIES_LAUNCH_FIRST).map((c) => ({ value: c, label: c }));

// A half-made profile survives a closed tab (like Koutsi's Täydennä profiiliasi): kept in this
// browser only, per account, and dropped once the profile is saved.
const draftKey = (uid) => `krossi_onb_draft_${uid}`;
function readDraft(uid) {
  try { return JSON.parse(localStorage.getItem(draftKey(uid)) || 'null') || {}; } catch { return {}; }
}
const SKILL_OPTIONS = SKILL_LEVELS.map((s) => ({ value: s.value, label: s.label, hint: s.desc }));
const CLASS_OPTIONS = COMPETITION_CLASSES.map((c) => ({ value: c, label: c }));
const REQUIRED = [
  { key: 'name', label: 'nimi' },
  { key: 'city', label: 'kotikaupunki' },
  { key: 'skill', label: 'pelitaso' },
];

function prefillName(user) {
  const meta = user?.user_metadata || user?.userMetadata || {};
  return String(meta.full_name || meta.name || user?.name || '').trim();
}

const AGE_VALUES = new Set(AGE_RANGES.map((a) => a.value));
// Krossi is for 16+; Koutsi keeps its junior accounts private, and so do we.
const KOUTSI_JUNIOR_GROUPS = new Set(['junior_13_17', 'child_under_13']);
const isUnder16 = (age) => /^\d{1,3}$/.test(String(age || '')) && Number(age) < 16;

/** Koutsi junior accounts can't join Krossi's player search — explain kindly, nothing is changed. */
function KoutsiJuniorNotice({ onSignOut, signingOut }) {
  return (
    <div className="auth-onb">
      <header className="auth-onb-hero court-lines on-dark">
        <div className="auth-onb-hero-inner">
          <div className="auth-onb-topbar">
            <span className="auth-onb-logo">Krossi</span>
            <button type="button" className="auth-onb-signout" onClick={onSignOut} disabled={signingOut}>
              {signingOut ? <Spinner size={14} /> : <Icon name="logout" size={15} />}
              Kirjaudu ulos
            </button>
          </div>
          <h1 className="auth-onb-title">Krossi on 16 vuotta täyttäneille</h1>
          <p className="auth-onb-lead">
            Tilisi on Krossi Koutsin junioritili. Juniorien profiilit pysyvät yksityisinä, joten Krossin
            pelaajahaku ei ole vielä käytössäsi. Koutsissa kaikki toimii kuten ennenkin.
          </p>
          <div className="auth-onb-junior-actions">
            <Button as="a" href="https://koutsi.krossi.app/pelaaja" variant="lime" size="lg" iconRight="arrow-right">Takaisin Krossi Koutsiin</Button>
          </div>
        </div>
      </header>
    </div>
  );
}

/**
 * Sähköpostisi: a hand-typed address (e-mail sign-up, not Google / Apple) is shown big once, and the
 * player confirms it or fixes it right here. A typo in the name part (eelis.pruo@…) can't be caught
 * any other way without a confirmation mail, and sign-ups confirm themselves on purpose.
 */
function EmailCheck({ email, confirmed, onConfirm, onFix }) {
  if (confirmed) {
    return (
      <div className="auth-onb-mail is-ok" role="status">
        <span className="auth-onb-mail-tick" aria-hidden="true">
          <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" /><path d="M15 27.5l7.5 7.5L38 19" /></svg>
        </span>
        <div className="auth-onb-mail-ok">
          <strong>Hienoa, viestit tulevat perille!</strong>
          <span className="auth-onb-mail-addr-sm">{email}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="auth-onb-mail">
      <p className="auth-onb-mail-lead">Lähetämme viestit osoitteeseen</p>
      <p className="auth-onb-mail-addr">{email}</p>
      <p className="auth-onb-mail-ask">Tarkistatko vielä, että osoite on oikein?</p>
      <div className="auth-onb-mail-btns">
        <Button variant="lime" size="lg" icon="check" onClick={onConfirm}>Kyllä, osoite on oikein</Button>
        <Button variant="outline" size="lg" onClick={onFix}>Korjaa osoite</Button>
      </div>
    </div>
  );
}

function Step({ n, title, hint, done, optional, flagged, stepRef, children }) {
  return (
    <section ref={stepRef} className={cx('auth-onb-step', done && 'is-done', flagged && 'is-flagged')} style={{ '--i': n }}>
      <header className="auth-onb-step-head">
        <span key={done ? 'done' : 'todo'} className={cx('auth-onb-step-num', done && 'pop')} aria-hidden="true">
          {done ? <Icon name="check" size={15} strokeWidth={3} /> : n}
        </span>
        <div className="auth-onb-step-heading">
          <h2 className="auth-onb-step-title">
            {title}
            {optional && <span className="auth-onb-optional">valinnainen</span>}
          </h2>
          {hint && <p className="auth-onb-step-hint">{hint}</p>}
        </div>
      </header>
      <div className="auth-onb-step-body">{children}</div>
    </section>
  );
}

export function OnboardingScreen() {
  const { user, profile: existing, setProfile, refreshProfile } = useSession();
  const PRE_LAUNCH = !useLaunched();
  // `existing` = a profile Krossi Koutsi created; prefill from it and keep its private flag
  // unless the player explicitly opts in to the Krossi player search. The booking site's quick
  // account (a name only, user.bookingProfile) is a new Krossi player: prefilled, nothing about Koutsi.
  const fromKoutsi = Boolean(existing) && !user?.bookingProfile;
  const [ageGroup, setAgeGroup] = useState(fromKoutsi ? undefined : null);
  const [visible, setVisible] = useState(true);
  const toast = useToast();
  const [busy, run] = useBusy();
  const isDesktop = useIsDesktop();
  const [signingOut, setSigningOut] = useState(false);
  const draft = useMemo(() => readDraft(user?.id), [user?.id]);
  const [name, setName] = useState(() => draft.name || (existing?.name && existing.name !== 'Pelaaja' ? existing.name : prefillName(user)));
  const [age, setAge] = useState(() => draft.age || existing?.ageRange || '');
  const [city, setCity] = useState(() => (CITIES.includes(existing?.city) && !PRE_LAUNCH ? existing.city : LAUNCH_CITY));
  const [skill, setSkill] = useState(() => draft.skill || '');
  const [classes, setClasses] = useState(() => (Array.isArray(draft.classes) ? draft.classes : []));
  const [styles, setStyles] = useState(() => (Array.isArray(draft.styles) ? draft.styles : []));
  // krossi.app pallomeri: a ball on the landing page only with "Olen täyttänyt 18 vuotta";
  // the photo in it only with "Näytä kuvani etusivulla" too.
  const [adult, setAdult] = useState(() => Boolean(draft.adult));
  const [face, setFace] = useState(() => Boolean(draft.face));
  const [avatar, setAvatar] = useState({ path: null, preview: existing?.avatarUrl || null, uploading: false });
  const [flagged, setFlagged] = useState(() => new Set());
  // Sähköpostisi: only for accounts made with an e-mail + password, never for Koutsi's accounts
  // (their address has been in use there already). Confirmed = this exact address was checked.
  const [email, setEmail] = useState(user?.email || '');
  const needsEmailCheck = Boolean(user?.signedUpWithEmail && email && !fromKoutsi);
  const [emailOk, setEmailOk] = useState(() => Boolean(draft.emailOk && draft.emailOk === user?.email));
  const [fixingEmail, setFixingEmail] = useState(false);
  const fileInput = useRef(null);
  const previewUrl = useRef(null);
  const refs = { name: useRef(null), city: useRef(null), skill: useRef(null), email: useRef(null) };

  const { inviterName } = useInviter(authStore.get(INVITE_CODE_KEY));

  useEffect(() => () => { if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); }, []);

  useEffect(() => {
    if (!user?.id) return;
    try { localStorage.setItem(draftKey(user.id), JSON.stringify({ name, age, skill, classes, styles, adult, face, emailOk: emailOk ? email : '' })); } catch { /* ignore */ }
  }, [user?.id, name, age, skill, classes, styles, adult, face, emailOk, email]);

  useEffect(() => {
    if (!fromKoutsi) return undefined;
    let alive = true;
    api.profile.getKoutsiAgeGroup().then((g) => alive && setAgeGroup(g)).catch(() => alive && setAgeGroup(null));
    return () => { alive = false; };
  }, [fromKoutsi]);

  // An exact age (Koutsi stores years) isn't one of our ranges: keep it as is and hide the picker.
  const exactAge = age && !AGE_VALUES.has(age);

  const valid = { name: name.trim().length > 0, city: Boolean(city), skill: Boolean(skill), email: emailOk };
  const required = needsEmailCheck ? [...REQUIRED, { key: 'email', label: 'sähköpostin tarkistus' }] : REQUIRED;
  const missing = required.filter((r) => !valid[r.key]);
  const doneCount = required.length - missing.length;
  const isFlagged = (key) => flagged.has(key) && !valid[key];

  const input = useMemo(() => ({
    name: name.trim(),
    ageRange: age || null,
    gender: null,
    areas: city ? [city] : [],
    bio: null,
    skillLevel: skill,
    competitionClasses: skill === 'kilpapelaaja' ? classes : [],
    playStyles: styles,
    availability: [],
    handedness: null,
    backhand: null,
    hiddenFromFeed: fromKoutsi ? !visible : false,
    playingThisWeek: true,
    avatarPath: avatar.path,
    ...(fromKoutsi && visible && existing?.isDiscoverable === false ? { discoverable: true } : {}),
  }), [name, age, city, skill, classes, styles, avatar.path, fromKoutsi, visible, existing?.isDiscoverable]);

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type || '')) { toast('Valitse kuvatiedosto.', { tone: 'error' }); return; }
    const prev = { path: avatar.path, preview: avatar.preview };
    const url = URL.createObjectURL(file);
    setAvatar({ ...prev, preview: url, uploading: true });
    try {
      const path = await api.profile.uploadAvatar(user.id, file);
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = url;
      setAvatar({ path, preview: url, uploading: false });
      toast('Hyvä kuva! 📸', { icon: 'camera' });
    } catch (err) {
      URL.revokeObjectURL(url);
      setAvatar({ ...prev, uploading: false });
      toast(err);
    }
  };

  const save = () => {
    if (busy) return;
    if (missing.length) {
      setFlagged(new Set(missing.map((m) => m.key)));
      refs[missing[0].key].current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(`Vielä puuttuu: ${missing.map((m) => m.label).join(', ')}`, { tone: 'info', icon: 'info' });
      return;
    }
    if (avatar.uploading) { toast('Kuva latautuu vielä — hetki vain.', { tone: 'info' }); return; }
    run(async () => {
      try {
        const saved = await api.profile.saveMine(user.id, input);
        // the profile is done: my lot in the krossi.app arvonta (+ the inviter's, if I came with a ?ref)
        // Only before the opening: after it there is no arvonta (and a lot would queue the waitlist mails).
        let lotOk = false;
        const lotTime = !isLaunched();
        if (lotTime) {
          try {
            await api.invites.claimWaitlist({ ref: authStore.get(WAITLIST_REF_KEY), adult, face: adult && face });
            authStore.remove(WAITLIST_REF_KEY);
            lotOk = true;
          } catch { /* the queue screen claims again */ }
        }
        try { localStorage.removeItem(draftKey(user.id)); } catch { /* ignore */ }
        confetti();
        toast(lotTime && lotOk
          ? `Valmista, ${firstName(saved?.name || input.name)}! Olet mukana arvonnassa 🎾`
          : `Tervetuloa Krossiin, ${firstName(saved?.name || input.name)}! 🎾`, { icon: 'sparkles', duration: 4200 });
        if (saved) setProfile(saved);
        else await refreshProfile();
      } catch (err) {
        toast(err);
      }
    });
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await api.auth.signOut();
    } catch (err) {
      toast(err);
      setSigningOut(false);
    }
  };

  if (fromKoutsi && ageGroup === undefined) {
    return <div className="gate-error"><Spinner size={28} /></div>;
  }
  if (fromKoutsi && (KOUTSI_JUNIOR_GROUPS.has(ageGroup) || isUnder16(existing?.ageRange))) {
    return <KoutsiJuniorNotice onSignOut={signOut} signingOut={signingOut} />;
  }

  return (
    <div className="auth-onb">
      <header className="auth-onb-hero court-lines on-dark">
        <div className="auth-onb-hero-inner">
          <div className="auth-onb-topbar">
            <span className="auth-onb-logo">Krossi</span>
            <button type="button" className="auth-onb-signout" onClick={signOut} disabled={signingOut}>
              {signingOut ? <Spinner size={14} /> : <Icon name="logout" size={15} />}
              Kirjaudu ulos
            </button>
          </div>
          {inviterName && (
            <div className="auth-onb-invite pop">
              <Avatar name={inviterName} color="green" size={26} />
              <span><strong>{inviterName}</strong> kutsui sinut Krossiin 🎾</span>
            </div>
          )}
          <h1 className="auth-onb-title">{fromKoutsi ? 'Täydennä Krossi-profiilisi' : PRE_LAUNCH ? 'Luo profiilisi' : 'Tervetuloa Krossiin!'}</h1>
          <p className="auth-onb-lead">
            {fromKoutsi
              ? 'Sinulla on jo Krossi Koutsi -tili, joten osa tiedoista on valmiina. Nimi, kaupunki ja kuva ovat yhteiset Koutsin kanssa.'
              : PRE_LAUNCH
                ? 'Kun profiili on valmis, olet mukana arvonnassa. Avauspäivänä 7.1. näet heti tasoisesi pelikaverit.'
                : 'Pari valintaa, niin löydät tasoisesi pelikaverit. Loput voit täyttää myöhemmin.'}
          </p>
          <div className="auth-onb-progress">
            <ProgressBar value={doneCount / required.length} tone="lime" label="Profiilin valmius" />
            <span className="auth-onb-progress-label t-num">{doneCount}/{required.length} valmiina</span>
          </div>
        </div>
      </header>

      <main className="auth-onb-body stagger">
        <Step n={1} title="Kuka olet?" hint="Kuvallinen profiili saa enemmän pelikutsuja." done={valid.name} flagged={isFlagged('name')} stepRef={refs.name}>
          <div className="auth-onb-me">
            <button
              type="button"
              className="auth-onb-avatar"
              onClick={() => fileInput.current?.click()}
              aria-label={avatar.preview ? 'Vaihda profiilikuva' : 'Lisää profiilikuva'}
              disabled={avatar.uploading}
            >
              {avatar.preview || name.trim() ? (
                <Avatar key={avatar.preview || 'initials'} src={avatar.preview} name={name.trim()} color="green" size={104} className={avatar.preview ? 'pop' : undefined} />
              ) : (
                <span className="auth-onb-avatar-empty"><Icon name="user" size={34} strokeWidth={1.8} /></span>
              )}
              <span className="auth-onb-avatar-badge">
                {avatar.uploading ? <Spinner size={15} /> : <Icon name={avatar.preview ? 'edit' : 'camera'} size={16} />}
              </span>
            </button>
            <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={pickPhoto} tabIndex={-1} aria-hidden="true" />
            <div className="auth-onb-name">
              <label className="field-label" htmlFor="onb-name">Nimi</label>
              <Input
                id="onb-name"
                size="lg"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Etunimi tai koko nimi"
                autoComplete="name"
                autoCapitalize="words"
                maxLength={60}
              />
              <span className="auth-onb-name-hint">{avatar.uploading ? 'Kuva latautuu…' : avatar.preview ? 'Kuva valmis ✓' : 'Napauta kuvaa lisätäksesi oman'}</span>
            </div>
          </div>
        </Step>

        {!exactAge && (
          <Step n={2} title="Ikäryhmä" optional done={Boolean(age)}>
            <ChipSelect options={AGE_RANGES} value={age} onChange={setAge} allowEmpty layout="grid" columns={3} ariaLabel="Ikäryhmä" />
          </Step>
        )}

        <Step
          n={3}
          title="Kotikaupunki"
          hint={PRE_LAUNCH
            ? 'Alkuun Helsinki, eli koko pääkaupunkiseutu, myös Espoo ja Vantaa. Muita kaupunkeja tulee myöhemmin.'
            : 'Krossi on nyt auki Helsingissä, eli koko pääkaupunkiseudulla, myös Espoossa ja Vantaalla. Voit valita myös oman kaupunkisi.'}
          done={valid.city}
          flagged={isFlagged('city')}
          stepRef={refs.city}
        >
          <ChipSelect options={cityOptions(PRE_LAUNCH)} value={city} onChange={setCity} ariaLabel="Kotikaupunki" />
        </Step>

        <Step n={4} title="Pelitaso" hint="Rehellinen arvio auttaa löytämään tasaisia pelejä." done={valid.skill} flagged={isFlagged('skill')} stepRef={refs.skill}>
          <ChipSelect options={SKILL_OPTIONS} value={skill} onChange={setSkill} size="lg" layout="grid" columns={isDesktop ? 2 : 1} ariaLabel="Pelitaso" className="auth-onb-levels" />
          {skill === 'kilpapelaaja' && (
            <div className="auth-onb-classes rise">
              <div className="auth-onb-sublabel">Kilpailuluokka <span className="field-optional">(voit valita useamman)</span></div>
              <ChipSelect options={CLASS_OPTIONS} value={classes} onChange={setClasses} multiple size="sm" ariaLabel="Kilpailuluokat" />
            </div>
          )}
        </Step>

        <Step n={5} title="Mitä haluat pelata?" optional done={styles.length > 0}>
          <ChipSelect options={PLAY_STYLES} value={styles} onChange={setStyles} multiple ariaLabel="Pelimuodot" />
        </Step>

        {PRE_LAUNCH && (
          <Step n={6} title="Pallomeri krossi.app-etusivulla" optional hint="Etusivulla näkyy pallo jokaisesta mukana olevasta pelaajasta. Ei nimeä, vain kuva tai alkukirjain. Pallomeri poistuu todennäköisesti, kun 100 pelaajaa on täynnä." done={adult}>
            <Toggle
              checked={adult}
              onChange={(v) => { setAdult(v); if (!v) setFace(false); }}
              icon="check-circle"
              label="Olen täyttänyt 18 vuotta"
              hint="Vain 18 täyttäneet näkyvät etusivulla."
            />
            <Toggle
              checked={adult && face}
              onChange={setFace}
              disabled={!adult}
              icon="camera"
              label="Näytä kuvani etusivulla"
              hint={adult ? 'Ilman tätä pallossa on nimesi alkukirjain. Voit vaihtaa tämän milloin vain.' : 'Valittavissa, kun olet täyttänyt 18 vuotta.'}
            />
          </Step>
        )}

        {fromKoutsi && (
          <Step n={7} title="Näkyvyys" hint="Koutsi-profiilisi on tähän asti ollut yksityinen." done>
            <Toggle
              checked={visible}
              onChange={setVisible}
              icon="eye"
              label="Näy muille Krossi-pelaajille"
              hint={visible
                ? 'Muut pelaajat näkevät profiilisi ja voivat pyytää sinua pelaamaan.'
                : 'Pysyt piilossa pelaajalistalta, mutta voit silti liittyä peleihin ja luoda omia.'}
            />
          </Step>
        )}

        {needsEmailCheck && (
          <Step n={PRE_LAUNCH ? 7 : 6} title="Sähköpostisi" done={emailOk} flagged={isFlagged('email')} stepRef={refs.email}>
            <EmailCheck
              email={email}
              confirmed={emailOk}
              onConfirm={() => setEmailOk(true)}
              onFix={() => setFixingEmail(true)}
            />
          </Step>
        )}

        <p className="auth-onb-later" style={{ '--i': 9 }}>
          <Icon name="sparkles" size={16} />
          <span>Pelivuorot, kätisyyden ja esittelyn voit lisätä myöhemmin profiilista — ei kiirettä.</span>
        </p>
      </main>

      {needsEmailCheck && (
        <EmailSheet
          open={fixingEmail}
          onClose={() => setFixingEmail(false)}
          current={email}
          onChanged={(next) => { setEmail(next); setEmailOk(true); }}
        />
      )}

      <div className="auth-onb-cta">
        <div className="auth-onb-cta-inner">
          <p className={cx('auth-onb-cta-hint', !missing.length && 'is-ready')} aria-live="polite">
            {missing.length
              ? <>Vielä puuttuu: {missing.map((m) => m.label).join(', ')}</>
              : <><Icon name="check-circle" size={15} /> {PRE_LAUNCH ? 'Kaikki valmista, olet kohta arvonnassa!' : 'Kaikki valmista — mennään pelaamaan!'}</>}
          </p>
          <Button variant="lime" size="lg" block loading={busy} onClick={save} className="auth-onb-submit">
            {PRE_LAUNCH ? 'Valmis, olen mukana! 🎾' : 'Aloitetaan! 🎾'}
          </Button>
        </div>
      </div>
    </div>
  );
}
