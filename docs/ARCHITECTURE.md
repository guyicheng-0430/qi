# Architecture

The board has 81 numbered cells. Internal walls use sorted `a:b` cell-edge IDs. `engine.js` is independent of the DOM and rejects invalid actions without mutating input state. `reach` uses BFS and blocks permanent/temporary walls plus pieces. `regions` uses flood fill and permanent walls only. A turn passes through MOVE → BUILD → optional POST_BUILD → next turn or GAME_OVER. Temporary seals are removed when their owner next starts moving.

The browser app records every validated action and the resulting state for replay and JSON export. Import replays every action against the engine and compares the final state. AI uses the same action validator; difficult AI scores a shallow beam in a Web Worker to avoid blocking interaction.
