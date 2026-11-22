/**
 * Push notification (Task 12.1A) — Expo Push API via fetch global (Node 22).
 * Hanya untuk PEMILIK dokumen, 4 status: VERIFY_FORWARD, SIGN_APPROVE,
 * VERIFY_REJECT, SIGN_REJECT. Tanpa hash/isi surat: payload HANYA
 * { documentId, status }. SSE web tidak tersentuh.
 *
 * Keterbatasan tercatat: receipt (push/getReceipts) TIDAK dicek. Token tidak
 * valid hanya terhapus bila tiket kirim langsung berstatus DeviceNotRegistered.
 */
const prisma = require('../config/prisma');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const BATCH_MAX = 100; // batas resmi Expo Push API per request
const TIMEOUT_MS = 10000;

/** Pesan per status — teks Indonesia, body penolakan TANPA alasan. */
const STATUS_MESSAGES = {
  VERIFY_FORWARD: {
    title: 'Dokumen Diverifikasi',
    body: 'Menunggu tanda tangan Kaprodi.',
  },
  SIGN_APPROVE: {
    title: 'Dokumen Selesai',
    body: 'Dokumen Anda sudah ditandatangani dan siap diunduh.',
  },
  VERIFY_REJECT: {
    title: 'Pengajuan Ditolak',
    body: 'Ketuk untuk melihat alasannya.',
  },
  SIGN_REJECT: {
    title: 'Pengajuan Ditolak',
    body: 'Ketuk untuk melihat alasannya.',
  },
};

/** Samarkan token untuk log: 6 karakter awal + '...'. */
function maskToken(token) {
  if (typeof token !== 'string' || token.length <= 6) return '...';
  return `${token.slice(0, 6)}...`;
}

/**
 * Kirim daftar pesan ke Expo Push API. Tidak melempar: seluruh kegagalan
 * (HTTP non-200, JSON rusak, timeout) ditangkap dan dicatat ringkas.
 * Mengembalikan daftar token yang harus dihapus (DeviceNotRegistered).
 */
async function sendBatch(messages) {
  const tokensToRemove = [];

  for (let i = 0; i < messages.length; i += BATCH_MAX) {
    const chunk = messages.slice(i, i + BATCH_MAX);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
        signal: controller.signal,
      });

      if (!response.ok) {
        console.warn(
          `[push] HTTP ${response.status} dari Expo Push API (${chunk.length} pesan)`,
        );
        continue;
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        console.warn('[push] Respons Expo Push API bukan JSON valid');
        continue;
      }

      const tickets = Array.isArray(payload?.data) ? payload.data : [];
      tickets.forEach((ticket, idx) => {
        if (ticket?.status === 'ok') return;
        const errName = ticket?.details?.error ?? 'UNKNOWN';
        const msg = ticket?.message ?? '';
        if (errName === 'DeviceNotRegistered') {
          const token = chunk[idx]?.to;
          if (typeof token === 'string') tokensToRemove.push(token);
          console.warn(`[push] DeviceNotRegistered, hapus token ${maskToken(token)}`);
        } else {
          // MessageTooBig, MessageRateExceeded, PusheReceiptNotExistError, dll:
          // hanya dicatat, token TIDAK dihapus.
          console.warn(`[push] Error tiket ${errName}: ${String(msg).slice(0, 120)}`);
        }
      });
    } catch (err) {
      console.warn(`[push] Gagal kirim batch: ${err?.message ?? err}`);
    } finally {
      clearTimeout(timer);
    }
  }

  return tokensToRemove;
}

/**
 * Push perubahan status ke semua perangkat pemilik dokumen.
 * Didesain non-blocking: dipanggil TANPA await di jalur utama; tidak pernah
 * melempar (seluruh badan try/catch + .catch di pemanggil tidak wajib).
 */
async function pushStatusChangeToUser(userId, status, documentId) {
  /** Samarkan id untuk log: 8 karakter awal + '...'. */
  const maskId = (v) => (typeof v === 'string' && v.length > 8 ? `${v.slice(0, 8)}...` : '...');

  try {
    const messageTemplate = STATUS_MESSAGES[status];
    if (!messageTemplate) {
      console.warn(`[push] status tidak dikenali: ${String(status)} doc=${maskId(documentId)} — tidak ada push`);
      return; // status lain: tidak ada push
    }

    if (!userId || !documentId) {
      console.warn(`[push] userId/documentId kosong status=${String(status)} — tidak ada push`);
      return;
    }

    const devices = await prisma.deviceToken.findMany({
      where: { user_id: userId },
      select: { token: true },
    });
    if (devices.length === 0) {
      console.log(`[push] tidak ada perangkat user=${maskId(userId)} status=${String(status)}`);
      return;
    }

    const messages = devices
      .filter((d) => typeof d.token === 'string' && d.token.startsWith('ExponentPushToken['))
      .map((d) => ({
        to: d.token,
        title: messageTemplate.title,
        body: messageTemplate.body,
        channelId: 'pengajuan_v3', // channel HIGH tanpa sound kustom (12.1-fix2)
        sound: 'default',
        data: { documentId, status }, // TANPA hash/isi surat
      }));

    if (messages.length === 0) {
      console.log(`[push] tidak ada perangkat user=${maskId(userId)} status=${String(status)} (token tak memenuhi format)`);
      return;
    }

    const tokensToRemove = await sendBatch(messages);

    if (tokensToRemove.length > 0) {
      await prisma.deviceToken.deleteMany({ where: { token: { in: tokensToRemove } } });
    }

    console.log(`[push] status=${String(status)} doc=${maskId(documentId)} tiket ok=${messages.length - tokensToRemove.length} error=${tokensToRemove.length}`);
  } catch (err) {
    // Tidak pernah melempar: push tidak boleh mengganggu jalur utama.
    console.warn(`[push] Gagal push status ${status}: ${err?.message ?? err}`);
  }
}

module.exports = { pushStatusChangeToUser };
