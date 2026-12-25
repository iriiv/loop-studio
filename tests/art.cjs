// node tests/art.cjs — real request handler, in-memory HTTP streams, no sockets.
const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { Readable } = require('node:stream')
const { createServer } = require('../studio-ai.cjs')

const key = 'mock-api-key-never-send'
const payload = JSON.stringify({prompt: '  Северное сияние  ', model: 'ignored', audio: 'ignored'})
const headers = {
  host: '127.0.0.1:8942',
  origin: 'http://127.0.0.1:8942',
  'sec-fetch-site': 'same-origin',
  'content-type': 'application/json; charset=utf-8'
}

function server(apiKey = '', model = '') {
  const previous = process.env
  try {
    process.env = {...previous, OPENAI_API_KEY: apiKey, OPENAI_IMAGE_MODEL: model}
    return createServer()
  } finally {
    process.env = previous
  }
}

function request(app, {method = 'POST', url = '/api/art', body = payload, extra = {}} = {}) {
  return new Promise(resolve => {
    const req = Object.assign(Readable.from([Buffer.from(body)]), {
      method, url, headers: {...headers, ...extra}
    })
    const res = new EventEmitter()
    res.writeHead = (status, fields) => Object.assign(res, {status, fields})
    res.end = data => resolve({status: res.status, headers: res.fields, data})
    app.emit('request', req, res)
  })
}

test('static files, disabled API, request validation and origin isolation', async t => {
  const calls = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected API call') })
  const disabled = server()
  const app = server(key, 'custom-model')
  const get = (app, url) => request(app, {method:'GET', url})
  const html = await get(disabled, '/')
  assert.equal(html.status, 200)
  assert.match(html.headers['Content-Type'], /^text\/html/)
  assert.equal((await get(app, '/studio-ai.cjs')).status, 404)
  assert.deepEqual(JSON.parse((await get(disabled)).data), {enabled:false, model:'gpt-image-2.5-flare'})
  assert.deepEqual(JSON.parse((await get(app)).data), {enabled:true, model:'custom-model'})
  assert.equal((await request(disabled)).status, 503)
  assert.equal((await request(app, {method:'DELETE'})).status, 405)
  for (const extra of [{origin:undefined}, {origin:'null'}, {host:'example.com'}, {'sec-fetch-site':'cross-site'}]) {
    const result = await request(app, {extra})
    assert.equal(result.status, 403)
    assert.equal(result.headers['Access-Control-Allow-Origin'], undefined)
  }
  assert.equal((await request(app, {extra:{'content-type':'text/plain'}})).status, 415)
  for (const body of ['bad json', 'null', '{}', '{"prompt":" "}', JSON.stringify({prompt:'x'.repeat(1801)})]) {
    assert.equal((await request(app, {body})).status, 400)
  }
  assert.equal((await request(app, {body:'x'.repeat(25000)})).status, 413)
  assert.equal((await request(app, {extra:{'content-length':'25000'}})).status, 413)
  assert.equal(calls.mock.callCount(), 0)
})

test('one art request at a time, only prompt forwarded, PNG bytes preserved', async t => {
  const pending = Promise.withResolvers()
  const calls = t.mock.method(globalThis, 'fetch', () => pending.promise)
  const app = server(key)
  const first = request(app)
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+y3hsAAAAASUVORK5CYII='
  try {
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.mock.callCount(), 1)
    const [url, options] = calls.mock.calls[0].arguments
    assert.equal(url, 'https://api.openai.com/v1/images/generations')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Authorization, 'Bearer ' + key)
    assert.equal(options.redirect, 'error')
    assert.deepEqual(JSON.parse(options.body), {
      model:'gpt-image-2.5-flare', prompt:'Северное сияние', size:'864x1536', quality:'low', n:1, output_format:'png'
    })
    calls.mock.mockImplementationOnce(() => Response.json({}))
    assert.equal((await request(app)).status, 409)
    assert.equal(calls.mock.callCount(), 1)
  } finally {
    pending.resolve(Response.json({data:[{b64_json:png}]}))
  }
  const result = await first
  assert.equal(result.status, 200)
  assert.equal(result.headers['Content-Type'], 'image/png')
  assert.deepEqual(result.data, Buffer.from(png,'base64'))
})

test('upstream errors never expose secrets or lock the next request', async t => {
  const app = server(key)
  const calls = t.mock.method(globalThis, 'fetch', () => { throw Error(key) })
  for (const status of [400,401,403,404,429,500]) {
    calls.mock.mockImplementationOnce(() => new Response(key, {status}))
    const result = await request(app)
    assert.equal(result.status, status)
    assert.ok(JSON.parse(result.data).error)
    assert.ok(!result.data.includes(key))
  }
  calls.mock.mockImplementationOnce(() => Response.json({data:[{b64_json:'abcd'}]}))
  assert.equal((await request(app)).status, 502)
  const networkError = await request(app)
  assert.equal(networkError.status, 502)
  assert.ok(!networkError.data.includes(key))
})
