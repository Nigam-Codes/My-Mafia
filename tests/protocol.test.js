import test from "node:test";
import assert from "node:assert/strict";
import { makeCode, readCode, readGuestMessage, cleanAvatar, PROTOCOL } from "../src/net/protocol.js";

test("codes survive being read out, spaced, shouted or pasted as a link", () => {
  for (let i = 0; i < 200; i++) {
    const c = makeCode();
    assert.equal(readCode(c), c);
    assert.equal(readCode(` ${c.toUpperCase().slice(0, 3)} ${c.slice(3)} `), c);
    assert.equal(readCode(`https://example.com/My-Mafia/#join-${c}`), c);
  }
  for (const bad of ["", "abc", "abc0ef", "toolongcode", null]) assert.equal(readCode(bad), null);
});

test("guest messages are rebuilt, never passed through", () => {
  const m = readGuestMessage({ t: "act", a: { t: "vote", target: "p1", pid: "someone-else", evil: 1 } });
  assert.deepEqual(m, { t: "act", a: { t: "vote", target: "p1" } });
  for (const bad of [null, 3, "x", {}, { t: "act" }, { t: "act", a: { t: "advance" } }, { t: "act", a: { t: "modKill", pid: "p1" } }, { t: "act", a: { t: "chat", channel: "mafia", text: "x".repeat(5000) } }, { t: "hello", v: PROTOCOL, token: "t" }]) {
    assert.equal(readGuestMessage(bad), null, JSON.stringify(bad));
  }
  assert.equal(readGuestMessage({ t: "hello", v: 99 }).t, "mismatch");
});

test("avatars can only be a crest or a small jpeg", () => {
  assert.deepEqual(cleanAvatar({ photo: "javascript:alert(1)" }), { crest: 0 });
  assert.deepEqual(cleanAvatar({ photo: 'data:image/svg+xml;base64,AAAA' }), { crest: 0 });
  assert.deepEqual(cleanAvatar({ crest: 4, x: 1 }), { crest: 4 });
});
