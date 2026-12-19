from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit
from pathlib import Path
class Preview(SimpleHTTPRequestHandler):
 def do_GET(self):
  path=urlsplit(self.path).path
  if any(x.startswith('.') for x in path.split('/') if x):
   self.send_error(404); return
  if not Path(path).suffix and Path('.'+path+'.html').is_file():
   self.path=path+'.html'
  super().do_GET()
ThreadingHTTPServer(('127.0.0.1',4173),Preview).serve_forever()
