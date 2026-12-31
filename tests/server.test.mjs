import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { handle } from "../server.mjs";
async function simulate(path, origin, send, google=async()=>{throw Error("Unexpected call")}) {
  const host = "127.0.0.1:" + (Number(process.env.PORT) || 4173);
  const input = Object.assign(Readable.from(['{"q":"test"}']), {
    url: path,
    method: path === "/" ? "GET" : "POST",
    headers: {
      host,
      origin: origin || "http://" + host,
      "content-type": "application/json",

    },
  });
  const output = {
    writeHead(code) {
      this.code = code;
    },
    end(body) {
      this.body = body;
    },
  };
  await handle(input, output, send, google);
  return output;
}
test("local build selects same-origin API routing", async () => {
  const result = await simulate("/");
  assert.equal(result.code, 200);
  assert.match(result.body, /window.scoutProxy=true/);
});
test("proxy limits destinations and rejects cross-origin callers", async () => {
  assert.equal((await simulate("/api/maps", "https://example.org")).code, 403);
  assert.equal((await simulate("/api/unknown")).code, 404);
});
test("local Google paths dispatch to the browser without credentials",async()=>{
 for(const endpoint of ["maps","email","search","phone"]){
 const result=await simulate("/api/"+endpoint,null,null,async (path,body)=>{
 assert.equal(path,endpoint);assert.deepEqual(body,{q:"test"});return {ok:true}
 })
 assert.equal(result.code,200);assert.equal(JSON.parse(result.body).ok,true)
 }
})
test("provider errors are shown and map data is fetched from a fixed destination",async()=>{
 const failure=await simulate('/api/maps',null,null,async()=>{throw Error('Cannot load Google')})
 assert.equal(failure.code,502);assert.equal(JSON.parse(failure.body).error,'Cannot load Google')
 const geo=await simulate("/api/geo",null,async(url,options)=>{
 assert.deepEqual(Object.keys(options.headers),['User-Agent'])
 assert.ok(url.startsWith('https://nominatim.openstreetmap.org/search?'))
 return Response.json([])
 })
 assert.equal(geo.code,200)
})