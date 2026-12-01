/**
 * Galaxy Collision API Service
 *
 * Provides real-time multiplayer galaxy collision and claim functionality.
 * Falls back to local simulation when backend is unavailable.
 */

import {
  FriendNode,
  FriendshipLink,
  GalaxyGraphData,
  BridgeFriendNode,
  GalaxySession,
  Vector3Tuple,
} from '../types/galaxy';
import { db, functions, getOrCreateUserId } from '../config/firebase';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

const GALAXIES_COLLECTION = 'galaxies';
const SESSIONS_COLLECTION = 'galaxySessions';
const COLLISIONS_COLLECTION = 'galaxyCollisions';
const CLAIMS_COLLECTION = 'galaxyClaims';

interface GalaxyData {
  stars: FriendNode[];
  links: FriendshipLink[];
  createdAt: string;
}

export async function createGalaxySession(
  mode: 'collide' | 'claim' = 'collide',
  ownerName: string
): Promise<GalaxySession> {
  const userId = await getOrCreateUserId();
  const userGalaxyId = `galaxy_${userId}`;

  const sessionRef = doc(db, SESSIONS_COLLECTION, userGalaxyId);
  const sessionSnap = await getDoc(sessionRef);

  if (!sessionSnap.exists()) {
    const now = serverTimestamp();
    await setDoc(sessionRef, {
      sessionId: userGalaxyId,
      ownerId: userId,
      ownerName,
      mode,
      createdAt: now,
      updatedAt: now,
      starCount: 0,
      active: true
    });
  }

  const galaxyRef = doc(db, GALAXIES_COLLECTION, userGalaxyId);
  const galaxySnap = await getDoc(galaxyRef);

  if (!galaxySnap.exists()) {
    await setDoc(galaxyRef, {
      stars: [],
      links: [],
      createdAt: new Date().toISOString()
    });
  }

  return {
    sessionId: userGalaxyId,
    ownerName,
    friendCount: 0,
    mode
  };
}

export async function fetchGalaxyBySessionId(sessionId: string): Promise<{
  session: { sessionId: string; ownerName: string; mode: string };
  stars: FriendNode[];
  links: FriendshipLink[];
} | null> {
  const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
  const sessionSnap = await getDoc(sessionRef);

  if (!sessionSnap.exists()) {
    return null;
  }

  const sessionData = sessionSnap.data();

  const galaxyRef = doc(db, GALAXIES_COLLECTION, sessionId);
  const galaxySnap = await getDoc(galaxyRef);

  const galaxyData: GalaxyData = galaxySnap.exists()
    ? (galaxySnap.data() as GalaxyData)
    : { stars: [], links: [], createdAt: '' };

  return {
    session: {
      sessionId,
      ownerName: sessionData.ownerName || 'Unknown',
      mode: sessionData.mode || 'collide'
    },
    stars: galaxyData.stars,
    links: galaxyData.links
  };
}

export async function initiateGalaxyCollision(
  sessionId: string,
  mode: 'collide' | 'claim',
  memory?: string
): Promise<{ success: boolean; type: 'collide' | 'claim'; collisionId?: string; claimId?: string }> {
  await getOrCreateUserId();

  try {
    const initiateFn = httpsCallable(functions, 'initiateGalaxyInteraction');
    const result = await initiateFn({
      sessionId,
      mode,
      memory
    });

    return result.data as { success: boolean; type: 'collide' | 'claim'; collisionId?: string; claimId?: string };
  } catch (error) {
    console.error('initiateGalaxyCollision error:', error);
    return { success: false, type: mode };
  }
}

export async function acceptGalaxyCollision(
  collisionId: string
): Promise<{
  success: boolean;
  type: 'collide' | 'claim';
  mergedData?: {
    stars: (FriendNode | BridgeFriendNode)[];
    links: FriendshipLink[];
    bridgeStars: BridgeFriendNode[];
  };
  newStar?: FriendNode;
}> {
  await getOrCreateUserId();

  try {
    const acceptFn = httpsCallable(functions, 'acceptGalaxyInteraction');
    const result = await acceptFn({ collisionId });

    return result.data as {
      success: boolean;
      type: 'collide' | 'claim';
      mergedData?: {
        stars: (FriendNode | BridgeFriendNode)[];
        links: FriendshipLink[];
        bridgeStars: BridgeFriendNode[];
      };
      newStar?: FriendNode;
    };
  } catch (error) {
    console.error('acceptGalaxyCollision error:', error);
    return { success: false, type: 'collide' };
  }
}

export async function getPendingInteractions(): Promise<Array<{
  type: 'collide' | 'claim';
  id: string;
  from: { name: string; sessionId: string };
  fromGalaxy: { stars: FriendNode[]; links: FriendshipLink[] };
  memory?: string;
  mutualConnections: string[];
  timestamp: Date;
}> | null> {
  const userId = await getOrCreateUserId();
  const myGalaxyId = `galaxy_${userId}`;

  try {
    const collisionsSnap = await getDocs(
      query(collection(db, COLLISIONS_COLLECTION), where('targetSessionId', '==', myGalaxyId))
    );
    const claimsSnap = await getDocs(
      query(collection(db, CLAIMS_COLLECTION), where('targetSessionId', '==', myGalaxyId))
    );

    const results: Array<{
      type: 'collide' | 'claim';
      id: string;
      from: { name: string; sessionId: string };
      fromGalaxy: { stars: FriendNode[]; links: FriendshipLink[] };
      memory?: string;
      mutualConnections: string[];
      timestamp: Date;
    }> = [];

    // Process collisions
    for (const collisionDoc of collisionsSnap.docs) {
      const data = collisionDoc.data() as any;
      if (data.status !== 'pending') continue;

      const fromGalaxySnap = await getDoc(doc(db, GALAXIES_COLLECTION, data.requesterGalaxyId));

      let fromGalaxy = { stars: [] as FriendNode[], links: [] as FriendshipLink[] };
      if (fromGalaxySnap.exists()) {
        const fd = fromGalaxySnap.data() as GalaxyData;
        fromGalaxy = { stars: fd.stars, links: fd.links };
      }

      const fromSessionSnap = await getDoc(doc(db, SESSIONS_COLLECTION, data.requesterGalaxyId));
      const fromName = fromSessionSnap.exists() ? fromSessionSnap.data().ownerName : 'Unknown';

      results.push({
        type: 'collide',
        id: collisionDoc.id,
        from: { name: fromName, sessionId: data.requesterGalaxyId },
        fromGalaxy,
        mutualConnections: data.mutualConnections || [],
        timestamp: data.createdAt?.toDate() || new Date()
      });
    }

    // Process claims
    for (const claimDoc of claimsSnap.docs) {
      const data = claimDoc.data() as any;
      if (data.status !== 'pending') continue;

      const fromGalaxySnap = await getDoc(doc(db, GALAXIES_COLLECTION, data.requesterGalaxyId));
      let fromGalaxy = { stars: [] as FriendNode[], links: [] as FriendshipLink[] };
      if (fromGalaxySnap.exists()) {
        const fd = fromGalaxySnap.data() as GalaxyData;
        fromGalaxy = { stars: fd.stars, links: fd.links };
      }

      const fromSessionSnap = await getDoc(doc(db, SESSIONS_COLLECTION, data.requesterGalaxyId));
      const fromName = fromSessionSnap.exists() ? fromSessionSnap.data().ownerName : 'Unknown';

      results.push({
        type: 'claim',
        id: claimDoc.id,
        from: { name: fromName, sessionId: data.requesterGalaxyId },
        fromGalaxy,
        memory: data.memory,
        mutualConnections: [],
        timestamp: data.createdAt?.toDate() || new Date()
      });
    }

    return results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()) || null;
  } catch (error) {
    console.error('getPendingInteractions error:', error);
    return null;
  }
}

export async function cancelInteraction(id: string, type: 'collide' | 'claim'): Promise<boolean> {
  if (type === 'collide') {
    const collisionRef = doc(db, COLLISIONS_COLLECTION, id);
    await updateDoc(collisionRef, { status: 'cancelled' });
  } else {
    const claimRef = doc(db, CLAIMS_COLLECTION, id);
    await updateDoc(claimRef, { status: 'cancelled' });
  }

  return true;
}

export async function syncGalaxyToFirebase(galaxyData: GalaxyGraphData): Promise<void> {
  const userId = await getOrCreateUserId();
  const myGalaxyId = `galaxy_${userId}`;

  const galaxyRef = doc(db, GALAXIES_COLLECTION, myGalaxyId);
  const sessionRef = doc(db, SESSIONS_COLLECTION, myGalaxyId);

  await setDoc(galaxyRef, {
    stars: galaxyData.friends,
    links: galaxyData.links,
    createdAt: new Date().toISOString()
  }, { merge: true });

  await updateDoc(sessionRef, {
    starCount: galaxyData.friends.length,
    updatedAt: serverTimestamp()
  });
}

export function positionVector(pos: { x: number; y: number; z: number }): Vector3Tuple {
  return [pos.x, pos.y, pos.z];
}