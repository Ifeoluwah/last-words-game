/**
 * Every forgiveness and timing knob for the "death is a comeback" feel, in one place.
 * Change numbers here and nowhere else. Seconds are sim seconds unless noted.
 */
export const TUNING = {
  collision: {
    /** Head hit radius as a fraction of the head's drawn radius. Near misses should feel like near misses. */
    headHit: 0.7,
    /** Body hit radius as a fraction of the drawn body radius: bodies count as thinner than they look. */
    bodyHit: 0.72,
    /**
     * How much of the head's hit radius must be past the wall line for the wall to kill: 0 means only when the head's
     * centre crosses it (a graze with the edge of the head is safe), 1 the old rule (the head's edge touching it).
     */
    wallEdge: 0,
  },
  spawn: {
    /** Invulnerable (and harmless, and blinking) after spawning or reviving. */
    protectSeconds: 2,
  },
  snip: {
    /** The last share of the body is the fuse: bite it and you cut it off. */
    tailFraction: 0.1,
    /** Share of the victim's mass the biter steals. */
    steal: 0.15,
    /** The victim cannot boost for this long. */
    boostBlockSeconds: 1.5,
    /** The victim's new tail is safe for this long, so one bite is one snip. */
    immuneSeconds: 1,
    /** A snip never takes a snake below this mass. */
    minMass: 7,
    /** Real seconds the screen freezes on a snip that involves you. */
    freezeSeconds: 0.06,
  },
  lives: {
    /** Lives you start a round with. A failed ghost reclaim costs one; a saved one costs nothing. */
    perRound: 3,
    /** Score for each life still left when the clock runs out and you are alive. */
    survivorBonus: 30,
  },
  sound: {
    /** Master volume, 0 to 1. Everything is kept quiet on purpose; turn this up or down here. */
    volume: 0.4,
    /** Most sounds playing at once. Extra ones are skipped, never queued. */
    maxVoices: 8,
    /** Orb blips per second at most, and how soon a pickup must follow the last to climb in pitch. */
    orbPerSecond: 6,
    orbComboSeconds: 0.45,
    orbMaxSteps: 6,
  },
  team: {
    /** Team War: extra share of every point (kills, snips, bonuses) while your team trails the other on today's totals. 0.2 is +20%. */
    underdogBonus: 0.2,
    /** Team War: points for eating a snake from the other team. */
    rivalKo: 50,
    /** How long the "DRAFTED" animation plays before your first Team War round of the day. */
    draftSeconds: 1,
  },
  arena: {
    /** How far the floor's grid glow leans toward the leading team's colour at a full lead: 0 is off, 0.3 is subtle. */
    tintStrength: 0.3,
    /** The lead (distance of Upvote's share from 50%) at which the tint reaches full strength. */
    tintFullLead: 0.15,
  },
  bonus: {
    /** Extra points for killing a ghost on the bounty list (on top of the normal 10, so a kill is worth double). */
    bounty: 10,
    /** Extra points for killing the ghost that killed you last. */
    revenge: 15,
  },
  secondWind: {
    /**
     * Sudden Death only: a crash with lives to spare does not kill. One life is spent and you carry on in place at
     * massFraction of your length, phasing for phaseSeconds (through snakes, off the wall) to get clear. It needs at
     * least minLives lives, so it never spends the last one: on your last life a crash is handled as before (ghost reclaim).
     */
    massFraction: 0.75,
    phaseSeconds: 2.5,
    minLives: 2,
  },
  suddenDeath: {
    /**
     * Whether bots and ghost snakes that are out (dead) during Sudden Death come back. false: once Sudden Death starts
     * nobody but the player returns, so the field thins into a final showdown. The player still respawns with lives left.
     * When Sudden Death starts and how far the wall shrinks: SUDDEN_DEATH_SECONDS and WALL_MIN_FRACTION in constants.ts.
     */
    othersRespawn: false,
  },
  pause: {
    /** Seconds of 3-2-1 after you resume. The sim stays frozen during it. */
    countdownSeconds: 3,
    /** Protection you get the moment play restarts. */
    resumeProtectSeconds: 1.5,
  },
  bots: {
    /** After the player spawns, bots do not deliberately hunt or cut off the player for this long... */
    graceSeconds: 30,
    /** ...then their aggression toward the player ramps from 0 to full over this long. */
    rampSeconds: 20,
    /** Extra room a bot keeps around bodies, in pixels (more when boosting). */
    margin: 12,
    /** Chance per decision, times how sloppy the bot is, that it skips its safety check. */
    carelessRate: 0.01,
  },
  newPlayer: {
    /**
     * A silent difficulty ramp for new players, by rounds finished (career 'rounds', counted on the server). Rounds 1 to
     * fullEaseRounds get the full ease; it then falls in even steps to none from normalFromRound on. Nothing is shown.
     * The ease only changes how bots treat the human; scoring is untouched, so the daily board stays fair.
     */
    fullEaseRounds: 3,
    normalFromRound: 11,
    /** At full ease: extra seconds on top of bots.graceSeconds before bots may hunt you... */
    extraGraceSeconds: 30,
    /** ...their build-up to full aggression takes this many times longer... */
    rampMul: 2,
    /** ...they never get more aggressive toward you than this (0 to 1)... */
    maxAggression: 0.5,
    /** ...they skip their safety check this many times as often, so they blunder into you more... */
    carelessMul: 3,
    /** ...and they steer clear of your head within this many pixels, whatever your size, so their bodies cross your path less. */
    playerBerth: 260,
  },
  death: {
    /** Real seconds of slow motion at the moment of death. */
    slowMoSeconds: 0.8,
    /** How slow: sim speed during the slow motion. */
    slowMoScale: 0.25,
  },
  reclaim: {
    /** You become a ghost for this long after dying. */
    seconds: 4,
    /** Ghost speed and turning, relative to a normal snake. */
    speedMul: 1.5,
    turnMul: 2.2,
    /** Collect this share of your death orbs (by value) to come back. */
    orbFraction: 0.4,
    /** Revive with this share of the mass you died with. */
    reviveMassFraction: 0.5,
    /** How close the ghost must get to collect one of its orbs, and how far it pulls them in from. */
    reachRadius: 28,
    magnetRadius: 170,
    /** How fast your own orbs rush to you once the ghost is that close. */
    pullSpeed: 480,
  },
  card: {
    /** Ignore Space/Enter for a moment so a held key does not skip the card. */
    keyGraceSeconds: 0.25,
  },
  shield: {
    /** How long the Phase Shield lasts for the player once picked up. */
    playerSeconds: 15,
    /** How long it lasts for a bot: short, so the player still gets most of the benefit. */
    botSeconds: 6,
    /** The first shield of the round appears this far in. */
    firstSpawnSeconds: 5,
    /** How long after the last active shield (anyone's) ends before the next one appears. Never during Sudden Death. */
    respawnSeconds: 10,
    /** When Sudden Death starts, one pickup appears at the arena centre (the only one in Sudden Death). false: none at all. */
    suddenDeathCentre: true,
    /**
     * While shielded, the wall bounces you back instead of killing you (Sudden Death too). The new heading points at
     * least this many degrees inward, so a near-parallel scrape still turns you away, and no second bounce (ripple,
     * sound) can follow for bounceCooldown seconds.
     */
    bounceMinDegrees: 25,
    bounceCooldown: 0.15,
    /** The last stretch of the shield where it flickers to warn it is about to end. */
    flickerSeconds: 0.75,
    /** The last stretch where the HUD pill and the bubble border flicker rapidly, faster than flickerSeconds. */
    rapidFlickerSeconds: 2,
    /** If it expires while still overlapping a body, this much time to slide clear before normal rules resume. */
    graceSeconds: 0.35,
    /** Size of the hexagon pickup as a multiple of an ordinary orb's drawn size. */
    pickupScale: 2.2,
    /** How close a head must get to the pickup to activate it. */
    reach: 16,
    /** The active bubble's radius as a multiple of the head's drawn radius. */
    bubbleScale: 3,
    /** The bubble's translucent fill, 0 to 1. */
    bubbleFillAlpha: 0.15,
    /** The bubble border's width in screen pixels (at zoom 1) and how fast it pulses, radians per second. */
    bubbleBorderWidth: 2,
    bubblePulseSpeed: 3,
    /** A bot only considers going for the shield within this distance, and only if no snake at least this much bigger is about as close. */
    botNoticeRange: 420,
    botRivalSizeRatio: 1.1,
    /** Chance per decision a bot that could reasonably detour for it does so: low, so players usually get there first. */
    botChance: 0.12,
  },
  pickups: {
    /** Every special pickup (shield, magnet, blade) spawns at least this far from the wall, as a share of the wall radius... */
    wallMargin: 0.08,
    /** ...clear of every snake's body by this many pixels... */
    bodyClearance: 60,
    /** ...and this far from another special pickup. */
    apart: 160,
    /** A pickup the shrinking Sudden Death wall comes within this share of the wall radius of moves to a new spot. */
    wallSafety: 0.04,
    /** How close a head must get to a magnet or blade pickup to take it. */
    reach: 18,
    /** The last stretch of a magnet or blade where it flickers to warn it is about to end. */
    flickerSeconds: 1.5,
    /** How long a pickup's name hangs next to it the first time it appears in a round. */
    explainSeconds: 4,
  },
  magnet: {
    /** Seconds it lasts. Player only: bots never pick it up. */
    seconds: 6,
    /** The first one appears this far into a round; the next one this long after the last one ends. */
    firstSpawnSeconds: 12,
    respawnSeconds: 25,
    /** Food and death loot within this many pixels of your head are pulled in... */
    radius: 300,
    /** ...at this speed (pixels per second), a bit faster the closer they are, so they glide in smoothly. */
    pullSpeed: 300,
    pullBoost: 260,
    /** Size of the pickup as a multiple of an ordinary orb's drawn size. */
    pickupScale: 2,
  },
  blade: {
    /** Seconds it lasts. Player only: bots never pick it up. */
    seconds: 6,
    /** The first one appears this far into a round; the next one this long after the last one ends. Never in Sudden Death. */
    firstSpawnSeconds: 30,
    respawnSeconds: 35,
    /** A snake the blade slices drops loot worth this many times normal death loot (gold-tinted). */
    lootMul: 2,
    /** Size of the pickup as a multiple of an ordinary orb's drawn size. */
    pickupScale: 2.2,
  },
  /** The Daily Raid Boss: yesterday's champion's ghost, bigger and gold (see raid.ts). */
  raidBoss: {
    /** Thickness (drawn and hit) as a multiple of a normal snake of the same length. */
    scale: 1.5,
    /** Loot it drops when taken down, as a multiple of a normal death's. */
    lootMul: 3,
    /** Rounds a player must have finished before they meet it (0 would include the very first round). */
    minRoundsPlayed: 1,
  },
  /** "Living snakes": small touches that make snakes feel alive. Visual only; nothing here changes the simulation. */
  life: {
    /** Real seconds the screen holds still when you take a snake down, and when it is the Raid Boss. */
    hitStopKill: 0.07,
    hitStopBoss: 0.16,
    /** A swallowed orb travels down the body as a bulge: how long it takes to reach the tail. */
    bulgeSeconds: 0.75,
    /** Bulge width in body points, and how much wider the body gets at its peak (small orbs, loot). */
    bulgeWidth: 3,
    bulgeSmall: 0.14,
    bulgeBig: 0.3,
    /** Orb value from which a bulge is the big one. */
    bulgeBigFrom: 2.5,
    /** At most this many bulges on one snake at once (more meals are just not drawn). */
    bulgeMax: 3,
    /** Eyes look at a snake head this close (world units), else where the snake is turning. */
    lookRange: 380,
    /** How far the pupils move, in eye-texture pixels (the eye is 5 px wide), and how quickly they follow. */
    pupilShift: 2.2,
    lookEase: 9,
  },
} as const;
