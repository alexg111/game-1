// The relay at Cloudflare: one Durable Object for each room, which passes on what the players in it say to each other. What it does
// is in room.js; this is only the lines. Nothing is stored anywhere. relay/README.md says how it gets there and what it costs.

import { DurableObject } from 'cloudflare:workers';
import { PATH, createRoom } from './room.js';

/** Whose pages may call: the game's, and one that is being worked on. */
const PAGES = [/^https:\/\/alexg111\.github\.io$/, /^http:\/\/localhost:\d+$/];

export class Room extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.room = createRoom();
    this.lines = new Map(); // by the name of the line, since a socket is another object after the room has slept
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // without waking the room
    const sockets = state.getWebSockets();
    if (sockets.length > 0) this.room.restore(sockets.map((socket) => this.line(socket)), Date.now()); // it has slept, with everybody still on the line
  }

  /** Whose line this is, and the line itself as room.js knows it: [id, line]. */
  line(socket) {
    const { id, name } = socket.deserializeAttachment();
    const line = { send: (text) => socket.send(text), close: (why, text) => socket.close(why, text) };
    this.lines.set(name, line);
    return [id, line];
  }

  fetch(request) {
    const [, , id] = PATH.exec(new URL(request.url).pathname);
    const [theirs, ours] = Object.values(new WebSocketPair());
    if (this.room.hasSeat(id)) {
      this.ctx.acceptWebSocket(ours); // which lets the room sleep while nobody says anything
      ours.serializeAttachment({ id, name: crypto.randomUUID() });
      this.room.enter(...this.line(ours), Date.now());
    } else {
      ours.accept();
      ours.close(4001, 'full');
    }
    return new Response(null, { status: 101, webSocket: theirs });
  }

  webSocketMessage(socket, text) {
    this.room.hear(socket.deserializeAttachment().id, text, Date.now());
  }

  webSocketClose(socket) {
    const { id, name } = socket.deserializeAttachment();
    this.room.leave(id, this.lines.get(name));
    this.lines.delete(name);
  }

  webSocketError(socket) {
    this.webSocketClose(socket);
  }
}

export default {
  fetch(request, env) {
    const path = PATH.exec(new URL(request.url).pathname);
    if (!path || request.headers.get('Upgrade') !== 'websocket') return new Response('Nobody here but us bells.\n', { status: 404 });
    if (!PAGES.some((page) => page.test(request.headers.get('Origin') || ''))) return new Response('Not from there.\n', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(path[1])).fetch(request);
  },
};
