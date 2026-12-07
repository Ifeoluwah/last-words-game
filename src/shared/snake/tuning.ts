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
    /** Kept away from the wall by this much when picking a spawn spot, as a share of the current wall radius. */
    wallMargin: 0.08,
    /** Clear of every snake's body by at least this many pixels when picking a spawn spot. */
    bodyClearance: 60,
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
  firefly: {
    /** How many are out at once. */
    count: 3,
    /** How long one lasts before it fades away on its own. */
    lifeSeconds: 6,
    /** The last stretch of its life where it flickers to warn it is about to go. */
    flickerSeconds: 1.5,
    /** How long, after one is gone (eaten or faded out), before a new one takes its place. */
    respawnSeconds: 3,
    /** How slowly it drifts, in pixels per second (about a tenth of a snake's base speed: easy to catch up to). */
    driftSpeed: 18,
    /** How much it wanders off its heading, radians per second: enough to look alive, not enough to flee. */
    wander: 0.6,
    /** Length gained for eating one. */
    growth: 10,
    /** How close a head must get to catch it. */
    reach: 14,
    /** Share of spawns placed near the player (within playerRange) rather than anywhere on the field. Only matters when a player is in the round. */
    nearPlayerChance: 0.7,
    /** "Near the player" is within this many pixels when nearPlayerChance applies. */
    playerRange: 420,
    /** Kept away from the wall by this much when picking a spawn spot, as a share of the current wall radius. */
    wallMargin: 0.1,
    /** A bot only goes for a firefly within this distance, and even then only sometimes (see botChance). */
    botNoticeRange: 260,
    botChance: 0.12,
  },
} as const;
