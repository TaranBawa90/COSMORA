import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Link2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { GROUP_ORDER, GROUP_TOKENS } from '../constants/designTokens';
import {
  CreateFriendPayload,
  FriendGroup,
  FriendNode,
  FriendshipLink,
} from '../types/galaxy';

interface FriendListPanelProps {
  friends: FriendNode[];
  links: FriendshipLink[];
  selectedFriendId: string | null;
  onSelectAndFocusFriend: (friendId: string) => void;
  onHoverFriend: (friendId: string | null) => void;
  onAddFriend: (payload: CreateFriendPayload) => Promise<void>;
  onDeleteFriend: (friendId: string) => Promise<void>;
  onUpdateConnections: (friendId: string, connectedIds: string[]) => Promise<void>;
  isOpen: boolean;
  onToggleOpen: () => void;
}

/**
 * `FriendListPanel` — Left floating Figma glass panel for adding, grouping,
 * searching, and connecting friends across School, College, and Hometown.
 */
export function FriendListPanel({
  friends,
  links,
  selectedFriendId,
  onSelectAndFocusFriend,
  onHoverFriend,
  onAddFriend,
  onDeleteFriend,
  onUpdateConnections,
  isOpen,
  onToggleOpen,
}: FriendListPanelProps) {
  // Add Friend form state
  const [name, setName] = useState('');
  const [group, setGroup] = useState<FriendGroup>('college');
  const [magnitude, setMagnitude] = useState<number>(4);
  const [note, setNote] = useState('');
  const [selectedConnections, setSelectedConnections] = useState<string[]>([]);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter & search state
  const [activeFilter, setActiveFilter] = useState<'all' | FriendGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline connection editor state for an existing friend
  const [editingLinksForId, setEditingLinksForId] = useState<string | null>(null);

  // Count friends per group for filter pills
  const groupCounts = useMemo(() => {
    const counts: Record<'all' | FriendGroup, number> = {
      all: friends.length,
      school: 0,
      college: 0,
      hometown: 0,
    };
    for (const f of friends) {
      counts[f.group]++;
    }
    return counts;
  }, [friends]);

  // Adjacency lookup: friendId -> Set of connected friendIds
  const connectionLookup = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const f of friends) {
      map.set(f.id, new Set());
    }
    for (const l of links) {
      map.get(l.sourceId)?.add(l.targetId);
      map.get(l.targetId)?.add(l.sourceId);
    }
    return map;
  }, [friends, links]);

  // Filtered friend list
  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return friends.filter((f) => {
      if (activeFilter !== 'all' && f.group !== activeFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.note && f.note.toLowerCase().includes(q)) ||
        GROUP_TOKENS[f.group].label.toLowerCase().includes(q)
      );
    });
  }, [friends, activeFilter, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onAddFriend({
        name: name.trim(),
        group,
        magnitude,
        note: note.trim() || undefined,
        connectedFriendIds:
          selectedConnections.length > 0 ? selectedConnections : undefined,
      });
      setName('');
      setNote('');
      setSelectedConnections([]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleNewFriendConnection = (id: string) => {
    setSelectedConnections((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleExistingLink = async (friendId: string, targetId: string) => {
    const currentSet = new Set(connectionLookup.get(friendId) || []);
    if (currentSet.has(targetId)) {
      currentSet.delete(targetId);
    } else {
      currentSet.add(targetId);
    }
    await onUpdateConnections(friendId, Array.from(currentSet));
  };

  // Collapsed compact launcher button
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="glass-panel pointer-events-auto fixed left-4 top-20 z-20 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-100 transition hover:border-white/25 hover:bg-slate-900/80 cursor-pointer"
        title="Open Friend Constellations Panel"
      >
        <Users className="h-4 w-4 text-sky-400" />
        <span>Friends</span>
        <span className="font-mono-tech rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] text-slate-300">
          {friends.length}
        </span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Friend Constellations & Roster"
      className="glass-panel pointer-events-auto fixed left-4 top-20 bottom-20 z-20 flex w-80 max-w-[calc(100vw-2rem)] flex-col rounded-2xl overflow-hidden transition-all duration-200"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-400/15 border border-sky-400/30">
            <Sparkles className="h-3.5 w-3.5 text-sky-300" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
              Star Directory
            </h2>
            <p className="text-[11px] text-slate-400">
              Add &amp; group friends by constellation
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-slate-200 cursor-pointer"
          title="Collapse panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Inline Add Friend Star Form */}
      <form
        onSubmit={handleSubmit}
        className="border-b border-white/[0.08] bg-white/[0.02] px-4 py-3.5 space-y-3"
      >
        <div>
          <label
            htmlFor="friend-name-input"
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400"
          >
            New Friend Star
          </label>
          <div className="flex gap-2">
            <input
              id="friend-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter friend’s name..."
              maxLength={40}
              className="w-full rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400/60 focus:ring-1 focus:ring-sky-400/30"
            />
            <button
              type="submit"
              disabled={!name.trim() || isSubmitting}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Ignite Star in Galaxy"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* 3-Group Constellation Pill Selector reflecting Figma Palette */}
        <div>
          <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Constellation Group
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {GROUP_ORDER.map((gKey) => {
              const tok = GROUP_TOKENS[gKey];
              const active = group === gKey;
              return (
                <button
                  key={gKey}
                  type="button"
                  onClick={() => setGroup(gKey)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-xs font-medium transition cursor-pointer ${
                    active
                      ? `${tok.badgeBg} ${tok.badgeBorder} ${tok.badgeText} shadow-sm`
                      : 'border-white/[0.07] bg-slate-950/40 text-slate-400 hover:border-white/15 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: tok.hex,
                      boxShadow: active ? tok.dotShadow : 'none',
                    }}
                  />
                  <span>{tok.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Star Magnitude, Note & Custom Connections Disclosure */}
        <div>
          <button
            type="button"
            onClick={() => setShowMoreOptions((v) => !v)}
            className="flex w-full items-center justify-between text-[11px] font-medium text-slate-400 hover:text-slate-200 transition cursor-pointer"
          >
            <span>
              Star magnitude, note &amp; bonds
              {selectedConnections.length > 0
                ? ` (${selectedConnections.length} linked)`
                : ''}
            </span>
            {showMoreOptions ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {showMoreOptions && (
            <div className="mt-2.5 space-y-2.5 rounded-xl border border-white/[0.07] bg-slate-950/55 p-2.5">
              {/* Magnitude / Closeness 1-5 */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Brightness (Closeness)
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setMagnitude(lvl)}
                      className="p-0.5 transition hover:scale-110 cursor-pointer"
                      title={`Magnitude ${lvl}`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          lvl <= magnitude
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Memory / Note */}
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Shared memory (e.g., Dorm rooftop talks)..."
                maxLength={80}
                className="w-full rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-[11px] text-slate-200 placeholder-slate-500 outline-none focus:border-sky-400/50"
              />

              {/* Optional Explicit Friend Connections */}
              {friends.length > 0 && (
                <div>
                  <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                    Connect with friends (auto if empty)
                  </span>
                  <div className="galaxy-scroll flex max-h-20 flex-wrap gap-1 overflow-y-auto pr-1">
                    {friends.map((f) => {
                      const isPicked = selectedConnections.includes(f.id);
                      const fTok = GROUP_TOKENS[f.group];
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => toggleNewFriendConnection(f.id)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition cursor-pointer ${
                            isPicked
                              ? `${fTok.badgeBg} ${fTok.badgeBorder} ${fTok.badgeText}`
                              : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: fTok.hex }}
                          />
                          <span className="truncate max-w-[95px]">{f.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </form>

      {/* Search & Group Filter Bar */}
      <div className="border-b border-white/[0.08] px-4 py-2.5 space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter stars or memories..."
            className="w-full rounded-lg border border-white/[0.08] bg-slate-950/50 pl-8 pr-7 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-white/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
            }`}
          >
            All ({groupCounts.all})
          </button>
          {GROUP_ORDER.map((gKey) => {
            const tok = GROUP_TOKENS[gKey];
            const active = activeFilter === gKey;
            return (
              <button
                key={gKey}
                type="button"
                onClick={() => setActiveFilter(gKey)}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition whitespace-nowrap cursor-pointer ${
                  active
                    ? `${tok.badgeBg} ${tok.badgeText} border ${tok.badgeBorder}`
                    : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: tok.hex }}
                />
                <span>{tok.label}</span>
                <span className="opacity-70">{groupCounts[gKey]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Star List */}
      <div className="galaxy-scroll flex-1 overflow-y-auto px-3 py-2.5 space-y-1.5">
        {filteredFriends.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center px-4">
            <Sparkles className="h-6 w-6 text-slate-600 mb-2" />
            <p className="text-xs font-medium text-slate-400">
              No stars match this filter
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Add a new friend above or switch constellation tabs.
            </p>
          </div>
        ) : (
          filteredFriends.map((friend) => {
            const tok = GROUP_TOKENS[friend.group];
            const isSelected = friend.id === selectedFriendId;
            const connectedSet = connectionLookup.get(friend.id) || new Set();
            const isEditingLinks = editingLinksForId === friend.id;

            return (
              <div
                key={friend.id}
                onMouseEnter={() => onHoverFriend(friend.id)}
                onMouseLeave={() => onHoverFriend(null)}
                className={`group rounded-xl border transition ${
                  isSelected
                    ? 'border-white/25 bg-white/[0.09] shadow-md'
                    : 'border-white/[0.05] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.055]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectAndFocusFriend(friend.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full transition-transform group-hover:scale-125"
                      style={{
                        backgroundColor: tok.hex,
                        boxShadow: tok.dotShadow,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium text-slate-100">
                          {friend.name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                        <span style={{ color: tok.hex }} className="font-medium">
                          {tok.label}
                        </span>
                        <span>·</span>
                        <span className="font-mono-tech">
                          {connectedSet.size}{' '}
                          {connectedSet.size === 1 ? 'bond' : 'bonds'}
                        </span>
                        <span>·</span>
                        <span className="font-mono-tech text-amber-300/80">
                          ★{friend.magnitude}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Row Actions: Edit Connections & Delete Star */}
                  <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingLinksForId(isEditingLinks ? null : friend.id)
                      }
                      className={`rounded-lg p-1.5 transition cursor-pointer ${
                        isEditingLinks
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                      }`}
                      title="Link or unlink friends"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFriend(friend.id)}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                      title={`Remove ${friend.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Optional Memory Snippet when Selected */}
                {isSelected && friend.note && !isEditingLinks && (
                  <div className="border-t border-white/[0.06] px-3 py-2 text-[11px] text-slate-300/90 italic">
                    “{friend.note}”
                  </div>
                )}

                {/* Inline Cross-Constellation Connection Editor */}
                {isEditingLinks && (
                  <div className="border-t border-white/[0.08] bg-slate-950/60 px-3 py-2.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Constellation Bonds ({connectedSet.size})
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingLinksForId(null)}
                        className="text-[10px] text-sky-400 hover:underline cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                    <div className="galaxy-scroll flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                      {friends
                        .filter((other) => other.id !== friend.id)
                        .map((other) => {
                          const linked = connectedSet.has(other.id);
                          const oTok = GROUP_TOKENS[other.group];
                          return (
                            <button
                              key={other.id}
                              type="button"
                              onClick={() =>
                                handleToggleExistingLink(friend.id, other.id)
                              }
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition cursor-pointer ${
                                linked
                                  ? `${oTok.badgeBg} ${oTok.badgeBorder} ${oTok.badgeText}`
                                  : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                              }`}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: oTok.hex }}
                              />
                              <span>{other.name}</span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
