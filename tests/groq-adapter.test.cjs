const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {stripTypeScriptTypes} = require('node:module');
const source = fs.readFileSync(path.join(__dirname,'../src/lib/ai/groq.ts'),'utf8');
const {createGroqClient} = new Function(stripTypeScriptTypes(source).replace(/export /g,'')+'\nreturn {createGroqClient};')();

test('Groq adapter supports JSON, byte-fragmented streams, limits and failures', async () => {
  const original = global.fetch;
  try {
    let body;
    global.fetch = async (url, options) => {
      assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
      assert.equal(options.headers.Authorization,'Bearer test-key');
      body = JSON.parse(options.body);
      return Response.json({choices:[{message:{content:'{"score":4}'}}]});
    };
    const client=createGroqClient('test-key');
    const response=await client.models.generateContent({model:'openai/gpt-oss-20b',contents:'Grade answer',config:{responseMimeType:'application/json'}});
    assert.equal(JSON.parse(response.text).score,4);
    assert.deepEqual(body.response_format,{type:'json_object'});
    assert.ok(body.messages[0].content.includes('JSON'));
    const bytes=new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Salom 👋"}}]}\r\n\r\ndata: [DONE]\n');
    global.fetch=async()=>new Response(new ReadableStream({start(controller){for(const byte of bytes)controller.enqueue(Uint8Array.of(byte));controller.close();}}));
    let text='';for await(const chunk of await client.models.generateContentStream({model:'test',contents:'Hello'}))text+=chunk.text;
    assert.equal(text,'Salom 👋');
    global.fetch=async()=>new Response('sensitive provider detail',{status:429});
    await assert.rejects(()=>client.models.generateContent({model:'test',contents:'Hello'}),/rate limit/);
    global.fetch=async()=>new Response('sensitive provider detail',{status:401});
    await assert.rejects(()=>client.models.generateContent({model:'test',contents:'Hello'}),error=>error.message.includes('401')&&!error.message.includes('sensitive'));
    global.fetch=async()=>Response.json({choices:[]});
    await assert.rejects(()=>client.models.generateContent({model:'test',contents:'Hello'}),/no answer/);
  } finally { global.fetch=original; }
});
