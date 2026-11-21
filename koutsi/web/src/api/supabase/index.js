// index.js — the Supabase backend: one object per contract domain (api/contract.js).
import { auth, account } from './account.js';
import { coach, player, students, groups, themes, trainings, attendance, notes, homework, sends, announcements, events } from './coaching.js';
import { videos, exercises, plans } from './media.js';
import { invites, notifications, admin } from './people.js';
import { subscription } from './subscription.js';
import { seasons } from './seasons.js';
import { messages } from './messages.js';
import { billing } from './billing.js';
import { openSlots } from './openSlots.js';
import { levels } from './levels.js';
import { ai, makeups } from './makeups.js';

export const backend = {
  subscription,
  auth, account, coach, player, students, groups, seasons, themes, trainings, attendance, notes, homework, sends, announcements,
  messages, billing, videos, exercises, events, invites, plans, notifications, admin,
  openSlots, levels, makeups, ai,
};
