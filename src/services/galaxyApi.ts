/**
 * Friendship Galaxy — Modular API Service Layer (`galaxyApi.ts`)
 *
 * Ready to connect directly to a Python FastAPI or Flask backend by setting:
 *   VITE_API_BASE_URL=http://localhost:8000/api/v1
 *
 * Expected Python FastAPI Endpoints:
 *   - GET    /api/v1/galaxy                      -> GalaxyGraphData
 *   - POST   /api/v1/friends                     -> { friend: FriendNode, newLinks: FriendshipLink[] }
 *   - PUT    /api/v1/friends/{friend_id}/links   -> FriendshipLink[] (full updated links list)
 *   - DELETE /api/v1/friends/{friend_id}         -> { deletedId: string }
 *   - POST   /api/v1/galaxy/reshuffle            -> GalaxyGraphData
 *   - POST   /api/v1/galaxy/reset                -> GalaxyGraphData
 *
 * When `VITE_API_BASE_URL` is unset or unreachable, all methods transparently
 * execute against an identical local storage adapter so the frontend works standalone.
 */

import {
  CreateFriendPayload,
  FriendNode,
  FriendshipLink,
  GalaxyGraphData,
} from '../types/galaxy';
import {
  computeStarPosition,
  createInitialGalaxyDataset,
  generateAutoLinksForFriend,
  reshuffleConstellationPositions,
} from '../utils/galaxyLayout';

const STORAGE_KEY = 'friendship_galaxy_graph_v1';

/** Base URL for the Python backend API if configured in environment */
export const PYTHON_API_BASE_URL: string | undefined =
  import.meta.env.VITE_API_BASE_URL?.trim() || undefined;

/** Helper to read/initialize local persistence state */
function readLocalGraph(): { friends: FriendNode[]; links: FriendshipLink[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.friends) && Array.isArray(parsed.links)) {
        return { friends: parsed.friends, links: parsed.links };
      }
    }
  } catch (err) {
    console.warn('[galaxyApi] Failed to read localStorage, using seed dataset:', err);
  }

  const initial = createInitialGalaxyDataset();
  writeLocalGraph(initial.friends, initial.links);
  return initial;
}

/** Helper to persist graph state locally */
function writeLocalGraph(friends: FriendNode[], links: FriendshipLink[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ friends, links }));
  } catch (err) {
    console.warn('[galaxyApi] Failed to persist graph to localStorage:', err);
  }
}

/** Generic typed HTTP wrapper with timeout for Python backend requests */
async function requestPythonApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  if (!PYTHON_API_BASE_URL) {
    throw new Error('PYTHON_API_NOT_CONFIGURED');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const response = await fetch(`${PYTHON_API_BASE_URL}${endpoint}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      throw new Error(`Python API HTTP ${response.status}: ${response.statusText}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads the complete Friendship Galaxy graph (stars + constellation filaments).
 */
export async function fetchGalaxyGraph(): Promise<GalaxyGraphData> {
  if (PYTHON_API_BASE_URL) {
    try {
      const remoteData = await requestPythonApi<{
        friends: FriendNode[];
        links: FriendshipLink[];
      }>('/galaxy');
      return {
        friends: remoteData.friends,
        links: remoteData.links,
        source: 'python-api',
        lastSyncedAt: new Date().toISOString(),
      };
    } catch (err) {
      console.info('[galaxyApi] Python backend unreachable, falling back to local adapter.', err);
    }
  }

  const local = readLocalGraph();
  return {
    friends: local.friends,
    links: local.links,
    source: 'local-storage',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Adds a new friend star to the galaxy and creates constellation filaments.
 */
export async function addFriendStar(
  payload: CreateFriendPayload
): Promise<GalaxyGraphData> {
  if (PYTHON_API_BASE_URL) {
    try {
      await requestPythonApi('/friends', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return await fetchGalaxyGraph();
    } catch {
      // Fall back to local persistence seamlessly
    }
  }

  const current = readLocalGraph();
  const groupCount = current.friends.filter((f) => f.group === payload.group).length;
  const newId = `fr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const position = computeStarPosition(
    payload.group,
    groupCount,
    `${newId}-${payload.name}`,
    current.friends
  );

  const newFriend: FriendNode = {
    id: newId,
    name: payload.name.trim(),
    group: payload.group,
    magnitude: Math.max(1, Math.min(5, payload.magnitude)),
    note: payload.note?.trim() || undefined,
    position,
    createdAt: new Date().toISOString(),
  };

  const createdLinks = generateAutoLinksForFriend(
    newFriend,
    current.friends,
    payload.connectedFriendIds
  );

  const updatedFriends = [newFriend, ...current.friends];
  const updatedLinks = [...current.links, ...createdLinks];
  writeLocalGraph(updatedFriends, updatedLinks);

  return {
    friends: updatedFriends,
    links: updatedLinks,
    source: 'local-storage',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Updates the exact set of friend connections (filaments) for a specific star.
 * Allows users to link or unlink any two friends within or across constellations.
 */
export async function updateFriendConnections(
  friendId: string,
  connectedIds: string[]
): Promise<GalaxyGraphData> {
  if (PYTHON_API_BASE_URL) {
    try {
      await requestPythonApi(`/friends/${encodeURIComponent(friendId)}/links`, {
        method: 'PUT',
        body: JSON.stringify({ connectedFriendIds: connectedIds }),
      });
      return await fetchGalaxyGraph();
    } catch {
      // Fall back to local persistence
    }
  }

  const current = readLocalGraph();
  const retainedLinks = current.links.filter(
    (link) => link.sourceId !== friendId && link.targetId !== friendId
  );

  const uniqueTargets = Array.from(
    new Set(connectedIds.filter((id) => id !== friendId))
  );

  const freshLinks: FriendshipLink[] = uniqueTargets.map((targetId) => ({
    id: `link-${friendId}-${targetId}`,
    sourceId: friendId,
    targetId,
    strength: 0.85,
  }));

  const updatedLinks = [...retainedLinks, ...freshLinks];
  writeLocalGraph(current.friends, updatedLinks);

  return {
    friends: current.friends,
    links: updatedLinks,
    source: 'local-storage',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Deletes a friend star and any constellation filaments attached to it.
 */
export async function removeFriendStar(friendId: string): Promise<GalaxyGraphData> {
  if (PYTHON_API_BASE_URL) {
    try {
      await requestPythonApi(`/friends/${encodeURIComponent(friendId)}`, {
        method: 'DELETE',
      });
      return await fetchGalaxyGraph();
    } catch {
      // Fall back to local persistence
    }
  }

  const current = readLocalGraph();
  const updatedFriends = current.friends.filter((f) => f.id !== friendId);
  const updatedLinks = current.links.filter(
    (l) => l.sourceId !== friendId && l.targetId !== friendId
  );
  writeLocalGraph(updatedFriends, updatedLinks);

  return {
    friends: updatedFriends,
    links: updatedLinks,
    source: 'local-storage',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Re-computes 3D orbital star coordinates with a fresh cosmic seed while preserving
 * all friends and connections.
 */
export async function reshuffleGalaxyLayout(seed: number): Promise<GalaxyGraphData> {
  if (PYTHON_API_BASE_URL) {
    try {
      return await requestPythonApi<GalaxyGraphData>('/galaxy/reshuffle', {
        method: 'POST',
        body: JSON.stringify({ seed }),
      });
    } catch {
      // Fall back locally
    }
  }

  const current = readLocalGraph();
  const reshuffled = reshuffleConstellationPositions(current.friends, seed);
  writeLocalGraph(reshuffled, current.links);

  return {
    friends: reshuffled,
    links: current.links,
    source: 'local-storage',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Restores the default curated 14-star constellation dataset.
 */
export async function resetDemoGalaxy(): Promise<GalaxyGraphData> {
  if (PYTHON_API_BASE_URL) {
    try {
      return await requestPythonApi<GalaxyGraphData>('/galaxy/reset', {
        method: 'POST',
      });
    } catch {
      // Fall back locally
    }
  }

  const initial = createInitialGalaxyDataset();
  writeLocalGraph(initial.friends, initial.links);
  return {
    friends: initial.friends,
    links: initial.links,
    source: 'local-storage',
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Syncs the current galaxy state to Firebase backend.
 * Used for multiplayer features.
 */
export async function syncGalaxyToFirebase(galaxyData: GalaxyGraphData): Promise<void> {
  if (!PYTHON_API_BASE_URL) {
    // If no Python API, try Firebase
    try {
      const { db, getOrCreateUserId } = await import('../config/firebase');
      const userId = await getOrCreateUserId();
      const myGalaxyId = `galaxy_${userId}`;

      const { doc, setDoc } = await import('firebase/firestore');

      const galaxyRef = doc(db, 'galaxies', myGalaxyId);
      await setDoc(galaxyRef, {
        stars: galaxyData.friends,
        links: galaxyData.links,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn('[galaxyApi] Failed to sync to Firebase:', err);
    }
  }
}
