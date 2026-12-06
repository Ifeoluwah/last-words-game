/** Every tunable number for Viper Rush lives here. World units are pixels at zoom 1. */
export const DT = 1 / 60;

export const ARENA_R = 1000;
export const SNAKES_TOTAL = 16;

export const START_MASS = 10;
export const MAX_MASS = 900;

export const BASE_SPEED = 170;
export const BOOST_MUL = 1.7;
export const BOOST_DRAIN = 2; // mass per second

export const LUNGE_MUL = 2.8;
export const LUNGE_TIME = 0.25;
export const LUNGE_COST = 5;
export const LUNGE_COOLDOWN = 3.5;

/** Everyone shares one turn rate: no instant 180s. Radians per second. */
export const TURN_RATE = 3.6;
export const BOOST_TURN_MUL = 0.85;
export const LUNGE_TURN_MUL = 0.5;

export const SEG_SPACING = 8;

/** Spawns and respawns land inside this share of the current arena radius, so nobody spawns next to the wall. */
export const SPAWN_ZONE = 0.6;
export const ROUND_SECONDS = 180;
export const SUDDEN_DEATH_SECONDS = 45;
export const WALL_MIN_FRACTION = 0.55;

export const HOT_STARTS = [20, 65, 110] as const;
export const HOT_DURATION = 20;
export const HOT_RADIUS = 170;
export const HOT_MULTIPLIER = 2;

export const AMBIENT_ORBS = 250;
export const MAX_ORBS = 900;
export const ORB_REACH = 6;
export const MAGNET_RADIUS = 95;
export const MAGNET_SPEED = 170;
/** Ordinary orbs curve toward a head that is this much closer than its body radius, more strongly the closer it is. */
export const ORB_MAGNET_RADIUS = 38;
export const ORB_MAGNET_SPEED = 90;

/** Share of a dead snake's mass that drops as loot. */
export const LOOT_FRACTION = 0.75;
export const HEAD_WIN_RATIO = 1.2;

/** A dead bot stays out this long. Fresh bots are the easiest kills, so a short wait lets a good player farm them. */
export const BOT_RESPAWN_SECONDS = 6;

/** The drawn head is this much bigger than the body radius. The renderer and the hit radii both use it. */
export const HEAD_VISUAL = 1.075;

/** Mass -> body radius. */
export const radiusFor = (mass: number): number => 7 + 0.55 * Math.sqrt(mass);
/** Mass -> body length in world units. */
export const lengthFor = (mass: number): number => 50 + 4 * mass;
