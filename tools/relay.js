// The relay on this machine, for playing and testing without Cloudflare: tools/serve.js has one beside the game. What it does is in
// relay/room.js; this is only the lines. Node has no WebSocket server of its own, so here is as much of one as short texts need.
import { createHash } from 'node:crypto';
import { MAX_TEXT, PATH, createRoom } from '../relay/room.js';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'; // RFC 6455
const [TEXT, CLOSE, PING, PONG] = [1, 8, 9, 10];

function frame(kind, body) {
  const n = body.length;
  const head = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10);
  head[0] = 0x80 | kind;
  if (n < 126) head[1] = n;
  else if (n < 65536) { head[1] = 126; head.writeUInt16BE(n, 2); } else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, body]);
}

/** Take frames off the front of what has arrived: [frames, what is left]. */
function unframe(data) {
  const frames = [];
  for (;;) {
    if (data.length < 2) return [frames, data];
    let at = 2;
    let n = data[1] & 127;
    if (n === 126) { if (data.length < 4) return [frames, data]; n = data.readUInt16BE(2); at = 4; } else if (n === 127) { if (data.length < 10) return [frames, data]; n = Number(data.readBigUInt64BE(2)); at = 10; }
    if (n > 4 * MAX_TEXT) throw new Error('too long');
    if (data.length < at + 4 + n) return [frames, data];
    const mask = data.subarray(at, at + 4); // browsers always mask
    const body = Buffer.from(data.subarray(at + 4, at + 4 + n));
    for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
    frames.push({ last: (data[0] & 0x80) !== 0, kind: data[0] & 15, body });
    data = data.subarray(at + 4 + n);
  }
}

/** Give a node:http server a relay, on /room/CODE/ID. */
export function attachRelay(server) {
  const rooms = new Map();
  server.on('upgrade', (request, socket) => {
    const path = PATH.exec(request.url);
    const key = request.headers['sec-websocket-key'];
    if (!path || !key) { socket.end('HTTP/1.1 404 Not Found\r\n\r\n'); return; }
    const [, code, id] = path;
    socket.setNoDelay(true);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + GUID).digest('base64')}\r\n\r\n`);

    if (!rooms.has(code)) rooms.set(code, createRoom());
    const room = rooms.get(code);
    const put = (kind, body) => { if (socket.writable) socket.write(frame(kind, body)); };
    const line = {
      send: (text) => put(TEXT, Buffer.from(text)),
      close(why) { const body = Buffer.alloc(2); body.writeUInt16BE(why); put(CLOSE, body); socket.end(); },
    };
    if (!room.enter(id, line, Date.now())) { line.close(4001); return; }

    let data = Buffer.alloc(0);
    let parts = [];
    socket.on('data', (more) => {
      let frames;
      try { [frames, data] = unframe(Buffer.concat([data, more])); } catch { socket.destroy(); return; }
      for (const { last, kind, body } of frames) {
        if (kind === CLOSE) { put(CLOSE, body.subarray(0, 2)); socket.end(); return; }
        if (kind === PING) put(PONG, body);
        if (kind > TEXT) continue;
        parts.push(body);
        if (!last) continue;
        const text = Buffer.concat(parts).toString();
        parts = [];
        if (text === 'ping') line.send('pong');
        else room.hear(id, text, Date.now());
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => room.leave(id, line));
  });
}
