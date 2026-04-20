import http from "node:http";

import {getListingDetail, getMarketplaceFeed} from "./routes/listings.js";
import {InMemoryListingRepository} from "./repository.js";

const repository = new InMemoryListingRepository();
const port = Number(process.env.PORT ?? 3001);

function sendJson(
  response: http.ServerResponse,
  statusCode: number,
  payload: unknown
): void {
  response.writeHead(statusCode, {"content-type": "application/json"});
  response.end(JSON.stringify(payload, jsonReplacer, 2));
}

function jsonReplacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}

const server = http.createServer(async (request: http.IncomingMessage, response: http.ServerResponse) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

  if (request.method === "GET" && url.pathname === "/health") {
    sendJson(response, 200, {ok: true});
    return;
  }

  if (request.method === "GET" && url.pathname === "/listings") {
    const result = await getMarketplaceFeed(repository, {
      category: (url.searchParams.get("category") as never) ?? undefined,
      locationTag: url.searchParams.get("location") ?? undefined,
      verifiedOnly: url.searchParams.get("verified") === "true"
    });
    sendJson(response, 200, result);
    return;
  }

  if (request.method === "GET" && url.pathname.startsWith("/listings/")) {
    const listingId = BigInt(url.pathname.split("/").pop() ?? "0");
    const result = await getListingDetail(repository, listingId);

    if (!result) {
      sendJson(response, 404, {error: "listing not found"});
      return;
    }

    sendJson(response, 200, result);
    return;
  }

  sendJson(response, 404, {error: "not found"});
});

server.listen(port, () => {
  console.log(`Declutter API listening on http://localhost:${port}`);
});
