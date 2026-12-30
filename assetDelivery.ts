import type { Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Both origins serve the same versioned build. Only public, content-hashed assets
// are eligible. Application URLs, callbacks and API calls stay on the page origin.
export function assetDelivery(worker: string, hosts: string[], hints: string[] = []): Plugin {
  return {
    name: 'panah-asset-delivery',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle || !ctx.filename.endsWith('index.html')) return html;
        const entry = html.match(/<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/);
        if (!entry) throw new Error('Missing Vite entry module');
        const scripts = [entry[1]];
        const styles: string[] = [];
        const preload: Record<string, string[]> = {};
        for (const chunk of Object.values(ctx.bundle)) {
          if (chunk.type === 'chunk' && hints.includes(chunk.name)) {
            preload[chunk.name] = [chunk.fileName, ...chunk.imports]
              .map(name => '/' + name).filter(path => !scripts.includes(path));
          }
        }
        html = html.replace(entry[0], '').replace(
          /<link rel="(modulepreload|stylesheet)" crossorigin href="(\/assets\/[^"]+)">/g,
          (_, rel, path) => {
            (rel === 'stylesheet' ? styles : scripts).push(path);
            return '';
          },
        );
        if (!styles.length) throw new Error('Missing application stylesheet');
        const config = { mirror: 'https://' + worker + '.sh13840220.workers.dev', hosts, scripts, styles, preload };
        const loader = readFileSync(resolve(__dirname, 'asset-loader.js'), 'utf8');
        return html.replace('</head>', () => '<script>\n(' + loader + ')(' + JSON.stringify(config) + ');\n</script>\n</head>');
      },
    },
  };
}
