import { Router } from 'express';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { Buffer } from 'node:buffer';
import { fileURLToPath } from 'node:url';
import Pocketbase from 'pocketbase';
import logger from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, '../../../..');
const PB_DATA_DIR = path.join(WORKSPACE_ROOT, 'apps', 'pocketbase', 'pb_data');

const router = Router();

// Self-contained admin auth: validates the user's PocketBase JWT by fetching
// their own record (the access rule allows self-read), then enforces the
// Administrador perfil. Email verification is NOT required here — this is an
// internal admin-only backup tool, not a public/AI surface.
async function requireAdmin(req, res, next) {
    try {
        const header = req.headers.authorization?.split(' ')?.[1];
        if (!header) {
            return res.status(401).json({ error: { message: 'É necessário estar autenticado.' } });
        }

        let tokenData;
        try {
            tokenData = JSON.parse(Buffer.from(header, 'base64').toString('utf-8'));
        } catch {
            return res.status(401).json({ error: { message: 'Sessão inválida. Faça login novamente.' } });
        }

        if (!tokenData?.token || !tokenData?.record?.id) {
            return res.status(401).json({ error: { message: 'Sessão expirada. Faça login novamente.' } });
        }

        const pb = new Pocketbase('http://localhost:8090');
        pb.autoCancellation(false);
        pb.authStore.save(tokenData.token, tokenData.record);

        // Fetching the user's own record validates the JWT and gives the
        // fresh perfil value.
        const user = await pb.collection('users').getOne(tokenData.record.id);

        if (user.perfil !== 'Administrador') {
            return res.status(403).json({ error: { message: 'Acesso restrito a administradores.' } });
        }

        return next();
    } catch {
        return res.status(401).json({ error: { message: 'Sessão expirada. Faça login novamente.' } });
    }
}

function dateStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Build a tar.gz archive on disk and return its path. Resolves only when tar
// finishes successfully. Throws on real failure (spawn error, non-zero exit
// that isn't a benign "file changed as we read it" warning, or empty output)
// so errorMiddleware can return a clear JSON response BEFORE any download
// headers are sent — the frontend then shows a meaningful message instead of
// a truncated/corrupt file.
function createArchive({ dir, excludes = [], basePath = dir, include = '.' }) {
    if (!fs.existsSync(dir)) {
        throw new Error(`Diretório não encontrado: ${dir}`);
    }

    const tmpFile = path.join(
        os.tmpdir(),
        `backup-${Date.now()}-${Math.random().toString(36).slice(2)}.tar.gz`,
    );

    const args = ['-czf', tmpFile];
    for (const ex of excludes) {
        args.push(`--exclude=${ex}`);
    }
    args.push('-C', basePath, include);

    return new Promise((resolve, reject) => {
        const tar = spawn('tar', args);
        let stderr = '';

        tar.stderr.on('data', (chunk) => {
            stderr += chunk.toString();
        });

        tar.on('error', (err) => {
            try { fs.rmSync(tmpFile, { force: true }); } catch { /* noop */ }
            reject(new Error(`Falha ao executar o utilitário de compactação: ${err.message}`));
        });

        tar.on('close', (code) => {
            if (code !== 0) {
                // tar exits 1 for benign "file changed/removed as we read it"
                // warnings when reading live SQLite files that PocketBase is
                // actively writing. The archive is still structurally valid in
                // that case, so we accept it.
                const benign = /file (changed|removed) as we read it/i.test(stderr);
                if (!benign) {
                    try { fs.rmSync(tmpFile, { force: true }); } catch { /* noop */ }
                    reject(
                        new Error(
                            `A compactação falhou (código ${code}): ${
                                stderr.trim() || 'erro desconhecido'
                            }`,
                        ),
                    );
                    return;
                }
            }

            if (!fs.existsSync(tmpFile) || fs.statSync(tmpFile).size === 0) {
                try { fs.rmSync(tmpFile, { force: true }); } catch { /* noop */ }
                reject(new Error('O arquivo de backup foi gerado vazio. Tente novamente.'));
                return;
            }

            resolve(tmpFile);
        });
    });
}

// Stream an already-built archive file to the response and delete the temp
// file once done (or on client disconnect).
function sendArchive(res, { tmpFile, fileName }) {
    res.setHeader('Content-Type', 'application/gzip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');

    const cleanup = () => {
        try { fs.rm(tmpFile, { force: true }); } catch { /* noop */ }
    };

    const stream = fs.createReadStream(tmpFile);

    stream.on('error', (err) => {
        logger?.error?.('backup stream error', err);
        cleanup();
        try { res.end(); } catch { /* noop */ }
    });

    stream.on('close', cleanup);

    // If the client disconnects mid-download, stop reading and clean up.
    res.on('close', () => {
        if (!stream.destroyed) stream.destroy();
    });

    stream.pipe(res);
}

// 1) Export system source code (excludes secrets, database, deps, binaries).
router.get('/source', requireAdmin, async (req, res) => {
    const fileName = `backup-codigo-fonte-${dateStamp()}.tar.gz`;
    const tmpFile = await createArchive({
        basePath: WORKSPACE_ROOT,
        dir: WORKSPACE_ROOT,
        include: '.',
        excludes: [
            'node_modules',
            '.git',
            'pb_data',
            'apps/pocketbase/pb_data',
            'apps/pocketbase/pocketbase',
            '.env',
            'apps/api/.env',
            '.h5g_env',
            'vault',
            'apps/web/dist',
            'apps/api/logs',
            '.horizons',
        ],
    });
    sendArchive(res, { tmpFile, fileName });
});

// 2) Export the PocketBase database + uploaded files for restoration.
router.get('/database', requireAdmin, async (req, res) => {
    const fileName = `backup-banco-dados-${dateStamp()}.tar.gz`;
    const tmpFile = await createArchive({
        basePath: PB_DATA_DIR,
        dir: PB_DATA_DIR,
        include: '.',
        excludes: ['backups'],
    });
    sendArchive(res, { tmpFile, fileName });
});

export default router;
