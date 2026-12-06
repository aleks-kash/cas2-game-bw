import './style.css';
import { Game } from './core/Game';

const o_canvas = document.getElementById('render_canvas') as HTMLCanvasElement | null;
const o_hudRoot = document.getElementById('hud_overlay');

if (!o_canvas || !o_hudRoot) {
  throw new Error('Не найден canvas или контейнер HUD');
}

const o_game = new Game(o_canvas, o_hudRoot);
o_game.start();

