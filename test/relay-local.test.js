// The relay on this machine, with real sockets: the lines hold what the rules need of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { attachRelay } from '../tools/relay.js';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function until(what, ms = 2000) {
  for (let t = 0; t < ms; t += 5) { if (what()) return; await wait(5); }
  assert.fail(`never happened: ${what}`);
}

test('local relay: texts of every length go through whole, both ways, and the end of a line is noticed', async (t) => {
  const server = createServer();
  attachRelay(server);
  await new Promise((ok) => server.listen(0, ok));
  const { port } = server.address();
  t.after(() => server.close());
  const call = (id, code = 'KRTMB') => {
    const socket = new WebSocket(`ws://localhost:${port}/room/${code}/${id}`);
    const line = { socket, got: [], closed: null, word: () => JSON.parse(line.got.filter((m) => m[0] === '{').at(-1)) };
    socket.addEventListener('message', (e) => line.got.push(e.data));
    socket.addEventListener('close', (e) => { line.closed = e.code; });
    socket.addEventListener('error', () => {});
    return line;
  };
  const [a, b] = [call('aaaaaaaa'), call('bbbbbbbb')];
  await until(() => a.got.length > 0 && b.got.length > 0 && a.word().all.length === 2);
  for (const n of [1, 124, 125, 126, 127, 5000, 60000]) {
    const text = `=${'é'.repeat(n / 2)}${'x'.repeat(n)}`.slice(0, n);
    a.socket.send(text);
    await until(() => b.got.at(-1) === `aaaaaaaa${text}`);
  }
  a.socket.send('ping');
  await until(() => a.got.at(-1) === 'pong');

  const others = ['cccccccc', 'dddddddd'].map((id) => call(id));
  await until(() => a.word().all.length === 4);
  const fifth = call('eeeeeeee');
  await until(() => fifth.closed !== null);
  assert.equal(fifth.closed, 4001);
  const elsewhere = call('eeeeeeee', 'ZZZZZ');
  await until(() => elsewhere.got.length > 0);
  assert.deepEqual(elsewhere.word().all, ['eeeeeeee']);

  b.socket.close();
  await until(() => a.word().all.length === 3);
  const stranger = call('no', 'nowhere');
  await until(() => stranger.closed !== null);
  for (const line of [a, elsewhere, ...others]) line.socket.close();
  await until(() => a.closed !== null);
});
