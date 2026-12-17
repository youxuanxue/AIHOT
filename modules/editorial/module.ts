import { defineModule } from "@aihot/contracts/modules";

export const EDITORIAL_MODULE = defineModule({
  name: "editorial",
  apiPaths: [/^\/api\/admin\/editorial(?:\/|$)/],
});
