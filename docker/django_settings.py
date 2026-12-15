import os
from .settings import *

DEBUG = False
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "[::1]"]

MIDDLEWARE = MIDDLEWARE.copy()
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR.parent / "staticfiles"
if os.getenv("KONTURY_SERVE_FRONTEND") == "1":
    ROOT_URLCONF = "config.render_urls"
    WHITENOISE_ROOT = BASE_DIR.parent / "frontend"

render_hostname = os.getenv("RENDER_EXTERNAL_HOSTNAME")
if render_hostname:
    SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
    ALLOWED_HOSTS.append(render_hostname)
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True