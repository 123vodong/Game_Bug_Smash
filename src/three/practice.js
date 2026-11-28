import { isChampionId } from '../../shared/moba/champions.js';
import { makeWorld } from '../entities/moba/world.js';
import * as Renderer from './core/Renderer.js';
import { launchOffline } from './screens/select.js';

const params = new URLSearchParams(location.search);
const picked = params.get('champ');
const champ = isChampionId(picked) ? picked : 'embedded';
const status = document.getElementById('practice-status');
const world = makeWorld({
  id: 'practice', w: 2600, h: 1900,
  fountain: { blue: { x: 260, y: 1630 }, red: { x: 2340, y: 260 } }
});

async function play() {
  status.hidden = false;
  status.textContent = 'Đang mở sân tập';
  const handle = await launchOffline({
    champ, name: params.get('name') || 'Tester', sandbox: true, world, practiceGround: true
  }, { Renderer }, play, {
    onPlayAgain: play,
    onExit: () => { location.href = new URL('../../index.html', import.meta.url).href; }
  });
  handle.source.send('startNow');
  status.textContent = 'Chuột phải để đi hoặc đánh · Rê chuột và dùng Q W E R';
  setTimeout(() => { status.hidden = true; }, 6500);
}

play().catch(error => {
  status.textContent = 'Lỗi mở sân tập: ' + error.message;
  console.error(error);
});
