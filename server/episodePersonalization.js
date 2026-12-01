'use strict';

function generationMemory({ learner, earlier, library, spoken, today }) {
  const previousTargets = new Map(
    earlier.flatMap((episode) => episode.targets).map((term) => [term.id, term]),
  );
  if (!learner)
    return { known: [...previousTargets.keys()], review: [...previousTargets.values()].slice(-5) };

  const catalog = new Map(spoken.map((term) => [term.id, term]));
  for (const episode of library) {
    for (const term of episode.targets) catalog.set(term.id, term);
  }
  const cards = Object.entries(learner.expressions);
  const review = cards
    .filter(([id, card]) => card.due <= today && catalog.has(id))
    .sort(([aId, a], [bId, b]) => a.due.localeCompare(b.due) || aId.localeCompare(bId))
    .slice(0, 5)
    .map(([id]) => catalog.get(id));
  const known = cards.map(([id]) => id);
  return { known, knownTerms: known.map((id) => catalog.get(id)?.term).filter(Boolean), review };
}

module.exports = { generationMemory };
