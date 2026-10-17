// `node --import` preload: registers loader.mjs before any import resolves.

import { register } from "node:module";

register("./loader.mjs", import.meta.url);
