import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import type { Handler } from 'hono/types';
import updatedFetch from '../src/__create/fetch';

const API_BASENAME = '/api';
const api = new Hono();

// Absolute path to src/app/api (used in dev for filesystem scanning)
const __dirname = join(fileURLToPath(new URL('.', import.meta.url)), '../src/app/api');
if (globalThis.fetch) {
  globalThis.fetch = updatedFetch;
}

// Vite resolves this glob statically at build time — all route modules get bundled
// into the server build so no filesystem access is needed in production.
const globRoutes = import.meta.glob('../src/app/api/**/route.js', { eager: true });

// Recursively find all route.js files (dev only)
async function findRouteFiles(dir: string): Promise<string[]> {
  const files = await readdir(dir);
  let routes: string[] = [];

  for (const file of files) {
    try {
      const filePath = join(dir, file);
      const statResult = await stat(filePath);

      if (statResult.isDirectory()) {
        routes = routes.concat(await findRouteFiles(filePath));
      } else if (file === 'route.js') {
        if (filePath === join(__dirname, 'route.js')) {
          routes.unshift(filePath);
        } else {
          routes.push(filePath);
        }
      }
    } catch (error) {
      console.error(`Error reading file ${file}:`, error);
    }
  }

  return routes;
}

// Transform absolute file path (dev) to Hono route segments
function getHonoPath(routeFile: string): { name: string; pattern: string }[] {
  const relativePath = routeFile.replace(__dirname, '');
  const parts = relativePath.split('/').filter(Boolean);
  const routeParts = parts.slice(0, -1);
  if (routeParts.length === 0) {
    return [{ name: 'root', pattern: '' }];
  }
  return routeParts.map((segment) => {
    const match = segment.match(/^\[(\.{3})?([^\]]+)\]$/);
    if (match) {
      const [_, dots, param] = match;
      return dots === '...'
        ? { name: param, pattern: `:${param}{.+}` }
        : { name: param, pattern: `:${param}` };
    }
    return { name: segment, pattern: segment };
  });
}

// Transform glob key (production) to a Hono route path string
// e.g. '../src/app/api/sessions/[id]/route.js' -> '/sessions/:id'
function getHonoPathFromGlobKey(globKey: string): string {
  const parts = globKey.replace('../src/app/api', '').split('/').filter(Boolean).slice(0, -1);
  if (parts.length === 0) return '/';
  return (
    '/' +
    parts
      .map((segment) => {
        const match = segment.match(/^\[(\.{3})?([^\]]+)\]$/);
        if (match) {
          const [_, dots, param] = match;
          return dots === '...' ? `:${param}{.+}` : `:${param}`;
        }
        return segment;
      })
      .join('/')
  );
}

function applyMethod(method: string, honoPath: string, handler: Handler) {
  const m = method.toLowerCase() as 'get' | 'post' | 'put' | 'delete' | 'patch';
  switch (m) {
    case 'get':
      api.get(honoPath, handler);
      break;
    case 'post':
      api.post(honoPath, handler);
      break;
    case 'put':
      api.put(honoPath, handler);
      break;
    case 'delete':
      api.delete(honoPath, handler);
      break;
    case 'patch':
      api.patch(honoPath, handler);
      break;
    default:
      console.warn(`Unsupported method: ${method}`);
  }
}

async function registerRoutes() {
  api.routes = [];

  if (!import.meta.env.DEV) {
    // Production: all route modules were bundled by Vite's glob — no filesystem needed.
    const entries = Object.entries(globRoutes).sort(([a], [b]) => b.length - a.length);
    for (const [globKey, route] of entries) {
      const honoPath = getHonoPathFromGlobKey(globKey);
      for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']) {
        if ((route as Record<string, unknown>)[method]) {
          const captured = route as Record<string, unknown>;
          const handler: Handler = async (c) => {
            const params = c.req.param();
            return await (captured[method] as Function)(c.req.raw, { params });
          };
          applyMethod(method, honoPath, handler);
        }
      }
    }
    return;
  }

  // Development: filesystem scan so HMR picks up new route files
  const routeFiles = (
    await findRouteFiles(__dirname).catch((error) => {
      console.error('Error finding route files:', error);
      return [];
    })
  )
    .slice()
    .sort((a, b) => b.length - a.length);

  for (const routeFile of routeFiles) {
    try {
      const route = await import(/* @vite-ignore */ `${routeFile}?update=${Date.now()}`);
      for (const method of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']) {
        try {
          if (route[method]) {
            const parts = getHonoPath(routeFile);
            const honoPath = `/${parts.map(({ pattern }) => pattern).join('/')}`;
            const handler: Handler = async (c) => {
              const params = c.req.param();
              const updatedRoute = await import(
                /* @vite-ignore */ `${routeFile}?update=${Date.now()}`
              );
              return await updatedRoute[method](c.req.raw, { params });
            };
            applyMethod(method, honoPath, handler);
          }
        } catch (error) {
          console.error(`Error registering route ${routeFile} for method ${method}:`, error);
        }
      }
    } catch (error) {
      console.error(`Error importing route file ${routeFile}:`, error);
    }
  }
}

await registerRoutes();

if (import.meta.env.DEV) {
  if (import.meta.hot) {
    import.meta.hot.accept(() => {
      registerRoutes().catch((err) => {
        console.error('Error reloading routes:', err);
      });
    });
  }
}

export { api, API_BASENAME };
