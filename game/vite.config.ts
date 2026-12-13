import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';

function devMapSavePlugin(): Plugin {
  return {
    name: 'dev-map-save',
    configureServer(o_server) {
      o_server.middlewares.use('/__dev/save-map', (o_req, o_res) => {
        if (o_req.method !== 'POST') {
          o_res.statusCode = 405;
          o_res.end('Method Not Allowed');
          return;
        }

        let s_body = '';
        o_req.on('data', (o_chunk: Buffer) => {
          s_body += o_chunk.toString('utf8');
        });
        o_req.on('end', () => {
          try {
            const o_parsed = JSON.parse(s_body);
            const s_targetPath = path.resolve(__dirname, 'src/map/data/map.json');
            fs.mkdirSync(path.dirname(s_targetPath), { recursive: true });
            fs.writeFileSync(s_targetPath, JSON.stringify(o_parsed, null, 2) + '\n', 'utf8');
            o_res.statusCode = 200;
            o_res.setHeader('Content-Type', 'application/json');
            o_res.end(JSON.stringify({ ok: true }));
          } catch (e_err) {
            o_res.statusCode = 400;
            o_res.setHeader('Content-Type', 'application/json');
            o_res.end(JSON.stringify({ ok: false, error: String(e_err) }));
          }
        });
      });
    },
  };
}

function devSpellIconsSavePlugin(): Plugin {
  return {
    name: 'dev-spell-icons-save',
    configureServer(o_server) {
      o_server.middlewares.use('/__dev/save-spell-icons', (o_req, o_res) => {
        if (o_req.method !== 'POST') {
          o_res.statusCode = 405;
          o_res.end('Method Not Allowed');
          return;
        }

        let s_body = '';
        o_req.on('data', (o_chunk: Buffer) => {
          s_body += o_chunk.toString('utf8');
        });
        o_req.on('end', () => {
          try {
            const o_parsed = JSON.parse(s_body) as { s_dataUrl?: string };
            const s_dataUrl = o_parsed.s_dataUrl ?? '';
            const s_prefix = 'data:image/png;base64,';
            if (!s_dataUrl.startsWith(s_prefix)) {
              throw new Error('Expected PNG data URL');
            }
            const o_buffer = Buffer.from(s_dataUrl.slice(s_prefix.length), 'base64');
            const s_targetPath = path.resolve(__dirname, 'public/assets/sprites/spell_icons.png');
            fs.mkdirSync(path.dirname(s_targetPath), { recursive: true });
            fs.writeFileSync(s_targetPath, o_buffer);
            o_res.statusCode = 200;
            o_res.setHeader('Content-Type', 'application/json');
            o_res.end(JSON.stringify({ ok: true }));
          } catch (e_err) {
            o_res.statusCode = 400;
            o_res.setHeader('Content-Type', 'application/json');
            o_res.end(JSON.stringify({ ok: false, error: String(e_err) }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [devMapSavePlugin(), devSpellIconsSavePlugin()],
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 1400,
  },
});
