#!/usr/bin/env python3
"""终端版贪吃蛇的网络层：HTTP API + 手写 WebSocket（纯标准库）。"""
from __future__ import annotations

import base64
import json
import os
import queue
import socket
import ssl
import struct
import sys
import threading
import time
import urllib.error
import urllib.request

HOST = os.environ.get("SNAKECLI_HOST", "snake-online.pc.ci")
PORT = int(os.environ.get("SNAKECLI_PORT", "443"))
TLS = os.environ.get("SNAKECLI_TLS", "1") != "0"
BASE = os.environ.get("SNAKECLI_BASE", ("https://" if TLS else "http://") + HOST)
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36")

_SSL_CTX = None


def ssl_context():
    """带系统 CA 兜底的 SSL 上下文：python.org 的 macOS 版常没装证书，会导致 CERTIFICATE_VERIFY_FAILED。"""
    global _SSL_CTX
    if _SSL_CTX is not None:
        return _SSL_CTX
    if os.environ.get("SNAKECLI_INSECURE") == "1":
        _SSL_CTX = ssl._create_unverified_context()
        return _SSL_CTX
    try:
        ctx = ssl.create_default_context()
    except Exception:
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        ctx.verify_mode = ssl.CERT_REQUIRED
        ctx.check_hostname = True
    candidates = [os.environ.get("SNAKECLI_CA_FILE")]
    try:
        import certifi
        candidates.append(certifi.where())
    except Exception:
        pass
    candidates += [
        "/etc/ssl/cert.pem",
        "/etc/ssl/certs/ca-certificates.crt",
        "/usr/local/etc/openssl/cert.pem",
        "/opt/homebrew/etc/openssl@3/cert.pem",
        "/usr/local/etc/openssl@3/cert.pem",
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            try:
                ctx.load_verify_locations(cafile=path)
            except Exception:
                pass
    _SSL_CTX = ctx
    return ctx


def api(path: str, data=None, timeout: int = 15) -> dict:
    """打一个 JSON 接口。data 为 None 时 GET，否则 POST。"""
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(BASE + path, data=body, headers={
        "content-type": "application/json",
        "user-agent": UA,
        "origin": BASE,
        "referer": BASE + "/play",
        "accept": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ssl_context()) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read().decode() or "{}")
        except Exception:
            return {"ok": False, "msg": "HTTP " + str(e.code)}
    except Exception as e:
        return {"ok": False, "msg": "连不上服务器：" + str(e)}


class WSClosed(Exception):
    pass


class WS:
    """够用的 WebSocket 客户端：文本帧 + 掩码 + ping/pong + 分片拼接。"""

    def __init__(self, host: str = HOST, path: str = "/", timeout: int = 15,
                 port=None, tls=None, connect_ip=None):
        port = PORT if port is None else port
        tls = TLS if tls is None else tls
        addr = connect_ip or host
        raw = socket.create_connection((addr, port), timeout=timeout)
        self.ip = raw.getpeername()[0]
        if tls:
            self.sock = ssl_context().wrap_socket(raw, server_hostname=host)
        else:
            self.sock = raw
        self.sock.settimeout(timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            "GET %s HTTP/1.1\r\n"
            "Host: %s\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            "Sec-WebSocket-Key: %s\r\n"
            "Sec-WebSocket-Version: 13\r\n"
            "Origin: %s\r\n"
            "User-Agent: %s\r\n"
            "\r\n"
        ) % (path, host, key, BASE, UA)
        self.sock.sendall(req.encode())
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise WSClosed("握手时连接被关闭")
            head += chunk
        line = head.split(b"\r\n", 1)[0].decode(errors="replace")
        if " 101 " not in line + " ":
            raise WSClosed("握手失败：" + line)
        self.buf = head.split(b"\r\n\r\n", 1)[1]
        self.sock.settimeout(None)
        self.lock = threading.Lock()
        self.closed = False

    def _frame(self, payload: bytes, opcode: int = 0x1) -> bytes:
        n = len(payload)
        head = bytearray([0x80 | opcode])
        if n < 126:
            head.append(0x80 | n)
        elif n < 65536:
            head.append(0x80 | 126)
            head += struct.pack("!H", n)
        else:
            head.append(0x80 | 127)
            head += struct.pack("!Q", n)
        mask = os.urandom(4)
        head += mask
        masked = bytearray(payload)
        for i in range(n):
            masked[i] ^= mask[i & 3]
        return bytes(head) + bytes(masked)

    def send(self, obj) -> None:
        data = json.dumps(obj, ensure_ascii=False).encode()
        with self.lock:
            if self.closed:
                raise WSClosed("连接已关闭")
            self.sock.sendall(self._frame(data, 0x1))

    def _need(self, n: int) -> None:
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise WSClosed("连接被服务器关闭")
            self.buf += chunk

    def recv(self) -> str:
        frag = b""
        while True:
            self._need(2)
            b0, b1 = self.buf[0], self.buf[1]
            opcode = b0 & 0x0F
            fin = b0 & 0x80
            masked = b1 & 0x80
            ln = b1 & 0x7F
            off = 2
            if ln == 126:
                self._need(4)
                ln = struct.unpack("!H", self.buf[2:4])[0]
                off = 4
            elif ln == 127:
                self._need(10)
                ln = struct.unpack("!Q", self.buf[2:10])[0]
                off = 10
            mask = b""
            if masked:
                self._need(off + 4)
                mask = self.buf[off:off + 4]
                off += 4
            self._need(off + ln)
            payload = self.buf[off:off + ln]
            self.buf = self.buf[off + ln:]
            if masked:
                payload = bytes(payload[i] ^ mask[i & 3] for i in range(ln))
            if opcode == 0x8:
                raise WSClosed("服务器关闭了连接")
            if opcode == 0x9:
                with self.lock:
                    self.sock.sendall(self._frame(payload, 0xA))
                continue
            if opcode == 0xA:
                continue
            if opcode in (0x1, 0x2, 0x0):
                frag += payload
                if fin:
                    return frag.decode(errors="replace")
        return ""

    def close(self) -> None:
        if self.closed:
            return
        self.closed = True
        try:
            self.sock.sendall(self._frame(b"", 0x8))
        except Exception:
            pass
        try:
            self.sock.close()
        except Exception:
            pass


_WS_IP = None
ROUTE_FILE = os.path.expanduser("~/.snake-online-cli-route.json")


def _resolve_ws_ips():
    if HOST in ("localhost", "127.0.0.1", "::1"):
        return []
    try:
        socket.inet_aton(HOST)
        return []
    except OSError:
        pass
    try:
        infos = socket.getaddrinfo(HOST, PORT, type=socket.SOCK_STREAM)
    except OSError:
        return []
    out = []
    for info in infos:
        ip = info[4][0]
        if ip not in out and ":" not in ip:
            out.append(ip)
    return out


def _read_route_cache():
    try:
        cfg = json.loads(open(ROUTE_FILE, encoding="utf-8").read())
        if cfg.get("host") == HOST and cfg.get("ip") and time.time() - cfg.get("at", 0) < 86400:
            return cfg["ip"]
    except Exception:
        pass
    return None


def _write_route_cache(ip: str) -> None:
    try:
        with open(ROUTE_FILE, "w", encoding="utf-8") as f:
            json.dump({"host": HOST, "ip": ip, "at": time.time()}, f)
    except OSError:
        pass


def _probe_ws_ip(ip: str, token: str):
    """用真实鉴权 + 两次 list_rooms 往返测一个 IP，避免 DNS 挑到慢线路。"""
    ws = None
    try:
        t0 = time.monotonic()
        ws = WS(connect_ip=ip, timeout=2.0)
        ws.sock.settimeout(2.0)
        ws.send({"t": "auth", "token": token})
        auth_ms = None
        end = time.monotonic() + 2.5
        while time.monotonic() < end:
            try:
                m = json.loads(ws.recv())
            except Exception:
                return None
            if m.get("t") == "auth_ok":
                auth_ms = (time.monotonic() - t0) * 1000
                break
            if m.get("t") == "auth_fail":
                return None
        if auth_ms is None:
            return None
        lats = []
        for _ in range(2):
            t = time.monotonic()
            ws.send({"t": "list_rooms"})
            end = time.monotonic() + 1.2
            got = None
            while time.monotonic() < end:
                try:
                    m = json.loads(ws.recv())
                except Exception:
                    return None
                if m.get("t") == "rooms":
                    got = (time.monotonic() - t) * 1000
                    break
            if got is None:
                return None
            lats.append(got)
            time.sleep(0.03)
        lats.sort()
        return (lats[-1] + auth_ms * 0.15, ip)
    except Exception:
        return None
    finally:
        if ws:
            try:
                ws.close()
            except Exception:
                pass


def choose_ws_ip(token: str, allow_cache: bool = True):
    """给 WebSocket 选延迟最低的解析 IP；只有多 IP 域名才探测，结果缓存一天。"""
    global _WS_IP
    forced = os.environ.get("SNAKECLI_WS_IP")
    if forced:
        return forced
    if _WS_IP is not None:
        return _WS_IP or None
    if os.environ.get("SNAKECLI_NO_PROBE") == "1" or not token:
        _WS_IP = ""
        return None
    if allow_cache:
        cached = _read_route_cache()
        if cached:
            _WS_IP = cached
            return cached
    ips = _resolve_ws_ips()
    if len(ips) <= 1:
        _WS_IP = ips[0] if ips else ""
        return _WS_IP or None
    from concurrent.futures import ThreadPoolExecutor, as_completed, TimeoutError as FTimeout
    ex = ThreadPoolExecutor(max_workers=min(6, len(ips)))
    futs = [ex.submit(_probe_ws_ip, ip, token) for ip in ips]
    results = []
    try:
        for f in as_completed(futs, timeout=3.2):
            try:
                r = f.result()
            except Exception:
                r = None
            if r:
                results.append(r)
    except FTimeout:
        pass
    ex.shutdown(wait=False, cancel_futures=True)
    if not results:
        _WS_IP = ""
        return None
    results.sort()
    _WS_IP = results[0][1]
    _write_route_cache(_WS_IP)
    if os.environ.get("SNAKECLI_DEBUG") == "1":
        print("WS 路由:", [(ip, round(sc)) for sc, ip in results], "->", _WS_IP, file=sys.stderr, flush=True)
    return _WS_IP


class Net:
    def __init__(self):
        self.ws = None
        self.inbox = queue.Queue()
        self.token = None
        self.user = None
        self.alive = False
        self._stop = threading.Event()

    def connect(self, token: str, user=None) -> None:
        self.close()
        ip = choose_ws_ip(token)
        try:
            self.ws = WS(connect_ip=ip)
        except Exception:
            if not ip:
                raise
            global _WS_IP
            _WS_IP = None
            try:
                os.remove(ROUTE_FILE)
            except OSError:
                pass
            self.ws = WS(connect_ip=choose_ws_ip(token, allow_cache=False))
        self.ip = getattr(self.ws, "ip", ip)
        self.token = token
        self.user = user
        self.alive = True
        self._stop.clear()
        threading.Thread(target=self._read_loop, daemon=True).start()
        self.send({"t": "auth", "token": token})

    def _read_loop(self) -> None:
        try:
            while not self._stop.is_set():
                text = self.ws.recv()
                try:
                    self.inbox.put(json.loads(text))
                except Exception:
                    pass
        except Exception as e:
            self.alive = False
            if not self._stop.is_set():
                self.inbox.put({"t": "__closed", "msg": str(e)})

    def send(self, obj) -> bool:
        try:
            if self.ws:
                self.ws.send(obj)
                return True
        except Exception as e:
            self.alive = False
            self.inbox.put({"t": "__closed", "msg": str(e)})
        return False

    def close(self) -> None:
        self._stop.set()
        self.alive = False
        if self.ws:
            try:
                self.ws.close()
            except Exception:
                pass
            self.ws = None
