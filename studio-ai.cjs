// Optional local bridge. Start with `node studio-ai.cjs` on Node.js 22+.
const http = require('node:http')
const { readFile } = require('node:fs/promises')
const path = require('node:path')

const host = '127.0.0.1'
const port = 8942
const origin = `http://${host}:${port}`
const endpoint = 'https://api.openai.com/v1/images/generations'
const maxBytes = 24 * 1024
const maxCharacters = 1800
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

const apiErrors = {
  400: 'Проверьте описание фона, выбранную модель и доступные параметры генерации.',
  401: 'Проверьте OPENAI_API_KEY и перезапустите локальный сервер.',
  403: 'У проекта OpenAI нет доступа к генерации. Проверьте права и верификацию организации.',
  404: 'Модель недоступна. Проверьте OPENAI_IMAGE_MODEL и перезапустите сервер.',
  429: 'Проверьте лимиты и баланс API OpenAI или повторите запрос позже.'
}

function send(res, status, type, body) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'",
    'Cross-Origin-Resource-Policy': 'same-origin'
  })
  res.end(body)
}

function json(res, status, data) {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(data))
}

function error(res, status, message) {
  json(res, status, {error: message})
}

function createServer() {
  const key = process.env.OPENAI_API_KEY?.trim()
  const model = process.env.OPENAI_IMAGE_MODEL?.trim() || 'gpt-image-2.5-flare'
  const size = /-(flare|sunburst)$/.test(model) ? '864x1536' : '1024x1536'
  let active = false

  async function handle(req, res) {
    const site = req.headers['sec-fetch-site']
    const from = req.headers.origin
    const route = req.url.split('?')[0]
    if (req.headers.host !== `${host}:${port}` || (from && from !== origin)) {
      return error(res, 403, 'Откройте Loop Studio по локальному адресу сервера.')
    }
    if (req.method === 'GET' && (route === '/' || route === '/index.html')) {
      const html = await readFile(path.join(__dirname, 'index.html'))
      return send(res, 200, 'text/html; charset=utf-8', html)
    }
    if (route !== '/api/art') return error(res, 404, 'Адрес не найден.')
    if (site && site !== 'same-origin' && site !== 'none') {
      return error(res, 403, 'Запросы с других сайтов запрещены.')
    }
    if (req.method === 'GET') return json(res, 200, {enabled: Boolean(key), model})
    if (req.method !== 'POST') return error(res, 405, 'Метод не поддерживается.')
    if (from !== origin || (site && site !== 'same-origin')) {
      return error(res, 403, 'Генерация доступна только из локального редактора.')
    }
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return error(res, 415, 'Ожидается JSON с описанием фона.')
    }
    if (!key) return error(res, 503, 'Задайте OPENAI_API_KEY и перезапустите сервер.')
    if (Number(req.headers['content-length']) > maxBytes) return error(res, 413, 'Запрос слишком большой.')

    const chunks = []
    let bytes = 0
    for await (const chunk of req) {
      bytes += chunk.length
      if (bytes > maxBytes) return error(res, 413, 'Запрос слишком большой.')
      chunks.push(chunk)
    }
    let prompt
    try {
      prompt = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.prompt
    } catch {
      return error(res, 400, 'Некорректный JSON.')
    }
    if (typeof prompt !== 'string' || !prompt.trim() || [...prompt.trim()].length > maxCharacters) {
      return error(res, 400, `Введите описание длиной от 1 до ${maxCharacters} символов.`)
    }
    if (active) return error(res, 409, 'Дождитесь завершения текущей генерации.')
    if (res.destroyed) return
    active = true
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 180000)
    res.once('close', () => controller.abort())
    try {
      // Neither the track nor any other client-provided fields are sent.
      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: controller.signal,
        headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
        body: JSON.stringify({
          model, prompt: prompt.trim(), n: 1, size, quality: 'low', output_format: 'png'
        })
      })
      if (!response.ok) {
        await response.body?.cancel()
        return error(res, response.status, apiErrors[response.status] || 'Сервис OpenAI не смог создать фон.')
      }
      const encoded = (await response.json()).data?.[0]?.b64_json
      const image = typeof encoded === 'string' ? Buffer.from(encoded, 'base64') : null
      if (!image?.subarray(0, 8).equals(pngSignature)) {
        return error(res, 502, 'OpenAI не вернул PNG. Проверьте модель генерации изображений.')
      }
      send(res, 200, 'image/png', image)
    } catch {
      if (res.destroyed) return
      if (controller.signal.aborted) return error(res, 504, 'Превышено время ожидания ответа OpenAI.')
      error(res, 502, 'Ошибка связи с OpenAI. Проверьте подключение к интернету.')
    } finally {
      clearTimeout(timer)
      active = false
    }
  }

  return http.createServer({requestTimeout: 15000}, (req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent && !res.destroyed) error(res, 500, 'Ошибка локального сервера.')
    })
  })
}

if (require.main === module) {
  const server = createServer()
  server.on('error', () => {
    console.error(`Не удалось запустить Loop Studio. Проверьте, свободен ли порт ${port}.`)
    process.exitCode = 1
  })
  server.listen(port, host, () => {
    console.log(`Loop Studio   ${origin}/#rhythm`)
    if (!process.env.OPENAI_API_KEY?.trim()) console.log('Без OPENAI_API_KEY доступны встроенные темы.')
    console.log('Для остановки нажмите Ctrl+C.')
  })
}

module.exports = {createServer}
