import { App } from "./core.js";
import FrogGame from "./games/frog.js";
import WhackGame from "./games/whack.js";
import PacmanGame from "./games/pacman.js";
import BeeGame from "./games/bee.js";
import BrickGame from "./games/brick.js";
import BubbleGame from "./games/bubble.js";
import TetrisGame from "./games/tetris.js";
import SnakeGame from "./games/snake.js";
import MatchGame from "./games/match.js";
import ZumaGame from "./games/zuma.js";
import DownGame from "./games/down.js";
import MinesGame from "./games/mines.js";

App.init({
  frog: FrogGame,
  mole: WhackGame,
  pacman: PacmanGame,
  bee: BeeGame,
  brick: BrickGame,
  bubble: BubbleGame,
  tetris: TetrisGame,
  snake: SnakeGame,
  match: MatchGame,
  zuma: ZumaGame,
  down: DownGame,
  mines: MinesGame,
});
