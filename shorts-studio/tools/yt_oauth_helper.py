"""yt_oauth_helper.py - get a YouTube refresh token for channel A or B, once, on your PC.

    python3 tools/yt_oauth_helper.py --channel a --client-id XXX --client-secret YYY

1. Google Cloud Console → YouTube Data API v3 사용 설정 → OAuth 클라이언트(데스크톱 앱) 생성
2. 위 명령 실행 → 브라우저가 열리면 업로드할 채널의 구글 계정으로 로그인/동의
3. 화면에 나온 refresh token 을 GitHub Secrets 에 넣습니다:
       YT_REFRESH_TOKEN_A  (영호님 채널 · NOOB ESCAPE CLUB)
       YT_REFRESH_TOKEN_B  (모수연님 채널 · TWIST TRAP BLOX)

기본 포트 8765 는 OAuth 클라이언트의 "승인된 리디렉션 URI" 에
http://localhost:8765/ 로 등록되어 있어야 합니다.
"""
import argparse
import http.server
import json
import threading
import urllib.parse
import urllib.request
import webbrowser

AUTH = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl https://www.googleapis.com/auth/youtube"


class Catcher(http.server.BaseHTTPRequestHandler):
    code = None

    def do_GET(self):
        q = urllib.parse.urlparse(self.path).query
        params = urllib.parse.parse_qs(q)
        if "code" in params:
            Catcher.code = params["code"][0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write("<h2>완료! 이 창을 닫고 터미널로 돌아가세요.</h2>".encode())
        else:
            self.send_response(400)
            self.end_headers()

    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--channel", required=True)
    ap.add_argument("--client-id", required=True)
    ap.add_argument("--client-secret", required=True)
    ap.add_argument("--port", type=int, default=8765)
    a = ap.parse_args()
    redirect = f"http://localhost:{a.port}/"
    url = AUTH + "?" + urllib.parse.urlencode(dict(
        client_id=a.client_id, redirect_uri=redirect, response_type="code",
        scope=SCOPE, access_type="offline", prompt="consent"))
    srv = http.server.HTTPServer(("localhost", a.port), Catcher)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    print("브라우저에서 동의해 주세요:\n" + url, flush=True)
    try:
        webbrowser.open(url)
    except Exception:
        pass
    while Catcher.code is None:
        pass
    srv.shutdown()
    body = urllib.parse.urlencode(dict(code=Catcher.code, client_id=a.client_id,
                                       client_secret=a.client_secret,
                                       redirect_uri=redirect, grant_type="authorization_code")).encode()
    req = urllib.request.Request(TOKEN, data=body,
                                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(req, timeout=30) as r:
        tok = json.loads(r.read().decode())
    rt = tok.get("refresh_token")
    print("\n=== GitHub Secrets 에 넣을 값 ===")
    print(f"YT_REFRESH_TOKEN_{a.channel.upper()} = {rt}")
    return 0 if rt else 1


if __name__ == "__main__":
    raise SystemExit(main())
