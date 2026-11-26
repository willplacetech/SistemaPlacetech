// Browser client for the backup/export Express routes.
// Sends the PocketBase auth token (base64 of the stored auth store) so the
// backend can verify the user and enforce the Administrador-only rule.
const API_SERVER_URL = '/hcgi/api';

function getPocketbaseToken() {
    const pocketbaseToken = localStorage.getItem('pocketbase_auth');
    if (!pocketbaseToken) return null;
    try {
        const bytes = new TextEncoder().encode(pocketbaseToken);
        const binary = String.fromCharCode(...bytes);
        return btoa(binary);
    } catch {
        return null;
    }
}

/**
 * Triggers a streamed file download from a backup endpoint.
 * @param {string} path  e.g. '/backup/source'
 * @returns {Promise<{ ok: boolean, status: number }>}
 */
async function downloadBackup(path) {
    const token = getPocketbaseToken();
    const response = await window.fetch(API_SERVER_URL + path, {
        method: 'GET',
        headers: {
            ...(token && { Authorization: `Bearer ${token}` }),
        },
    });

    if (!response.ok) {
        let message = `Falha na exportação (${response.status})`;
        try {
            const text = await response.text();
            const parsed = JSON.parse(text);
            message = parsed?.error?.message || parsed?.message || message;
        } catch {
            // keep default message
        }
        const error = new Error(message);
        error.status = response.status;
        throw error;
    }

    // Read filename from Content-Disposition when available.
    const cd = response.headers.get('Content-Disposition') || '';
    let fileName = `backup-${Date.now()}.tar.gz`;
    const match = cd.match(/filename="?([^";]+)"?/i);
    if (match) fileName = match[1];

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    return { ok: true, status: response.status, fileName };
}

const backupClient = {
    downloadBackup,
};

export default backupClient;

export { backupClient, downloadBackup };
