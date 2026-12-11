| ID          | Título    | Categoría | Color   | Descripción breve                  |
| ----------- | --------- | --------- | ------- | ---------------------------------- |
| `asteroids` | ASTEROIDS | SHOOTER   | magenta | Sobrevive al campo de asteroides.  |
| `tetris`    | TETRIS    | PUZZLE    | cyan    | Encaja las piezas y limpia líneas. |
| `arkanoid`  | ARKANOID  | ARCADE    | yellow  | Rompe todos los bloques con la bola. |
| `snake`     | SNAKE     | ARCADE    | green   | Come frutas y crece sin chocarte.  |
| `frogger`   | FROGGER   | ARCADE    | green   | Cruza la carretera y el río sin caer. |

Motores en `src/lib/<id>/`, registro en `src/lib/game-registry.ts` (SPEC 29: antes `lib/`). Reproductor en `src/app/play/`.
