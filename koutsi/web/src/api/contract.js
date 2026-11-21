// contract.js — the data layer's interface. Both backends (api/supabase, api/demo) must
// implement exactly these functions; test/contract.test.mjs fails on a missing or extra one.
// Every function is async and throws ApiError (api/errors.js) on failure.
//
// Shapes are the old Koutsi's state shapes (see lib/koutsi-data.js mappers), so the domain
// helpers in domain/core.js run unchanged on them:
//
//   CoachState  { coach, coaches: [coach], students: Student[], groups: Group[], trainings: Training[],
//                 exercises: Exercise[], clubEvents: ClubEvent[], weekNotes: [{ id, year, week, score, note, updatedAt }] }
//   PlayerState { coach, coaches, students: [me, ...rosterStubs], groups, trainings, exercises, clubEvents }
//   Group       { id, coachId, name, level, day: 'Ma'…'Su', time: 'HH:MM', durationMinutes, memberIds,
//                 slots: [{ id, day, time, durationMinutes }], themes, theme, upcomingThemes, pastThemes, annualPlan }
//   Theme       { id, year, week, title, lead }
//   Training    { id, date, time, type, durationMinutes, loggedBy: 'coach'|'player', notes, endDate,
//                 studentId, groupId, coachId, seriesId, absences: [{ studentId, reason, reportedBy, updatedAt }] }
//   Student     { id, name, initial, hue, avatarUrl, isPlaceholder, age, ageValue, ageLabel, level, goal,
//                 playerNote, playerWish, bio, area, playsHand, favouriteShot, playingSince, tennisStory, joinedAt, welcomeSeenAt, diary, homework, videos, moods,
//                 matchNotes, goalHistory, wishHistory, noteHistory, entries }   (roster stubs: { id, name, …, rosterOnly })
//   Entry       { id, at, date: 'YYYY-MM-DD', text, how }   the player's own "what I did, when, how it went"
//   CoachState / PlayerState also carry `entriesReady`: false while koutsi_player_entries is missing.

export const API_CONTRACT = {
  // Session and sign-in. onChange(cb) → unsubscribe; cb(event, session).
  auth: ['getSession', 'onChange', 'signInWithPassword', 'signUp', 'signInWithOAuth', 'resetPassword',
    'resendConfirmation', 'updatePassword', 'updateEmail', 'getLogins', 'linkLogin', 'unlinkLogin', 'getPasswordState', 'changePassword', 'signOut'],
  // updateEmail(email) → { email, pending }: Profiili → Sähköposti, takes effect at once (pending stays null).
  // getLogins() → [{ provider, email }]; linkLogin(provider, redirectTo) → { redirecting } (the browser leaves for
  // Google / Apple when true); unlinkLogin(provider) — Profiili → Kirjautumistavat.
  // getPasswordState() → { hasPassword, email }; changePassword({ current, next }) checks `current` first
  // (null = set a first password) — Profiili → Salasana.

  // The shared Krossi profile row and account-level actions. saveAbout(uid, { bio, area }) writes the
  // profile's own words and home town (profiles.bio / area, shared with Krossi); removeAvatar(uid) clears the photo. trackEvent(name) counts one tap
  // (an event name, no content) for Ylläpito → Käyttö; it never throws.
  // getWaitingProfile(uid) → { bio, tennis } and saveWaitingProfile(uid, { bio, tennis }): a player with no
  // group yet fills in the profile while waiting for a code; the tennis card waits on the account
  // (domain/tennisProfile.js TENNIS_DRAFT_KEY) until player.applyTennisDraft(uid) moves it onto the row.
  // markProfileDone() → iso: the profile reached 100 % once (domain/profileCompleteness.js PROFILE_DONE_KEY
  // on the signed-in account), so the "Profiili N % valmis" strip never shows again.
  // markRenewedSeen(): "Krossi Koutsin ilme on uudistunut" was closed (lib/constants.js RENEWED_SEEN_KEY on
  // the signed-in account), so it never opens again on any device.
  account: ['getProfile', 'getPilotAcknowledgement', 'acceptPilot', 'createProfile', 'saveDisplayName',
    'uploadAvatar', 'removeAvatar', 'saveAbout', 'getWaitingProfile', 'saveWaitingProfile', 'markProfileDone', 'markRenewedSeen', 'recordAppOpen', 'trackEvent', 'isAdmin', 'submitFeedback', 'exportMyData', 'deleteAccount'],

  // Coach role: fetchRow(uid) → { id } | null; load(coachId) → CoachState; subscribe(coachId, cb) → unsubscribe.
  // saveWeekNote(coachId, { year, week, score, note }) — the coach's private weekly diary.
  coach: ['fetchRow', 'load', 'redeemKey', 'markWelcomeSeen', 'saveProfile', 'saveWeekNote', 'subscribe'],

  // Player role: fetchRow(uid) → { id } | null; load(studentId) → PlayerState; and the player's own writes.
  // addMood → { id }; updateMood(moodId, { score?, note?, hiddenFromCoach? }).
  // addSelfTraining / updateSelfTraining(id, { coachId, date, endDate, time, type, durationMinutes, notes }) —
  // the player's own log (domain/ownWeek.js); every coach of the player reads it.
  // addEntry(studentId, { date, text, how }), updateEntry(entryId, { date, text, how }), deleteEntry(entryId) —
  // the Kehitys page's own entries (koutsi_player_entries); every linked coach reads them.
  player: ['fetchRow', 'load', 'subscribe', 'markWelcomeSeen', 'saveGoal', 'saveNote', 'saveWish', 'saveAge', 'saveTennis',
    'addMood', 'updateMood', 'setMoodHidden', 'deleteMood', 'addMatchNote', 'updateMatchNote', 'deleteMatchNote',
    'addSelfTraining', 'updateSelfTraining', 'deleteSelfTraining', 'saveAim', 'addEntry', 'updateEntry', 'deleteEntry',
    'archiveItem', 'unarchiveItem', 'forgetArchived', 'deleteHistory', 'applyTennisDraft'],

  // A coach's roster.
  students: ['create', 'bulkSetup', 'setLevel', 'updatePlaceholder', 'endCoaching', 'merge', 'deletePlaceholder',
    'placeholderJoinCode'],

  groups: ['create', 'update', 'remove', 'addMembers', 'removeMember', 'addSlot', 'deleteSlot', 'extendSeries'],

  // Pelaajien tasot (koutsi_level_scales, domain/levels.js). CoachState carries `levelScale` ({ kind, size, notes })
  // `levelScaleReady` (false while the table is missing: the words as before, the setting hidden) and `levelScaleChosen`
  // (the coach has a saved scale: a new coach answers before the first group or player, coach/levels.jsx LevelGate); PlayerState
  // carries `levelScales: { [coachId]: scale }`. saveScale(coachId, scale); relabel(coachId, { students: [{ id, level }],
  // groups: [{ id, level }] }) writes many levels at once (the old-level list in Profiili and its Kumoa).
  levels: ['saveScale', 'relabel'],

  // Seasons — "Uusi kausi" (domain/season.js). CoachState carries `seasons` ([{ id, name, startsOn,
  // endsOn, breaks }]), groups a `seasonId`, the unpublished `seasonDraft` and `seasonsReady`
  // (false until the backend has seasons; the feature stays hidden). saveDraft(coachId, draft) keeps
  // the next season unseen by players; publish(coachId, draft) → { seasonId, groups, sessions } creates
  // the new season's groups, memberships and sessions at once (the old season stays as it was) and
  // sends each player one notification; removeDraft(coachId) throws the draft away;
  // update(seasonId, { name?, endsOn?, breaks? }) — "Muokkaa kautta" (the calendar is extended separately).
  seasons: ['saveDraft', 'removeDraft', 'publish', 'update'],

  // save(rows: [{ groupId, year, week, title, lead }], { onlyNew }) → rows written.
  themes: ['save', 'remove'],

  // setPlan(trainingId, plan) — "treenin runko" (domain/plan.js), kept in the session row's notes.
  // removeMany(trainingIds): cancels many sessions at once (a break in "Jatka kalenteria"); each player
  // gets the usual "Treeni peruttu", merged into one message by the notification bursts.
  trainings: ['add', 'update', 'updateSeries', 'remove', 'removeMany', 'removeSeries', 'countSeriesRemaining', 'setPlan'],

  // set(trainingIds, studentId, 'paikalla' | 'poissa')
  attendance: ['set'],

  // Vapaat ajat (koutsi_open_slots, domain/openSlots.js): a coach publishes single free times, their own
  // players book them, and a booking is an ordinary private lesson (koutsi_trainings, Yksityistunti) for
  // both. CoachState / PlayerState carry `openSlots: Slot[]` (the coach: theirs from today on; a player:
  // the open ones of their coaches and their own bookings) and `openSlotsReady` (coach: the table is there
  // and the feature is on for them — off by default; player: the table is there).
  // add(coachId, [{ date, time, durationMinutes, place, audience: 'all' | 'private', sourceTrainingId? }]) → how
  // many were added (each player it is for gets one notice per publish; known minors none); remove(slotId) — an
  // open one; book(slotId) → { trainingId }.
  openSlots: ['add', 'remove', 'book'],

  // Korvaustunnit (domain/makeups.js; only the demo has them for now, app/preview.js — the real backend answers
  // `ready: false` until the korvaustunnit migration is written and applied — ARCHITECTURE.md, "Kevyt Koutsi"). CoachState carries
  // `makeups: { ready, settings, credits: Credit[] }` (every credit of the coach's players) and groups a `maxPlayers`;
  // PlayerState `makeups: { ready, settings, credits (own), options: [{ trainingId, date, time, durationMinutes,
  // groupName, level, free }] }` and its booked make-ups among `trainings` as the player's own sessions
  // (`makeup: { creditId, groupName, level }`). An "En pääse" by the player in time (settings.noticeHours) gives a
  // credit; "Pääsen sittenkin" takes an unused one back. saveSettings(coachId, settings); setPlaces(groupId, n | null);
  // grant(coachId, studentIds, { note }) → how many; remove(creditId); book(trainingId) → { creditId } (player: the
  // credit that runs out first); cancel(creditId) (player, until the notice limit: the credit is usable again).
  makeups: ['saveSettings', 'setPlaces', 'grant', 'remove', 'book', 'cancel'],

  // Tekoäly (edge function koutsi-ai, Claude; domain/aiLocal.js answers when it isn't there — the demo then marks
  // the answer `example: true`). Only on the coach's tap, and always a draft the coach checks.
  // feedbackDrafts({ transcript, players: [{ id, name }], groupName, theme }) → { drafts: [{ studentId | null (= everyone),
  // kind: 'huomio' | 'laksy', text }], leftover, example } — Sanele palaute.
  // weekMirror(input from domain/mirror.js) → { observations: [{ title, text }], tryNext: { title, text }, example } — Viikon peili.
  ai: ['feedbackDrafts', 'weekMirror'],

  // Coach's notes to a player (koutsi_diary_entries) and homework. addMany writes one row per
  // player in one insert: each player gets their own copy (and their own notification).
  // notes.addMany(coachId, ids, text, log?) / homework.addMany(ids, text, log?): with
  // log = { coachId, groupIds, refId? } (only while state.sendsReady) the sending also goes to Lähetetyt
  // and every copy carries its sendId (homework also its coachId).
  notes: ['add', 'addMany', 'update', 'remove'],
  homework: ['add', 'addMany', 'update', 'remove', 'toggleDone'],

  // Lähetetyt (koutsi_sends; domain/sends.js). CoachState carries `sends: [{ id, kind: 'video' | 'homework'
  // | 'note', videoId, refId, title, groupIds, studentIds, at }]` (newest first), `videoLibrary` (the coach's
  // own videos: [{ id, title, tags, at, hue, storagePath, externalUrl, mimeType, sizeBytes }]) and
  // `sendsReady` (false while the tables are missing: Lähetetyt and the Videot tab stay hidden).
  // update(sendId, text) — a homework's or note's every copy; remove(sendId) — takes it back from its players.
  sends: ['update', 'remove'],

  // Tiedotteet (koutsi_announcements): a practical notice to groups or players — a different coach
  // tomorrow, another court — shown on the players' Koti until `until` and never on anyone's
  // Kehitys; each addressed player gets a notification. add(coachId, { text, groupIds, studentIds,
  // until: 'YYYY-MM-DD' }) → { id }; remove(id). CoachState / PlayerState carry
  // `announcements: [{ id, coachId, text, groupIds, studentIds, until, at }]` and `announcementsReady`
  // (false while the table is missing: the Tiedote choice stays hidden).
  announcements: ['add', 'remove'],

  // Viestit (koutsi_threads / koutsi_messages, domain/messages.js): one conversation per coach–player
  // pair, off until the coach turns it on for the player (adults first). Only the two of them read it.
  // overview(role: 'coach' | 'player') → { ready, enabled, threads: Thread[] } — ready is false while the
  // tables are missing (everything stays hidden), enabled is the coach's feature gate (beta first) or,
  // for a player, whether any conversation is on. list(threadId) → Message[] (oldest first);
  // send(threadId, { body, refKind?, refId? }) → Message; remove(messageId) — one's own; markRead(threadId);
  // setEnabled(studentIds, on) → how many changed (coach); subscribe(cb) → unsubscribe: cb({ threadId })
  // on any change the signed-in user can see.
  messages: ['overview', 'list', 'send', 'remove', 'markRead', 'setEnabled', 'subscribe'],

  // Laskutus (koutsi_billers / koutsi_invoices / koutsi_invoice_lines, domain/billing.js). Kept out of the
  // coach's snapshot like Viestit. overview(coachId) → { ready, enabled, biller, invoices: Invoice[] (newest
  // first, with lines), memberships: [{ groupId, studentId, joinedAt, endedAt, groupCreatedAt, rejoinedAt, pastPeriods }],
  // formerStudents: [{ id, name, isPlaceholder, former }] (players who have left, still billed for their sessions) } — ready is
  // false while the tables are missing, enabled is the per-coach gate (admins + koutsi_billing_coaches).
  // voidInvoice / setPaid(id, true) first close the invoice's open Stripe Checkout page (koutsi-pay 'close').
  // saveBiller(coachId, fields) → biller; createDrafts(coachId, drafts from domain draftsFrom()) → the new ids;
  // updateDraft(id, { payerName, payerEmail }); setLineCharged(lineId, charged); addLine(invoiceId,
  // { description, amountCents, date }); removeLine(lineId); removeDrafts(ids); send(ids) → [{ id, number }];
  // setPaid(id, paid); voidInvoice(id). Player: mine() → { ready, invoices (sent / paid, own), terms:
  // [{ coachId, sellerName, cancelHours, chargeLate, chargeNoShow, terms, paymentDays }] }.
  // byToken(token) → the invoice behind a link (no sign-in) or null (with `payable`: it can be paid online now).
  // Online payment (edge function koutsi-pay; the coach's light Stripe Express account, money to their IBAN):
  // connectPayments(coachId) → { url } (Stripe's onboarding; the demo answers { ready: true });
  // paymentStatus(coachId) → { state: 'none' | 'pending' | 'ready', chargesEnabled, detailsSubmitted, payOnline, dueCount };
  // paymentsDashboard(coachId) → { url } (the coach's Stripe payouts page); syncPayments(coachId) → { updated }
  // (confirms payments of open invoices); payInvoice(token) → { url } | { paid: true } (Stripe Checkout; no sign-in);
  // confirmPayment(token, sessionId) → { paid }.
  // Vaihe 3: updateDraft(id, { payerName, payerEmail, note }); updateLine(lineId, { description, amountCents });
  // setHidden(coachId, hidden) — "En tarvitse laskutusta vielä" (overview carries `hidden` and `prefsReady`);
  // uploadLogo(coachId, blob) → logoPath; removeLogo(coachId); logoUrl(path) / pdfUrl(token) → string | null
  // (sync; the demo has no PDF service: null means print); mailInvoices(ids, { to? }) → { sent: [{ id, to }], skipped }
  // (to: another address for one invoice, this time);
  // remindInvoice(id) → { notified, mailed, to, tooSoon? }.
  billing: ['overview', 'saveBiller', 'createDrafts', 'updateDraft', 'setLineCharged', 'addLine', 'removeLine', 'removeDrafts',
    'send', 'setPaid', 'voidInvoice', 'mine', 'byToken', 'connectPayments', 'paymentStatus', 'syncPayments', 'payInvoice', 'confirmPayment',
    'paymentsDashboard', 'updateLine', 'setHidden', 'uploadLogo', 'removeLogo', 'logoUrl', 'pdfUrl', 'mailInvoices', 'remindInvoice'],

  // share(...) — a player's own video, or a coach's before Lähetetyt; the coach's own videos:
  // save({ coachId, id?, title, tags, file | externalUrl, onProgress, signal }) → id,
  // shareSaved({ coachId, videoId, studentIds, groupIds, date? }) → { sendId, added } (only those without it),
  // updateSaved(videoId, { title, tags }), removeSaved(videoId) — from everyone, for good.
  videos: ['share', 'setRecipients', 'url', 'remove', 'save', 'shareSaved', 'updateSaved', 'removeSaved'],
  exercises: ['add', 'update', 'remove', 'setVideo', 'removeVideo', 'seedStarters'],
  // ClubEvent { id, date, endDate, title, kind, message, groupIds, notifiedAt }. kind 'tauko' = a break from
  // "Jatka kalenteria": message = the coach's greeting, groupIds = the groups on it (null = all the coach's
  // players); the players of those groups get a notice the morning before it (koutsi_send_break_notices).
  // add(coachId, fields) / update(id, fields) write message and groupIds only when they are given.
  events: ['add', 'update', 'remove'],

  invites: ['myJoinCode', 'rotateJoinCode', 'create', 'list', 'revoke', 'redeem', 'claim', 'matchUnclaimed',
    'unclaimedForCode'],

  plans: ['upload', 'url', 'remove', 'uploadShared', 'submissions'],

  // list(uid), markRead(uid), getEmailPrefs(uid) → { enabled, off: [category] }, setEmailPrefs(uid, { enabled, off }),
  // subscribe(uid, cb) → unsubscribe
  notifications: ['list', 'markRead', 'getEmailPrefs', 'setEmailPrefs', 'subscribe'],

  // Tilaus (koutsi_coach_plans, domain/subscription.js): a new coach's 3-month free trial without a
  // card, then a monthly subscription through Stripe. status() → { ready, selfServe, plan, trialEndsAt,
  // stripeStatus, periodEnd, cancelAtPeriodEnd, hasCustomer } — also before signing in; ready is false
  // while the database doesn't have it (all of it stays hidden, the coach key works as before), plan is
  // null for someone who is not a coach and 'free' for today's coaches (nothing shows). startTrial() →
  // status: makes the signed-in person a coach with a trial and the accepted subscription terms.
  // price() → { cents, interval, offer: { cents, months } | null } | null (never throws).
  // checkout(interval: 'month' | 'year') / portal() → { url } of Stripe Checkout / the customer portal;
  // sync() → status, read from Stripe right after the coach comes back. price() also carries
  // year: { cents } | null (the cheaper yearly price). useCode(key) → status + { kind: 'code' | 'key',
  // months }: a valmentaja-avain that gives N free months from today (or free use) to a new person or a
  // coach on the trial, and an old coach key through the same input.
  subscription: ['status', 'startTrial', 'price', 'checkout', 'portal', 'sync', 'useCode'],

  // Ylläpito — every RPC behind these re-checks koutsi_is_admin() server-side.
  // usage(days | null) → [{ event, clicks, users, adminClicks, lastAt }] (admins' own taps apart).
  // usageOverview(days, includeTest) → the anonymous page/tap/error statistics of both Koutsi apps
  // (koutsi_admin_usage, fed by lib/koutsi-usage.js) — see coach/AdminUsage.jsx for the shape.
  admin: ['users', 'feedback', 'deleteFeedback', 'deleteUser', 'actAs', 'groups', 'bulkInviteCodes',
    'pendingPlans', 'publishPlan', 'handleSubmission', 'uploadPlan', 'usage', 'usageOverview',
    // Valmentaja-avaimet: trialCodes() → [{ code, months (null = free use), maxUses, useCount, expiresAt, note,
    // createdAt, revokedAt }]; createTrialCode({ months, maxUses, expiresAt, note, code? }) → code;
    // revokeTrialCode(code).
    'trialCodes', 'createTrialCode', 'revokeTrialCode'],
};

// Functions that return synchronously-usable values (subscriptions) — not wrapped in
// error conversion because they return an unsubscribe function, not a promise.
export const SYNC_FUNCTIONS = new Set(['auth.onChange', 'coach.subscribe', 'player.subscribe', 'notifications.subscribe', 'messages.subscribe',
  'billing.logoUrl', 'billing.pdfUrl']);
