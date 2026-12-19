import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Sprites, sounds and stage pictures keep fixed names in public/, so browsers would keep
 * showing an old copy after a file changes. This fingerprints each of them by content as
 * `virtual:asset-versions`; src/game/assets.ts adds the fingerprint to every address, so a
 * changed file always gets a new address and an unchanged one stays cached.
 */
function assetVersions(): Plugin {
  const id = 'virtual:asset-versions', resolved = '\0' + id
  const pub = join(process.cwd(), 'public')
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p] })
  const versions = () => {
    const map: Record<string, string> = {}
    for (const folder of ['sprites', 'audio', 'stage']) {
      for (const file of walk(join(pub, folder))) {
        map['/' + relative(pub, file).split(sep).join('/')] = createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10)
      }
    }
    return map
  }
  return {
    name: 'asset-versions',
    resolveId: (s) => (s === id ? resolved : null),
    load: (s) => (s === resolved ? `export default ${JSON.stringify(versions())}` : null),
    // the same fingerprints on addresses written into index.html (the stage preload)
    transformIndexHtml(html) {
      const map = versions()
      return html.replace(/(["'])(\/(?:sprites|audio|stage)\/[^"'?]+)\1/g, (all, q, path) => (map[path] ? `${q}${path}?v=${map[path]}${q}` : all))
    },
  }
}

export default defineConfig({ plugins: [react(), tailwindcss(), assetVersions()], build: { target: 'es2022' } })
