"""Production settings. Everything sensitive must come from the environment.

The defaults are fully secure (HTTPS behind a TLS-terminating proxy). A deployment reached over
plain HTTP, such as a home network, turns the HTTPS-only parts off explicitly through env vars:
DJANGO_SECURE_SSL_REDIRECT=false, DJANGO_SECURE_HSTS_SECONDS=0 and DJANGO_SECURE_COOKIES=false.
"""

from .base import *  # noqa: F403
from .base import MIDDLEWARE, env

DEBUG = False

# Nginx (or a proxy in front of it) terminates TLS in front of gunicorn.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env.bool("DJANGO_SECURE_SSL_REDIRECT", default=True)
SECURE_HSTS_SECONDS = env.int("DJANGO_SECURE_HSTS_SECONDS", default=60 * 60 * 24 * 30)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
# Secure cookies are only sent over HTTPS: over plain HTTP the admin login could not keep a session.
SESSION_COOKIE_SECURE = env.bool("DJANGO_SECURE_COOKIES", default=True)
CSRF_COOKIE_SECURE = SESSION_COOKIE_SECURE
CSRF_TRUSTED_ORIGINS = env.list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])

# WhiteNoise serves Django's own static files (admin, Swagger UI) from gunicorn; Nginx only proxies
# /static/. They are collected at image build time: compressed, with hashed names so browsers can
# cache them forever. Prod only: it needs `collectstatic` to have run (dev's runserver serves them).
MIDDLEWARE = [
    *MIDDLEWARE[:1],  # SecurityMiddleware first, as WhiteNoise requires
    "whitenoise.middleware.WhiteNoiseMiddleware",
    *MIDDLEWARE[1:],
]
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
