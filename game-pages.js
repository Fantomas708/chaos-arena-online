'use strict';
const room = new URLSearchParams(location.search).get('room');
if (room && /^[a-f0-9]{6}$/i.test(room)) {
  const arena = document.getElementById('arena');
  const game = new URL(arena.src);
  game.searchParams.set('room', room.toUpperCase());
  arena.src = game.href;
}
