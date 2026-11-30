import http.server, os
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin','https://www.tradingview.com'); self.send_header('Access-Control-Allow-Private-Network','true'); self.send_header('Cache-Control','no-store'); super().end_headers()
    def do_OPTIONS(self): self.send_response(204); self.end_headers()
    def do_GET(self):
        if self.path.split('?')[0]!='/ototrend_pro.pine': self.send_error(404); return
        super().do_GET()
    def log_message(self,*a): pass
http.server.HTTPServer(('127.0.0.1',8765),H).serve_forever()
