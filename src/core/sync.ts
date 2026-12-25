import type { Catalog, SyncConfig } from './types';
import { isNativeApp } from './compression';

export interface PublishResult {
  ok: boolean;
  message: string;
  revision?: number;
}

/**
 * Fetches the latest catalog.json.
 * In the lightweight APK, checks remote GitHub Pages URL first with timeout fallback.
 */
export async function fetchRemoteCatalog(
  fallbackBaseUrl: string,
  config: SyncConfig
): Promise<Catalog | null> {
  const candidates: string[] = [];

  if (config.provider === 'apps_script' && config.appsScriptUrl) {
    candidates.push(`${config.appsScriptUrl}?action=getCatalog&_t=${Date.now()}`);
  }

  if (isNativeApp() && fallbackBaseUrl) {
    const base = fallbackBaseUrl.endsWith('/') ? fallbackBaseUrl : `${fallbackBaseUrl}/`;
    candidates.push(`${base}catalog.json?_t=${Date.now()}`);
  }

  candidates.push(`./catalog.json?_t=${Date.now()}`);

  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 5500);
      const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      window.clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as Catalog;
        if (data && Array.isArray(data.courses) && data.meta) {
          return data;
        }
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Publishes an updated catalog.json through the active Sync Provider.
 * - GitHub Contents API (zero-cost global publishing straight to repo/Pages!)
 * - Google Apps Script Web App (turns 5 TB Google Drive into live backend!)
 */
export async function publishCatalogLive(
  catalog: Catalog,
  config: SyncConfig
): Promise<PublishResult> {
  const updated: Catalog = {
    ...catalog,
    meta: {
      ...catalog.meta,
      dataRevision: catalog.meta.dataRevision + 1,
      updatedAt: new Date().toISOString(),
    },
  };

  if (config.provider === 'github') {
    const { githubOwner, githubRepo, githubBranch = 'main', githubToken } = config;
    if (!githubOwner || !githubRepo || !githubToken) {
      return { ok: false, message: 'Missing GitHub owner, repository, or token.' };
    }
    const path = 'public/catalog.json';
    const apiUrl = `https://api.github.com/repos/${githubOwner}/${githubRepo}/contents/${path}`;
    try {
      const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(githubBranch)}`, {
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
        },
      });
      const existing = getRes.ok ? ((await getRes.json()) as { sha?: string }) : {};
      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `chore(catalog): publish rev ${updated.meta.dataRevision}`,
          content: utf8ToBase64(JSON.stringify(updated, null, 2)),
          branch: githubBranch,
          ...(existing.sha ? { sha: existing.sha } : {}),
        }),
      });
      if (!putRes.ok) {
        const err = await putRes.text();
        return { ok: false, message: `GitHub publish failed (${putRes.status}): ${err.slice(0, 140)}` };
      }
      return {
        ok: true,
        revision: updated.meta.dataRevision,
        message: `Published rev ${updated.meta.dataRevision} to GitHub! Live update deploys in ~30–60s.`,
      };
    } catch (e) {
      return { ok: false, message: `Network error: ${(e as Error).message}` };
    }
  }

  if (config.provider === 'apps_script') {
    if (!config.appsScriptUrl) {
      return { ok: false, message: 'Missing Google Apps Script Web App URL.' };
    }
    try {
      const res = await fetch(config.appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveCatalog',
          secret: config.appsScriptSecret || '',
          catalog: updated,
        }),
      });
      if (!res.ok) {
        return { ok: false, message: `Apps Script error (${res.status}).` };
      }
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!payload.ok) {
        return { ok: false, message: payload.error || 'Apps Script rejected request.' };
      }
      return {
        ok: true,
        revision: updated.meta.dataRevision,
        message: `Published rev ${updated.meta.dataRevision} directly to Google Drive Vault!`,
      };
    } catch (e) {
      return { ok: false, message: `Network error: ${(e as Error).message}` };
    }
  }

  return {
    ok: false,
    message: 'No live sync provider configured. Export catalog.json or connect GitHub / Apps Script.',
  };
}

export function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
