import { useState } from 'react';
import { Check, Code2, Copy, Palette, Server, X } from 'lucide-react';
import {
  FIGMA_DESIGN_SPEC,
  GROUP_ORDER,
  GROUP_TOKENS,
} from '../constants/designTokens';
import { PYTHON_API_BASE_URL } from '../services/galaxyApi';
import { FriendNode, FriendshipLink } from '../types/galaxy';

interface DesignSpecModalProps {
  isOpen: boolean;
  onClose: () => void;
  friends: FriendNode[];
  links: FriendshipLink[];
  dataSource: 'python-api' | 'local-storage';
}

const FASTAPI_SNIPPET = `# app/main.py — Ready-to-run Python FastAPI Backend for Friendship Galaxy
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Literal, Optional

app = FastAPI(title="Friendship Galaxy API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

FriendGroup = Literal["school", "college", "hometown"]

class FriendNode(BaseModel):
    id: str
    name: str
    group: FriendGroup
    magnitude: int
    note: Optional[str] = None
    position: tuple[float, float, float]
    createdAt: str

class FriendshipLink(BaseModel):
    id: str
    sourceId: str
    targetId: str
    strength: float = 0.85

@app.get("/api/v1/galaxy")
async def get_galaxy():
    return {"friends": FRIENDS_DB, "links": LINKS_DB}`;

/**
 * `DesignSpecModal` — Showcases the Figma UI Design System specification
 * and the modular Python Backend integration contract.
 */
export function DesignSpecModal({
  isOpen,
  onClose,
  friends,
  links,
  dataSource,
}: DesignSpecModalProps) {
  const [tab, setTab] = useState<'figma' | 'python'>('figma');
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedPython, setCopiedPython] = useState(false);

  if (!isOpen) return null;

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(
      JSON.stringify({ friends, links }, null, 2)
    );
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleCopyPython = async () => {
    await navigator.clipboard.writeText(FASTAPI_SNIPPET);
    setCopiedPython(true);
    setTimeout(() => setCopiedPython(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-panel-elevated w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('figma')}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === 'figma'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
              }`}
            >
              <Palette className="h-3.5 w-3.5 text-purple-300" />
              <span>Figma Design System</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('python')}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === 'python'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
              }`}
            >
              <Server className="h-3.5 w-3.5 text-sky-300" />
              <span>Python API Blueprint</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="galaxy-scroll flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'figma' ? (
            <>
              <div>
                <span className="font-mono-tech text-[11px] uppercase tracking-wider text-sky-400">
                  Figma Frame · {FIGMA_DESIGN_SPEC.frameName}
                </span>
                <h3 className="font-display mt-1 text-lg font-semibold text-white">
                  Constellation Color Palette &amp; HUD Tokens
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Engineered for zero-glare contrast against deep space while giving School, College, and Hometown stars immediate visual distinction.
                </p>
              </div>

              {/* Three Group Swatches */}
              <div className="grid gap-3 sm:grid-cols-3">
                {GROUP_ORDER.map((gKey) => {
                  const tok = GROUP_TOKENS[gKey];
                  return (
                    <div
                      key={gKey}
                      className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="h-6 w-6 rounded-full"
                          style={{
                            backgroundColor: tok.hex,
                            boxShadow: tok.dotShadow,
                          }}
                        />
                        <span className="font-mono-tech text-[11px] text-slate-300">
                          {tok.hex}
                        </span>
                      </div>
                      <div>
                        <div className="font-display text-sm font-semibold text-white">
                          {tok.label}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {tok.constellationName}
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-400">
                        {tok.tagline}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Surface & Elevation Tokens */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Deep-Space Glassmorphic Surfaces
                </h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  {FIGMA_DESIGN_SPEC.surfaces.map((s) => (
                    <div
                      key={s.token}
                      className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-xs font-medium text-slate-200">
                          {s.name}
                        </div>
                        <div className="text-[11px] text-slate-500">{s.usage}</div>
                      </div>
                      <span className="font-mono-tech text-[11px] text-sky-300">
                        {s.hex}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Typography Scale */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Typography Hierarchy
                </h4>
                <div className="space-y-2">
                  {FIGMA_DESIGN_SPEC.typography.map((t) => (
                    <div
                      key={t.role}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5"
                    >
                      <div>
                        <span className="text-xs font-medium text-white">
                          {t.family}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-400">
                          ({t.role})
                        </span>
                      </div>
                      <span className="font-mono-tech text-[11px] text-slate-300">
                        {t.sample}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Adapter Status:{' '}
                    <span className="text-sky-300">
                      {dataSource === 'python-api'
                        ? `Connected (${PYTHON_API_BASE_URL})`
                        : 'Standalone Local Adapter (Ready for Python FastAPI)'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-300">
                    Set <code className="font-mono-tech text-sky-200">VITE_API_BASE_URL=http://localhost:8000/api/v1</code> to switch live traffic to Python.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-800 transition cursor-pointer"
                >
                  {copiedJson ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied Graph JSON</span>
                    </>
                  ) : (
                    <>
                      <Code2 className="h-3.5 w-3.5 text-sky-400" />
                      <span>Copy Live JSON ({friends.length} stars)</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    FastAPI Reference Server (Pydantic v2)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPython}
                    className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    {copiedPython ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Snippet</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="galaxy-scroll overflow-x-auto rounded-xl border border-white/10 bg-[#05070E] p-4 font-mono-tech text-[11px] leading-relaxed text-slate-300">
                  {FASTAPI_SNIPPET}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
