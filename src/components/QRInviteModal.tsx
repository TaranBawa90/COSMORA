import { useState, useEffect } from 'react';
import { X, Copy, Share2, Globe, Users, MessageCircle, Star } from 'lucide-react';
import { GalaxySession } from '../types/galaxy';

interface QRInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: GalaxySession | null;
  qrCodeDataUrl: string | null;
  onInvite: (mode: 'collide' | 'claim') => void;
}

export function QRInviteModal({
  isOpen,
  onClose,
  session,
  qrCodeDataUrl,
  onInvite,
}: QRInviteModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const copyLink = () => {
    if (!session) return;
    const url = `https://yourdomain.com/galaxy?session=${session.sessionId}&mode=${session.mode}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
  };

  const shareMobile = async () => {
    if (!session || !qrCodeDataUrl) return;

    const url = `https://yourdomain.com/galaxy?session=${session.sessionId}&mode=${session.mode}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'My Friendship Galaxy',
          text: `Connect with ${session.ownerName} in the Friendship Galaxy!`,
          url,
        });
      } catch (err) {
        console.error('Share failed:', err);
      }
    } else {
      copyLink();
    }
  };

  if (!isOpen) return null;

  const inviteUrl = session
    ? `https://yourdomain.com/galaxy?session=${session.sessionId}&mode=${session.mode}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/15 p-6">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-6">
          <div className="text-center">
            <h2 className="text-xl font-bold text-white mb-2">Share Your Galaxy</h2>
            <p className="text-slate-400 text-sm">Invite friends to connect with your stars</p>
          </div>

          <div className="bg-white/5 rounded-xl p-4">
            {qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt="Galaxy QR Code"
                className="w-48 h-48 mx-auto mb-3"
              />
            ) : (
              <div className="w-48 h-48 mx-auto mb-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                <Star className="h-12 w-12 text-white" />
              </div>
            )}

            <div className="text-center">
              <p className="text-slate-300 font-medium text-sm">
                {session?.ownerName || 'Your Galaxy'}
              </p>
              <p className="text-slate-500 text-xs mt-1">
                {session?.friendCount || 0} stars • {session?.mode === 'collide' ? 'Merge' : 'Claim'} mode
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 uppercase tracking-wider mb-2 block">Your Invite URL</label>
              <div className="flex items-center gap-2 bg-white/5 rounded-lg p-3">
                <Globe className="h-4 w-4 text-indigo-400 flex-shrink-0" />
                <code className="text-sm text-slate-300 break-all flex-1">
                  {inviteUrl || 'Generate QR to see invite link'}
                </code>
                {inviteUrl && (
                  <button
                    onClick={copyLink}
                    className="p-1 text-slate-400 hover:text-white transition"
                    aria-label="Copy link"
                  >
                    {copied ? (
                      <div className="text-green-400 text-xs">Copied!</div>
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onInvite('collide')}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 transition"
              >
                <Users className="h-4 w-4" />
                <span className="text-sm font-medium">Collide Galaxies</span>
              </button>
              <button
                onClick={() => onInvite('claim')}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-green-500/20 hover:bg-green-500/30 border border-green-400/30 transition"
              >
                <MessageCircle className="h-4 w-4" />
                <span className="text-sm font-medium">Claim a Star</span>
              </button>
            </div>

            <button
              onClick={shareMobile}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 transition text-slate-200"
            >
              <Share2 className="h-4 w-4" />
              <span className="text-sm">Share via...</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}