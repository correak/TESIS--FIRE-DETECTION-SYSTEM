from flask import Flask, Response, abort
from flask_cors import CORS
import requests, ipaddress

app = Flask(__name__)
CORS(app)

def check(ip):
    try:
        if not ipaddress.ip_address(ip).is_private:
            abort(403)
    except ValueError:
        abort(400)

@app.route("/cam/<ip>/shot.jpg")
def shot(ip):
    check(ip)
    r = requests.get(f"http://{ip}:8080/shot.jpg", timeout=5)
    return Response(r.content, mimetype="image/jpeg",
                    headers={"Cache-Control": "no-store"})

@app.route("/cam/<ip>/video")
def video(ip):
    check(ip)
    r = requests.get(f"http://{ip}:8080/video", stream=True, timeout=10)
    return Response(r.iter_content(4096),
                    content_type=r.headers.get("Content-Type"))

app.run(host="0.0.0.0", port=5000, threaded=True)