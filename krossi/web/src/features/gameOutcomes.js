// gameOutcomes.js — which past games get the "Pelasitteko?" question. Pure; shared by both
// backends (pendingOutcomes) and the bell (features/notifications.js).

/**
 * A past game is asked about only when someone else was in it and it had a time: a game nobody
 * joined was never played, and an "Aika sovitaan" game without a time can't be past yet.
 *   game: Game (participants = joiners, not including the creator)
 */
export function asksOutcome(game) {
  return Boolean(game?.scheduledAt) && (game.participants || []).length > 0;
}
