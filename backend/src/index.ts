import { config } from "./config.js";
import { createApp } from "./http/server.js";

const app = await createApp({ syncOnStart: true });
const port = await app.listen(config.port);
console.log(`ArenaGo escuchando en http://${config.host}:${port}`);
console.log(`Debug: http://${config.host}:${port}/debug`);
