import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import router from "./routes";
import { logger } from "./lib/logger";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
app.use(cors());
app.use(
  clerkMiddleware({
    publishableKey: process.env.CLERK_DEV_PUBLISHABLE_KEY ?? process.env.CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_DEV_SECRET_KEY ?? process.env.CLERK_SECRET_KEY,
  }),
);
app.use((req, _res, next) => {
  const h = req.headers.authorization;
  let iss: string | undefined;
  try {
    const t = h?.replace(/^Bearer\s+/i, "");
    iss = JSON.parse(Buffer.from(t!.split(".")[1], "base64url").toString()).iss;
  } catch {}
  req.log.info({ iss, pk: process.env.CLERK_PUBLISHABLE_KEY?.slice(0, 20) }, "auth debug2");
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
