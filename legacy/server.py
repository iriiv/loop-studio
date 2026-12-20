#!/usr/bin/env python3
"""Pixel Press — локальный мост между страницей, Blender и FFmpeg (Python 3.9+)."""
import argparse
import base64
import binascii
import errno
import http.client
import io
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import struct
import subprocess
import tempfile
import threading
import wave
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = Path(__file__).resolve().parent
HOST = "127.0.0.1"
COLOR = re.compile(r"#[a-fA-F0-9]{6}")
MAX_BODY = 4 * 1024**2
JOB_LIMIT = 5


def find_binary(name, paths):
    for path in [os.environ.get(name.upper() + "_PATH"), shutil.which(name), *paths]:
        if path and Path(path).is_file() and os.access(path, os.X_OK):
            return str(path)
    return None


BLENDER = find_binary("blender", [
    folder / "Blender.app/Contents/MacOS/Blender" for folder in (
        Path("/Applications"), Path.home() / "Applications",
        Path.home() / "Library/Application Support/Steam/steamapps/common/Blender",
    )
])
FFMPEG = find_binary("ffmpeg", ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"])


def validate(body):
    """Only scene data can cross from the page to Blender. No paths or options."""
    cfg = body["config"]
    render = body["render"]
    if type(render) is not bool or not isinstance(cfg, dict):
        raise ValueError
    width, height, fps = cfg["width"], cfg["height"], cfg["fps"]
    if (any(type(i) is not int for i in (width, height, fps))
            or width not in (360, 540, 720, 1080) or height * 9 != width * 16
            or fps not in (24, 30, 60)):
        raise ValueError
    for name, lo, hi in (("seconds", 8, 24), ("strength", 0, 1)):
        if type(cfg[name]) not in (int, float) or not lo <= cfg[name] <= hi:
            raise ValueError
    if (not COLOR.fullmatch(cfg["background"]) or type(cfg["labels"]) is not bool
            or cfg["material"] not in ("jelly", "matte", "metal")):
        raise ValueError

    levels = cfg["levels"]
    if not isinstance(levels, list) or not 4 <= len(levels) <= 7:
        raise ValueError
    for i, level in enumerate(levels):
        n = 2 ** i
        colors = level["colors"]
        if (type(level["n"]) is not int or level["n"] != n
                or not isinstance(colors, list) or len(colors) != n * n
                or not all(COLOR.fullmatch(c) for c in colors)):
            raise ValueError
    config = {k: cfg[k] for k in ("width", "height", "fps", "seconds", "material",
                                  "strength", "background", "labels")}
    config["levels"] = [dict(n=level["n"], colors=level["colors"]) for level in levels]

    if "captionMask" in cfg:
        mask = cfg["captionMask"]
        if not isinstance(mask, str) or len(base64.b64decode(mask, validate=True)) != 960 * 112:
            raise ValueError
        config["captionMask"] = mask
    pcm = None
    if body.get("audio") is not None:
        data = base64.b64decode(body["audio"], validate=True)
        samples = round(config["seconds"] * 44100)
        with wave.open(io.BytesIO(data), "rb") as sound:
            if sound.getparams()[:4] != (1, 2, 44100, samples):
                raise ValueError
            pcm = sound.readframes(samples)
            if len(pcm) != samples * 2:
                raise ValueError
    return config, render, pcm


class Job:
    def __init__(self, base):
        self.id = secrets.token_hex(16)
        self.folder = base / self.id
        self.cancel = threading.Event()
        self.status = {"state": "running", "progress": 0.01, "message": "Запускаем Blender…"}

    def process(self, cmd, count=0):
        log = self.folder / "render.log"
        with log.open("ab") as output, subprocess.Popen(
            cmd, cwd=self.folder, stdin=subprocess.DEVNULL,
            stdout=output, stderr=subprocess.STDOUT, start_new_session=True,
        ) as child:
            while child.poll() is None:
                if self.cancel.wait(0.35):
                    child.terminate()
                    try:
                        child.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        child.kill()
                    return
                if count:
                    done = sum(f.endswith(".png") for f in os.listdir(self.folder / "frames"))
                    if done:
                        self.status = dict(state="running", progress=0.03 + 0.91 * done / count,
                                           message=f"Blender · кадр {done} из {count}")
        if child.returncode:
            with log.open("rb") as file:
                file.seek(max(0, log.stat().st_size - 2500))
                print(file.read().decode("utf-8", "replace"), flush=True)
            program = "Blender" if cmd[0] == BLENDER else "FFmpeg"
            raise RuntimeError(f"Ошибка {program}. Подробности в окне Терминала.")

    def run(self, cfg, render, pcm):
        frames = self.folder / "frames"
        try:
            self.folder.mkdir()
            (self.folder / "config.json").write_text(json.dumps(cfg), encoding="utf-8")
            if pcm:
                with wave.open(str(self.folder / "sound.wav"), "wb") as wav:
                    wav.setparams((1, 2, 44100, 0, "NONE", "not compressed"))
                    wav.writeframes(pcm)
            cmd = [BLENDER, "-b", "--factory-startup", "--python-exit-code", "1",
                   "-P", str(BASE / "blender_press.py"), "--",
                   str(self.folder / "config.json"), str(self.folder / "press.blend")]
            count = 0
            if render:
                frames.mkdir()
                cmd.append(str(frames))
                count = round(cfg["fps"] * cfg["seconds"])
            self.process(cmd, count)
            if not self.cancel.is_set() and not (self.folder / "press.blend").is_file():
                raise RuntimeError("Blender не сохранил файл проекта.")
            if render and not self.cancel.is_set():
                self.status = dict(state="running", progress=0.95, message="Собираем MP4…")
                if len(list(frames.glob("*.png"))) != count:
                    raise RuntimeError("Blender сохранил не все кадры.")
                encode = [FFMPEG, "-nostdin", "-loglevel", "error", "-framerate", str(cfg["fps"]),
                          "-start_number", "1", "-i", "frames/%04d.png"]
                if pcm:
                    encode += ["-i", "sound.wav", "-c:a", "aac", "-b:a", "160k"]
                encode += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16",
                           "-movflags", "+faststart", "press.mp4"]
                self.process(encode)
            status = dict(state="done", progress=1, message="Готово")
        except (OSError, RuntimeError) as error:
            print(error, flush=True)
            msg = str(error) if isinstance(error, RuntimeError) else "Проверьте свободное место и доступ к файлам."
            status = dict(state="error", progress=0, message=msg)
        finally:
            shutil.rmtree(frames, ignore_errors=True)
        if self.cancel.is_set():
            status = dict(state="cancelled", progress=0, message="Создание отменено")
        self.status = status


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def send_data(self, code, mime, size):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'")

    def reply(self, body, code=200):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_data(code, "application/json; charset=utf-8", len(data))
        self.send_header("X-Pixel-Press", "1")
        self.end_headers()
        self.wfile.write(data)

    def serve_file(self, file, mime, download=False):
        try:
            opened = file.open("rb")
        except OSError:
            return self.reply({"error": "Файл не найден."}, 404)
        with opened:
            self.send_data(200, mime, os.fstat(opened.fileno()).st_size)
            if download:
                self.send_header("Content-Disposition", f'attachment; filename="{file.name}"')
            self.end_headers()
            shutil.copyfileobj(opened, self.wfile)

    def handle_api(self):
        host = f"{HOST}:{self.server.server_port}"
        origin = self.headers.get("Origin")
        post = self.command == "POST"
        path = self.path.partition("?")[0]
        if (self.headers.get("Host") != host or origin not in (None, "http://" + host)
                or (path.startswith("/api/") and self.headers.get("Sec-Fetch-Site") == "cross-site")
                or (post and not origin and self.headers.get_content_type() != "application/json")):
            return self.reply({"error": "Откройте страницу через Запустить.command."}, 403)

        if not post:
            if path in ("/", "/index.html"):
                return self.serve_file(BASE / "index.html", "text/html; charset=utf-8")
            if path == "/api/info":
                return self.reply({"blender": bool(BLENDER), "ffmpeg": bool(FFMPEG)})
        elif path == "/api/start":
            return self.start_job()

        match = re.fullmatch(r"/api/(status|cancel|file)/([a-f0-9]{32})(?:/(press\.(?:blend|mp4)))?", path)
        if match:
            operation, job_id, filename = match.groups()
            job = self.server.jobs.get(job_id)
            if job and post and operation == "cancel":
                job.cancel.set()
                return self.reply(job.status)
            if job and not post:
                if operation == "status":
                    return self.reply(job.status)
                if operation == "file" and filename and job.status["state"] == "done":
                    mime = "video/mp4" if filename.endswith(".mp4") else "application/octet-stream"
                    return self.serve_file(job.folder / filename, mime, True)
        return self.reply({"error": "Задание не найдено. Создайте его заново."}, 404)

    def start_job(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if self.headers.get_content_type() != "application/json" or not 0 < length <= MAX_BODY:
                raise ValueError
            cfg, render, pcm = validate(json.loads(self.rfile.read(length)))
        except (ValueError, KeyError, TypeError, RecursionError, EOFError, binascii.Error, wave.Error, struct.error):
            return self.reply({"error": "Проверьте параметры анимации и звука."}, 400)
        if not BLENDER or (render and not FFMPEG):
            missing = "Blender" if not BLENDER else "FFmpeg"
            return self.reply({"error": f"Не удалось найти {missing}."}, 503)

        server = self.server
        with server.lock:
            if server.stopping or (server.worker and server.worker.is_alive()):
                return self.reply({"error": "Дождитесь завершения текущего задания."}, 409)
            if len(server.jobs) >= JOB_LIMIT:
                oldest = server.jobs.pop(next(iter(server.jobs)))
                shutil.rmtree(oldest.folder, ignore_errors=True)
            job = Job(server.folder)
            server.jobs[job.id] = job
            server.worker = threading.Thread(target=job.run, args=(cfg, render, pcm), daemon=False)
            server.worker.start()
        self.reply({"id": job.id})

    def do_GET(self):
        try:
            self.handle_api()
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            pass

    do_POST = do_GET


def already_running(port):
    client = http.client.HTTPConnection(HOST, port, timeout=1)
    try:
        client.request("GET", "/api/info")
        return client.getresponse().getheader("X-Pixel-Press") == "1"
    except (OSError, http.client.HTTPException):
        return False
    finally:
        client.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true", help="Не открывать браузер")
    parser.add_argument("--port", type=int, default=8941, help="Первый порт")
    args = parser.parse_args()
    for port in range(args.port, args.port + 10):
        url = f"http://{HOST}:{port}/"
        try:
            server = ThreadingHTTPServer((HOST, port), Handler)
        except OSError as error:
            if error.errno != errno.EADDRINUSE:
                raise
            if already_running(port):
                print(f"Pixel Press уже запущен. {url}")
                if not args.no_open:
                    webbrowser.open(url)
                return
            continue
        break
    else:
        raise SystemExit("Нет свободного порта. Закройте лишние локальные серверы.")

    with server, tempfile.TemporaryDirectory(prefix="PixelPress-") as folder:
        server.folder = Path(folder)
        server.lock = threading.Lock()
        server.jobs = {}
        server.worker = None
        server.stopping = False
        for sig in (signal.SIGTERM, signal.SIGHUP):
            signal.signal(sig, signal.default_int_handler)
        print(f"Pixel Press   {url}\nОставьте окно открытым до скачивания файлов. "
              "Для остановки нажмите Ctrl+C.", flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nОстанавливаем Pixel Press…")
        finally:
            with server.lock:
                server.stopping = True
                for job in server.jobs.values():
                    job.cancel.set()
            if server.worker:
                server.worker.join()


if __name__ == "__main__":
    main()
