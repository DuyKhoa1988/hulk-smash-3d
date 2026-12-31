// Lightweight 2-player real-time Co-op over WebRTC P2P (PeerJS)
// Runs directly on GitHub Pages with zero backend server required.

const PEER_PREFIX = 'hulk-coop-';

export class CoopManager {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.role = null; // 'host' | 'guest' | null
    this.roomCode = '';
    this.connected = false;
    this.onReady = null;
    this.onConnected = null;
    this.onData = null;
    this.onClose = null;
    this.onError = null;
  }

  _ensurePeerLib() {
    if (typeof window !== 'undefined' && window.Peer) return true;
    return false;
  }

  createRoom() {
    this.disconnect();
    if (!this._ensurePeerLib()) {
      this.onError?.('Không tải được thư viện kết nối 2 người. Kiểm tra mạng nhé!');
      return null;
    }
    this.role = 'host';
    this.roomCode = String(1000 + Math.floor(Math.random() * 9000));
    const peerId = `${PEER_PREFIX}${this.roomCode}`;

    this.peer = new window.Peer(peerId, { debug: 0 });
    this.peer.on('open', () => {
      this.onReady?.(this.roomCode);
    });
    this.peer.on('connection', (conn) => {
      if (this.conn) {
        try { this.conn.close(); } catch {}
      }
      this._attachConn(conn);
    });
    this.peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        // Retry once with another 4-digit code
        this.createRoom();
        return;
      }
      this.onError?.('Lỗi kết nối phòng 2 người.');
    });
    return this.roomCode;
  }

  joinRoom(code) {
    this.disconnect();
    if (!this._ensurePeerLib()) {
      this.onError?.('Không tải được thư viện kết nối 2 người.');
      return;
    }
    const clean = String(code || '').replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      this.onError?.('Vui lòng nhập đủ 4 số phòng!');
      return;
    }
    this.role = 'guest';
    this.roomCode = clean;

    this.peer = new window.Peer({ debug: 0 });
    this.peer.on('open', () => {
      const conn = this.peer.connect(`${PEER_PREFIX}${clean}`, { reliable: false });
      this._attachConn(conn);
    });
    this.peer.on('error', () => {
      this.onError?.('Chưa tìm thấy phòng này! Kiểm tra lại 4 số nhé.');
    });
  }

  _attachConn(conn) {
    this.conn = conn;
    conn.on('open', () => {
      this.connected = true;
      this.onConnected?.(this.role, this.roomCode);
    });
    conn.on('data', (payload) => {
      this.onData?.(payload);
    });
    conn.on('close', () => {
      this.connected = false;
      this.conn = null;
      this.onClose?.();
    });
    conn.on('error', () => {
      this.onError?.('Mất kết nối với đồng đội.');
    });
  }

  send(payload) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(payload);
      } catch {
        // ignore dropped unreliable packets
      }
    }
  }

  disconnect() {
    this.connected = false;
    if (this.conn) {
      try { this.conn.close(); } catch {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.role = null;
    this.roomCode = '';
  }
}
