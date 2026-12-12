/**
 * Static file server for previewing the WAVLEAF landing locally.
 * No dependencies. Run `node wavleaf-landing/serve.mjs` and open
 * http://127.0.0.1:4321/wavleaf-landing/
 *
 * The document root is the project folder, because the landing shares the
 * design system with the theme (wavleaf-theme/assets/css/main.css).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.WAVLEAF_PORT) || 4321;

const types = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.jpg': 'image/jpeg',
	'.svg': 'image/svg+xml',
};

http
	.createServer((req, res) => {
		let pathname;
		try {
			pathname = decodeURIComponent((req.url || '/').split('?')[0]);
		} catch {
			res.writeHead(400).end('Bad request');
			return;
		}

		if (pathname === '/') {
			res.writeHead(302, { Location: '/wavleaf-landing/' }).end();
			return;
		}

		if (pathname.endsWith('/')) {
			pathname += 'index.html';
		}

		const file = path.join(root, pathname);
		if (!file.startsWith(root + path.sep)) {
			res.writeHead(403).end('Forbidden');
			return;
		}

		fs.readFile(file, (error, content) => {
			if (error) {
				res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
				return;
			}

			res.writeHead(200, {
				'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
				'Cache-Control': 'no-cache',
			}).end(content);
		});
	})
	.on('error', (error) => {
		console.error(
			error.code === 'EADDRINUSE'
				? `Port ${port} is already in use. Try: WAVLEAF_PORT=4322 node wavleaf-landing/serve.mjs`
				: error
		);
		process.exit(1);
	})
	.listen(port, '127.0.0.1', () => {
		console.log(`WAVLEAF landing: http://127.0.0.1:${port}/wavleaf-landing/ (pid ${process.pid})`);
	});
