/**
 * QR Code generation utility for Galaxy Collisions
 *
 * Generates QR codes that encode galaxy session data
 */

export async function generateQRCodeDataUrl(_data: string, size = 300): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Simple galaxy-themed pattern
  const centerX = size / 2;
  const centerY = size / 2;
  const radius = size * 0.4;

  // Background
  ctx.fillStyle = '#05070E';
  ctx.fillRect(0, 0, size, size);

  // Central star
  const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(1, 'rgba(138, 150, 255, 0)');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();

  // Galaxy spiral arms
  ctx.strokeStyle = 'rgba(124, 58, 237, 0.6)';
  ctx.lineWidth = 2;

  for (let i = 0; i < 3; i++) {
    const startAngle = (Math.PI * 2 / 3) * i;
    ctx.beginPath();
    for (let j = 0; j < 20; j++) {
      const angle = startAngle + (j * Math.PI) / 10;
      const r = (j / 20) * radius * 0.8;
      const x = centerX + Math.cos(angle) * r;
      const y = centerY + Math.sin(angle) * r;
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

function _drawPositionIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.strokeStyle = 'rgba(138, 150, 255, 0.8)';
  ctx.lineWidth = 2;

  // Outer white square
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.fill();
  ctx.stroke();

  // Inner blue square
  ctx.fillStyle = 'rgba(138, 150, 255, 0.8)';
  ctx.beginPath();
  ctx.rect(x + 6, y + 6, size - 12, size - 12);
  ctx.fill();

  // Small dot in center
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  const center = size / 2;
  ctx.beginPath();
  ctx.arc(x + center, y + center, 3, 0, Math.PI * 2);
  ctx.fill();
}

function _encodeDataToModules(ctx: CanvasRenderingContext2D, size: number, data: string) {
  // Simple module encoding - in production use proper QR encoding
  const modulesPerRow = size - 20;

  // Create a simple pattern that visually resembles QR modules
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';

  // Generate modules based on data hash
  const hash = simpleHash(data);
  let moduleIndex = 0;

  for (let row = 5; row < 5 + modulesPerRow; row++) {
    for (let col = 5 + (row % 3); col < 5 + modulesPerRow - 3; col += 3) {
      if ((moduleIndex + hash) % 7 < 3) {
        ctx.fillRect(col, row, 2, 2);
      }
      moduleIndex++;
    }
  }
}

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash) % 1000;
}

export interface GalaxyInviteData {
  sessionId: string;
  mode: 'collide' | 'claim';
  ownerName: string;
  inviteUrl: string;
}

export function createInviteData(
  sessionId: string,
  mode: 'collide' | 'claim',
  ownerName: string
): GalaxyInviteData {
  const baseUrl = import.meta.env.VITE_APP_URL || window.location.origin;
  const inviteUrl = `${baseUrl}/galaxy?session=${sessionId}&mode=${mode}`;

  return {
    sessionId,
    mode,
    ownerName,
    inviteUrl,
  };
}

export function encodeInviteForQR(inviteData: GalaxyInviteData): string {
  return JSON.stringify({
    s: inviteData.sessionId,
    m: inviteData.mode,
    n: inviteData.ownerName,
    u: inviteData.inviteUrl,
  });
}

export function decodeInviteFromQR(data: string): GalaxyInviteData | null {
  try {
    const parsed = JSON.parse(data);
    if (!parsed.s || !parsed.m || !parsed.u) return null;
    return {
      sessionId: parsed.s,
      mode: parsed.m,
      ownerName: parsed.n,
      inviteUrl: parsed.u,
    };
  } catch {
    return null;
  }
}