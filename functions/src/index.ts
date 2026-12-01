import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();

interface Position {
  x: number;
  y: number;
  z: number;
}

interface FriendNode {
  id: string;
  name: string;
  group: 'school' | 'college' | 'hometown';
  magnitude: number;
  note?: string;
  position: Position;
  createdAt: string;
}

interface FriendshipLink {
  id: string;
  sourceId: string;
  targetId: string;
  strength: number;
}

interface GalaxyData {
  stars: FriendNode[];
  links: FriendshipLink[];
  createdAt: string;
}

interface CollisionRequest {
  requesterGalaxyId: string;
  mode: 'collide' | 'claim';
  ownerName: string;
}

// Generate a unique galaxy ID (short, URL-friendly)
function generateGalaxyId(): string {
  const chars = 'abcdefghkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ1234567890';
  let id = '';
  for (let i = 0; i < 8; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return id;
}

// Get or create galaxy ID for user
function getUserGalaxyId(userId: string): string {
  return `galaxy_${userId}`;
}

// HTTP endpoint: Create shareable galaxy session
export const createGalaxySession = functions.https.onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = req.headers.authorization?.split('Bearer ')[1];
  if (!auth) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const token = await admin.auth().verifyIdToken(auth);
    const userId = token.uid;
    const { mode = 'collide', ownerName } = req.body;

    const galaxyId = getUserGalaxyId(userId);
    const sessionRef = db.collection('galaxySessions').doc(galaxyId);

    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      // Create initial session
      const now = admin.firestore.Timestamp.now();
      await sessionRef.set({
        sessionId: galaxyId,
        ownerId: userId,
        ownerName: ownerName || 'Anonymous',
        mode,
        createdAt: now,
        updatedAt: now,
        starCount: 0,
        active: true
      });
    }

    return res.json({
      sessionId: galaxyId,
      ownerName: ownerName || 'Anonymous',
      mode,
      shareUrl: `https://yourdomain.com/galaxy?session=${galaxyId}`
    });
  } catch (error) {
    console.error('createGalaxySession error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// HTTP endpoint: Get galaxy data by session ID
export const getGalaxyBySession = functions.https.onRequest(async (req, res) => {
  try {
    const { sessionId } = req.query;

    if (!sessionId || typeof sessionId !== 'string') {
      return res.status(400).json({ error: 'Missing sessionId' });
    }

    const sessionRef = db.collection('galaxySessions').doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const data = sessionDoc.data();

    // Fetch galaxy data
    const galaxyRef = db.collection('galaxies').doc(sessionId);
    const galaxyDoc = await galaxyRef.get();

    if (!galaxyDoc.exists) {
      return res.json({
        session: { sessionId, ownerName: data!.ownerName, mode: data!.mode },
        stars: [],
        links: [],
        mutualConnections: []
      });
    }

    const galaxyData = galaxyDoc.data() as GalaxyData;

    // Return galaxy with connection info
    return res.json({
      session: {
        sessionId,
        ownerName: data!.ownerName,
        mode: data!.mode
      },
      stars: galaxyData.stars,
      links: galaxyData.links
    });
  } catch (error) {
    console.error('getGalaxyBySession error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// HTTP endpoint: Initiate collision/claim
export const initiateGalaxyInteraction = functions.https.onCall(async (data, context) => {
  const { sessionId, mode, memory } = data;
  const userId = context.auth?.uid;

  if (!userId) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  if (!sessionId || !mode) {
    throw new functions.https.HttpsError('invalid-argument', 'Missing required fields');
  }

  const myGalaxyId = getUserGalaxyId(userId);
  const myGalaxyRef = db.collection('galaxies').doc(myGalaxyId);
  const theirGalaxyRef = db.collection('galaxies').doc(sessionId);

  // Fetch both galaxies
  const [myGalaxySnap, theirGalaxySnap] = await Promise.all([
    myGalaxyRef.get(),
    theirGalaxyRef.get()
  ]);

  const myGalaxy = myGalaxySnap.exists ? (myGalaxySnap.data() as GalaxyData) : { stars: [], links: [], createdAt: '' };
  const theirGalaxy = theirGalaxySnap.exists ? (theirGalaxySnap.data() as GalaxyData) : { stars: [], links: [], createdAt: '' };

  // Find mutual connections
  const myStarIds = new Set(myGalaxy.stars.map(s => s.id));
  const theirStarIds = new Set(theirGalaxy.stars.map(s => s.id));
  const mutualConnections: string[] = [];

  // Find friends that are connected in both galaxies
  const myConnections = new Set<string>();
  const theirConnections = new Set<string>();

  myGalaxy.links.forEach(link => {
    myConnections.add(link.sourceId);
    myConnections.add(link.targetId);
  });

  theirGalaxy.links.forEach(link => {
    theirConnections.add(link.sourceId);
    theirConnections.add(link.targetId);
  });

  myConnections.forEach(id => {
    if (theirConnections.has(id)) {
      mutualConnections.push(id);
    }
  });

  if (mode === 'claim') {
    // Create claim request
    const claimRef = db.collection('galaxyClaims').doc(`${userId}_${sessionId}`);
    await claimRef.set({
      claimId: claimRef.id,
      requesterId: userId,
      requesterGalaxyId: myGalaxyId,
      targetSessionId: sessionId,
      memory: memory || '',
      status: 'pending',
      createdAt: admin.firestore.Timestamp.now()
    });

    return { success: true, type: 'claim', claimId: claimRef.id };
  }

  if (mode === 'collide') {
    // Create collision request
    const collisionRef = db.collection('galaxyCollisions').doc();
    const collisionId = collisionRef.id;

    await collisionRef.set({
      collisionId,
      requesterId: userId,
      requesterGalaxyId: myGalaxyId,
      targetSessionId: sessionId,
      mutualConnections,
      status: 'pending',
      createdAt: admin.firestore.Timestamp.now()
    });

    return { success: true, type: 'collide', collisionId };
  }

  throw new functions.https.HttpsError('invalid-argument', 'Invalid mode');
});

// HTTP endpoint: Accept collision/claim
export const acceptGalaxyInteraction = functions.https.onCall(async (data, context) => {
  const { collisionId } = data;
  const userId = context.auth?.uid;

  if (!userId) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const myGalaxyId = getUserGalaxyId(userId);
  const collisionRef = db.collection('galaxyCollisions').doc(collisionId);
  const claimRef = db.collection('galaxyClaims').doc(collisionId);

  // Check if collision or claim exists
  const collisionSnap = await collisionRef.get();
  const claimSnap = await claimRef.get();

  if (collisionSnap.exists) {
    const collisionData = collisionSnap.data()!;
    if (collisionData.targetSessionId !== myGalaxyId) {
      throw new functions.https.HttpsError('failed-precondition', 'Not your collision');
    }

    const theirGalaxyRef = db.collection('galaxies').doc(collisionData.requesterGalaxyId);
    const myGalaxyRef = db.collection('galaxies').doc(myGalaxyId);

    const [theirGalaxySnap, myGalaxySnap] = await Promise.all([
      theirGalaxyRef.get(),
      myGalaxyRef.get()
    ]);

    const theirGalaxy = theirGalaxySnap.exists ? (theirGalaxySnap.data() as GalaxyData) : { stars: [], links: [] };
    const myGalaxy = myGalaxySnap.exists ? (myGalaxySnap.data() as GalaxyData) : { stars: [], links: [] };

    // Merge galaxies
    const mergedStars: FriendNode[] = [];
    const mergedLinks: FriendshipLink[] = [];

    // Add all stars
    const starIdMap = new Map<string, boolean>();
    [...theirGalaxy.stars, ...myGalaxy.stars].forEach(star => {
      if (!starIdMap.has(star.id)) {
        mergedStars.push(star);
        starIdMap.set(star.id, true);
      }
    });

    // Add links
    const linkSet = new Set<string>();
    [...theirGalaxy.links, ...myGalaxy.links].forEach(link => {
      const linkKey = `${link.sourceId}-${link.targetId}`;
      if (!linkSet.has(linkKey)) {
        mergedLinks.push(link);
        linkSet.add(linkKey);
      }
    });

    // Create bridge stars for mutual connections
    const bridgeStars: BridgeStar[] = [];
    collisionData.mutualConnections.forEach((starId: string) => {
      const myStar = myGalaxy.stars.find(s => s.id === starId);
      const theirStar = theirGalaxy.stars.find(s => s.id === starId);

      if (myStar && theirStar) {
        const bridge: BridgeStar = {
          id: `bridge_${starId}`,
          name: `${myStar.name} • ${theirStar.name}`,
          group: myStar.group,
          magnitude: Math.min(myStar.magnitude, theirStar.magnitude) + 0.5,
          note: `Connected to ${myStar.name} and ${theirStar.name}`,
          position: [
            (myStar.position.x + theirStar.position.x) / 2,
            (myStar.position.y + theirStar.position.y) / 2 + 5,
            (myStar.position.z + theirStar.position.z) / 2
          ] as Position,
          createdAt: new Date().toISOString(),
          isBridgeStar: true,
          sourceGalaxyId: collisionData.requesterGalaxyId,
          targetGalaxyId: myGalaxyId,
          bridgeLabel: `You are connected through ${myStar.name}`
        };
        bridgeStars.push(bridge);
        mergedStars.push(bridge as FriendNode);
      }
    });

    // Save merged galaxy
    const mergedGalaxy: GalaxyData = {
      stars: mergedStars,
      links: mergedLinks,
      createdAt: new Date().toISOString()
    };

    await myGalaxyRef.set(mergedGalaxy, { merge: true });

    // Update collision status
    await collisionRef.update({
      status: 'completed',
      completedAt: admin.firestore.Timestamp.now(),
      mergedStars: mergedStars.length,
      bridgeStars: bridgeStars.length
    });

    return {
      success: true,
      type: 'collide',
      mergedData: {
        stars: mergedStars,
        links: mergedLinks,
        bridgeStars
      }
    };
  }

  if (claimSnap.exists) {
    const claimData = claimSnap.data()!;
    if (claimData.targetSessionId !== myGalaxyId) {
      throw new functions.https.HttpsError('failed-precondition', 'Not your claim');
    }

    // Add claim star
    const targetGalaxyRef = db.collection('galaxies').doc(sessionId);
    const targetGalaxySnap = await targetGalaxyRef.get();
    const targetGalaxy = targetGalaxySnap.exists ? (targetGalaxySnap.data() as GalaxyData) : { stars: [], links: [] };

    const claimStar: FriendNode = {
      id: `claimed_${Date.now()}`,
      name: claimData.memory || 'New Star',
      group: targetGalaxy.stars[0]?.group || 'school',
      magnitude: 3,
      note: claimData.memory,
      position: targetGalaxy.stars.length > 0
        ? {
            x: targetGalaxy.stars[0].position.x + (Math.random() - 0.5) * 20,
            y: targetGalaxy.stars[0].position.y + 10,
            z: targetGalaxy.stars[0].position.z + (Math.random() - 0.5) * 20
          }
        : { x: 0, y: 0, z: 0 },
      createdAt: new Date().toISOString()
    };

    const updatedGalaxy: GalaxyData = {
      stars: [...targetGalaxy.stars, claimStar],
      links: targetGalaxy.links,
      createdAt: new Date().toISOString()
    };

    await targetGalaxyRef.set(updatedGalaxy, { merge: true });

    await claimRef.update({
      status: 'completed',
      completedAt: admin.firestore.Timestamp.now()
    });

    return {
      success: true,
      type: 'claim',
      newStar: claimStar
    };
  }

  throw new functions.https.HttpsError('not-found', 'Interaction not found');
});

interface Position {
  x: number;
  y: number;
  z: number;
}

interface BridgeStar extends FriendNode {
  isBridgeStar: true;
  sourceGalaxyId?: string;
  targetGalaxyId?: string;
  memory?: string;
  bridgeLabel?: string;
}