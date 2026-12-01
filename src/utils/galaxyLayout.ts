import { GROUP_TOKENS } from '../constants/designTokens';
import {
  FriendGroup,
  FriendNode,
  FriendshipLink,
  Vector3Tuple,
} from '../types/galaxy';

/** Golden angle in radians for aesthetically balanced spherical star scatter */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Simple deterministic hash from string -> [0, 1) float */
function seededRandom(seedStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 10000) / 10000;
}

/** Euclidean distance between two 3D points */
export function distance3D(a: Vector3Tuple, b: Vector3Tuple): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Computes an organic 3D coordinate inside the friend's constellation sector.
 * Uses spherical golden-angle distribution around the group centroid with
 * collision avoidance against existing stars.
 */
export function computeStarPosition(
  group: FriendGroup,
  indexInGroup: number,
  seedKey: string,
  existingFriends: FriendNode[] = []
): Vector3Tuple {
  const center = GROUP_TOKENS[group].sectorCenter;
  const r1 = seededRandom(`${seedKey}-r1`);
  const r2 = seededRandom(`${seedKey}-r2`);
  const r3 = seededRandom(`${seedKey}-r3`);

  // Expanding shell radius so larger constellations breathe naturally
  const baseRadius = 7.5 + Math.sqrt(indexInGroup + 1) * 4.4 + r1 * 3.5;
  const theta = (indexInGroup + 1) * GOLDEN_ANGLE + r2 * 0.85;
  const yRatio = Math.max(-0.88, Math.min(0.88, ((indexInGroup % 7) - 3) * 0.24 + (r3 - 0.5) * 0.55));
  const planarRadius = Math.sqrt(Math.max(0.1, 1 - yRatio * yRatio)) * baseRadius;

  let candidate: Vector3Tuple = [
    Number((center[0] + Math.cos(theta) * planarRadius).toFixed(2)),
    Number((center[1] + yRatio * baseRadius * 0.82).toFixed(2)),
    Number((center[2] + Math.sin(theta) * planarRadius).toFixed(2)),
  ];

  // Gentle repulsion pass so two stars never overlap too closely
  for (let attempt = 0; attempt < 6; attempt++) {
    const tooClose = existingFriends.some(
      (f) => distance3D(f.position, candidate) < 5.2
    );
    if (!tooClose) break;
    candidate = [
      Number((candidate[0] + (seededRandom(`${seedKey}-x-${attempt}`) - 0.5) * 7.5).toFixed(2)),
      Number((candidate[1] + (seededRandom(`${seedKey}-y-${attempt}`) - 0.5) * 6.5).toFixed(2)),
      Number((candidate[2] + (seededRandom(`${seedKey}-z-${attempt}`) - 0.5) * 7.5).toFixed(2)),
    ];
  }

  return candidate;
}

/**
 * Generates automatic constellation links from a newly added star to its closest
 * 2 stars in the same group (or closest star overall if first in group).
 */
export function generateAutoLinksForFriend(
  newFriend: FriendNode,
  existingFriends: FriendNode[],
  explicitTargetIds?: string[]
): FriendshipLink[] {
  if (existingFriends.length === 0) return [];

  let targetIds: string[] = [];

  if (explicitTargetIds && explicitTargetIds.length > 0) {
    targetIds = explicitTargetIds.filter((id) => id !== newFriend.id);
  } else {
    const sameGroup = existingFriends
      .filter((f) => f.group === newFriend.group && f.id !== newFriend.id)
      .sort(
        (a, b) =>
          distance3D(newFriend.position, a.position) -
          distance3D(newFriend.position, b.position)
      );

    if (sameGroup.length > 0) {
      targetIds = sameGroup.slice(0, Math.min(2, sameGroup.length)).map((f) => f.id);
    } else {
      // First star in this constellation: bridge lightly to nearest star in galaxy
      const nearestAny = [...existingFriends].sort(
        (a, b) =>
          distance3D(newFriend.position, a.position) -
          distance3D(newFriend.position, b.position)
      )[0];
      if (nearestAny) targetIds = [nearestAny.id];
    }
  }

  return targetIds.map((targetId, idx) => ({
    id: `link-${newFriend.id}-${targetId}`,
    sourceId: newFriend.id,
    targetId,
    strength: idx === 0 ? 0.9 : 0.68,
  }));
}

/**
 * Re-computes fresh orbital coordinates for all existing friends using a new cosmic seed,
 * preserving every friend's metadata and friendship connections.
 */
export function reshuffleConstellationPositions(
  friends: FriendNode[],
  cosmicSeed: number
): FriendNode[] {
  const placed: FriendNode[] = [];
  const groupCounters: Record<FriendGroup, number> = {
    school: 0,
    college: 0,
    hometown: 0,
  };

  for (const friend of friends) {
    const idx = groupCounters[friend.group]++;
    const position = computeStarPosition(
      friend.group,
      idx,
      `${friend.id}-seed-${cosmicSeed}`,
      placed
    );
    const updated = { ...friend, position };
    placed.push(updated);
  }

  return placed;
}

/**
 * Initial curated constellation dataset with 14 authentic stars across
 * School, College, and Hometown, plus cross-constellation friendship bridges.
 */
export function createInitialGalaxyDataset(): {
  friends: FriendNode[];
  links: FriendshipLink[];
} {
  const seedSpecs: Array<{
    id: string;
    name: string;
    group: FriendGroup;
    magnitude: number;
    note: string;
  }> = [
    // School Constellation (Amber Gold)
    {
      id: 'fr-maya',
      name: 'Maya Lin',
      group: 'school',
      magnitude: 5,
      note: 'AP Physics lab partner & rooftop meteor shower crew',
    },
    {
      id: 'fr-liam',
      name: 'Liam O’Connor',
      group: 'school',
      magnitude: 4,
      note: 'Varsity track captain & cassette mixtape trades',
    },
    {
      id: 'fr-priya',
      name: 'Priya Nair',
      group: 'school',
      magnitude: 4,
      note: 'Yearbook photography & after-school sketchbooks',
    },
    {
      id: 'fr-ethan',
      name: 'Ethan Brooks',
      group: 'school',
      magnitude: 3,
      note: 'Garage band drummer & robotics finals',
    },
    {
      id: 'fr-chloe',
      name: 'Chloe Morales',
      group: 'school',
      magnitude: 3,
      note: 'Drama club stage lights & winter roadtrip',
    },

    // College Constellation (Celestial Cyan)
    {
      id: 'fr-sora',
      name: 'Sora Takahashi',
      group: 'college',
      magnitude: 5,
      note: '2 AM hackathon teammate & espresso observatory talks',
    },
    {
      id: 'fr-julian',
      name: 'Julian Vance',
      group: 'college',
      magnitude: 5,
      note: 'Freshman hall neighbor turned lifelong co-conspirator',
    },
    {
      id: 'fr-amara',
      name: 'Amara Okafor',
      group: 'college',
      magnitude: 4,
      note: 'Astrophysics elective & botanical garden study sessions',
    },
    {
      id: 'fr-devon',
      name: 'Devon Park',
      group: 'college',
      magnitude: 4,
      note: 'Campus radio DJ & vinyl crate digging',
    },
    {
      id: 'fr-elena',
      name: 'Elena Rostova',
      group: 'college',
      magnitude: 3,
      note: 'Architecture studio critiques & sunrise cycling',
    },

    // Hometown Constellation (Nebula Violet)
    {
      id: 'fr-noah',
      name: 'Noah Alvarez',
      group: 'hometown',
      magnitude: 5,
      note: 'Grew up two houses down — summer treehouse architect',
    },
    {
      id: 'fr-hannah',
      name: 'Hannah Kim',
      group: 'hometown',
      magnitude: 4,
      note: 'Lake dock stargazing & holiday diner traditions',
    },
    {
      id: 'fr-marcus',
      name: 'Marcus Reid',
      group: 'hometown',
      magnitude: 4,
      note: 'Cul-de-sac street hockey & first cross-state drive',
    },
    {
      id: 'fr-zoe',
      name: 'Zoe Lindqvist',
      group: 'hometown',
      magnitude: 3,
      note: 'Local bookshop barista & autumn trail hikes',
    },
  ];

  const friends: FriendNode[] = [];
  const groupCount: Record<FriendGroup, number> = {
    school: 0,
    college: 0,
    hometown: 0,
  };

  for (const spec of seedSpecs) {
    const idx = groupCount[spec.group]++;
    const position = computeStarPosition(spec.group, idx, spec.id, friends);
    friends.push({
      id: spec.id,
      name: spec.name,
      group: spec.group,
      magnitude: spec.magnitude,
      note: spec.note,
      position,
      createdAt: new Date(Date.now() - (15 - friends.length) * 86400000).toISOString(),
    });
  }

  // Rich constellation lines: intra-group geometry + meaningful cross-group bridges
  const pairs: Array<[string, string, number]> = [
    // School Auriga Solis constellation
    ['fr-maya', 'fr-liam', 0.95],
    ['fr-maya', 'fr-priya', 0.9],
    ['fr-liam', 'fr-ethan', 0.8],
    ['fr-priya', 'fr-chloe', 0.82],
    ['fr-ethan', 'fr-chloe', 0.65],

    // College Cygnus Nova constellation
    ['fr-sora', 'fr-julian', 0.96],
    ['fr-sora', 'fr-amara', 0.88],
    ['fr-julian', 'fr-devon', 0.84],
    ['fr-amara', 'fr-elena', 0.78],
    ['fr-devon', 'fr-elena', 0.72],

    // Hometown Lyra Domus constellation
    ['fr-noah', 'fr-hannah', 0.95],
    ['fr-noah', 'fr-marcus', 0.88],
    ['fr-hannah', 'fr-zoe', 0.82],
    ['fr-marcus', 'fr-zoe', 0.7],

    // Cross-constellation bridges (friends who bridged eras!)
    ['fr-maya', 'fr-sora', 0.78],     // School friend went to same College
    ['fr-noah', 'fr-liam', 0.82],     // Hometown neighbor in High School
    ['fr-hannah', 'fr-julian', 0.74], // Hometown & College summer trip
    ['fr-priya', 'fr-amara', 0.68],   // Art & Astrophysics collab
  ];

  const links: FriendshipLink[] = pairs.map(([sourceId, targetId, strength]) => ({
    id: `link-${sourceId}-${targetId}`,
    sourceId,
    targetId,
    strength,
  }));

  return { friends, links };
}
