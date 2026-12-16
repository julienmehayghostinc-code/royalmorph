"""Local preview of the public web folder only. No installation, no payment."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import webbrowser
root=Path(__file__).resolve().parent/'web'
url='http://127.0.0.1:8766/'
try:
    server=ThreadingHTTPServer(('127.0.0.1',8766),partial(SimpleHTTPRequestHandler,directory=str(root)))
except OSError:
    print('Le port 8766 est deja utilise. Fermez le premier test puis relancez.')
    raise SystemExit(1)
print('RoyalMorph Web - test local : '+url)
print('Ouvrez cette adresse dans Chrome ou Edge. Gardez cette fenetre ouverte.')
print('Aucun paiement possible en mode local. Ctrl+C pour arreter le serveur.')
webbrowser.open(url)
try:server.serve_forever()
except KeyboardInterrupt:pass
finally:server.server_close()
